import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { requireTeacher } from '#lib/server/auth/guards';
import { checkRateLimit } from '#lib/server/security/rate-limit';
import {
	ClassificationProviderError,
	classifyQuestionWithAi
} from '#lib/server/workbench/classifier';
import { getWorkbenchState } from '#lib/server/workbench/engine';

const classifyRequestSchema = z.object({
	questionId: z.string().min(1).max(120),
	provider: z.enum(['openrouter', 'groq']).default('openrouter')
});

export const POST: RequestHandler = async ({ locals, request }) => {
	const teacher = requireTeacher(locals, { isApi: true });

	const rate = checkRateLimit(`workbench-classify:${teacher.id}`, 12, 10 * 60 * 1000);
	if (!rate.allowed) {
		return json(
			{ error: `Classification rate limit exceeded. Retry in ${rate.retryAfterSeconds}s.` },
			{ status: 429 }
		);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const parsed = classifyRequestSchema.safeParse(body);
	if (!parsed.success) {
		return json({ error: 'Select a valid reviewed question and AI provider.' }, { status: 400 });
	}

	const state = getWorkbenchState(teacher.id);
	const question = state.questions.find((q) => q.id === parsed.data.questionId);
	if (!question) {
		return json({ error: 'Reviewed source question not found.' }, { status: 404 });
	}
	if (question.reviewState !== 'verified') {
		return json(
			{ error: 'Question must be human-verified before running classification.' },
			{ status: 400 }
		);
	}

	const currentModel = state.modelHistory[state.modelHistory.length - 1]!;

	try {
		const report = await classifyQuestionWithAi({
			question,
			model: currentModel,
			provider: parsed.data.provider,
			existingReports: state.reports
		});

		// Preserve all prior classifications immutably
		state.reports = [report, ...state.reports];
		return json({ report });
	} catch (err) {
		// Failed generation must NOT create a successful classification record
		if (err instanceof ClassificationProviderError) {
			return json({ error: err.message, code: err.code }, { status: err.status });
		}
		return json({ error: 'Unexpected classification error.' }, { status: 500 });
	}
};
