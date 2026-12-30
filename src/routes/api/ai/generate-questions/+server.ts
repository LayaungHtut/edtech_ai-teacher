import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { aiGenerateQuestionsRequestSchema } from '#lib/schemas';
import { AiProviderError, generateDraftQuestions } from '#lib/server/ai/question-gen';
import { requireAssessmentOwner, requireTeacher } from '#lib/server/auth/guards';
import { assessmentQuestions, getDb } from '#lib/server/db';
import { checkRateLimit } from '#lib/server/security/rate-limit';

export const POST: RequestHandler = async ({ locals, request }) => {
	const teacher = requireTeacher(locals, { isApi: true });

	const rate = checkRateLimit(`ai-gen:${teacher.id}`, 15, 10 * 60 * 1000);
	if (!rate.allowed) {
		return json(
			{ error: `AI generation rate limit exceeded. Try again in ${rate.retryAfterSeconds}s.` },
			{ status: 429 }
		);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const parsed = aiGenerateQuestionsRequestSchema.safeParse(body);
	if (!parsed.success) {
		return json({ error: 'Invalid AI question generation parameters.' }, { status: 400 });
	}

	const db = getDb();
	const assessment = await requireAssessmentOwner(teacher.id, parsed.data.assessmentId, db);

	try {
		const drafts = await generateDraftQuestions(parsed.data);

		const inserted = await db
			.insert(assessmentQuestions)
			.values(
				drafts.map((draft, idx) => ({
					assessmentId: assessment.id,
					conceptId: parsed.data.conceptId,
					stem: draft.stem,
					options: draft.options,
					correctOptionKey: draft.correctOptionKey,
					explanation: draft.explanation,
					difficulty: parsed.data.difficulty,
					learningObjective: draft.learningObjective,
					aiGenerated: true,
					aiProvider: draft.aiProvider,
					teacherApproved: false, // Mandatory human-in-the-loop approval required
					sortOrder: idx
				}))
			)
			.returning();

		return json({
			drafts: inserted,
			notice:
				'Draft questions saved as UNAPPROVED. Review, edit, and explicitly approve each question before publishing.'
		});
	} catch (err) {
		if (err instanceof AiProviderError) {
			return json({ error: err.message, code: err.code }, { status: err.status });
		}
		return json({ error: 'Unexpected AI generation error.' }, { status: 500 });
	}
};
