import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { getTeacherClassroomIds, requireTeacher } from '#lib/server/auth/guards';
import { getDb } from '#lib/server/db';
import { checkRateLimit } from '#lib/server/security/rate-limit';
import {
	ClassificationProviderError,
	classifyQuestionWithAi
} from '#lib/server/workbench/classifier';
import {
	loadDurableChapterWorkbench,
	persistClassificationReport,
	toClassifierInputs
} from '#lib/server/workbench/db-service';

const classifyRequestSchema = z.object({
	chapterId: z.string().uuid(),
	curriculumId: z.string().uuid(),
	subjectId: z.string().uuid(),
	questionId: z.string().uuid(),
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

	const db = getDb();
	const ownedClassroomIds = await getTeacherClassroomIds(teacher.id, db);
	const wb = await loadDurableChapterWorkbench({
		chapterId: parsed.data.chapterId,
		curriculumId: parsed.data.curriculumId,
		subjectId: parsed.data.subjectId,
		ownedClassroomIds,
		db
	});

	if (!wb.model) {
		return json(
			{ error: 'No published reasoning model exists in Neon PostgreSQL for this curriculum yet.' },
			{ status: 409 }
		);
	}

	const question = wb.questions.find((q) => q.questionId === parsed.data.questionId);
	if (!question) {
		return json({ error: 'Reviewed textbook question revision not found.' }, { status: 404 });
	}

	const { classifierModel, classifierQuestion } = toClassifierInputs(wb.model, question);

	try {
		const report = await classifyQuestionWithAi({
			question: classifierQuestion,
			model: classifierModel,
			provider: parsed.data.provider,
			existingReports: []
		});

		const nodeRevisionIdByStableId = new Map(
			wb.model.nodes.map((n) => [n.id, n.nodeRevisionId])
		);

		const reportId = await persistClassificationReport({
			report,
			modelId: wb.model.id,
			modelVersionId: wb.model.versionId,
			questionId: question.questionId,
			questionRevisionId: question.questionRevisionId,
			sourceLocatorId: question.sourceLocatorId,
			nodeRevisionIdByStableId,
			actorUserId: teacher.id,
			db
		});

		return json({
			reportId,
			unknownNodeIds: report.unknownNodeIds,
			coverageStatus: report.coverageStatus
		});
	} catch (err) {
		// Failed AI generation MUST NOT write a classification record to Neon
		if (err instanceof ClassificationProviderError) {
			return json({ error: err.message, code: err.code }, { status: err.status });
		}
		return json({ error: 'Unexpected classification error.' }, { status: 500 });
	}
};
