import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { aiGenerateQuestionsRequestSchema } from '#lib/schemas';
import { AiProviderError, generateDraftQuestions } from '#lib/server/ai/question-gen';
import { requireAssessmentOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	answerOptions,
	assessmentQuestions,
	getDb,
	questionConceptMappings
} from '#lib/server/db';
import { checkRateLimit } from '#lib/server/security/rate-limit';

const DIFF_MAP = {
	EASY: 'foundational',
	MEDIUM: 'intermediate',
	HARD: 'advanced',
	CHALLENGE: 'mastery'
} as const;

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
		const insertedIds: string[] = [];

		for (let idx = 0; idx < drafts.length; idx++) {
			const draft = drafts[idx]!;
			const [q] = await db
				.insert(assessmentQuestions)
				.values({
					assessmentId: assessment.id,
					sourceScope: 'teacher',
					questionType: 'mcq_single',
					promptMarkdown: draft.stem,
					solutionMarkdown: draft.explanation,
					difficulty: DIFF_MAP[parsed.data.difficulty],
					status: 'draft', // Mandatory human-in-the-loop approval required before publish
					authorId: teacher.id,
					sortOrder: idx
				})
				.returning({ id: assessmentQuestions.id });

			if (q) {
				insertedIds.push(q.id);
				await db.insert(questionConceptMappings).values({
					questionId: q.id,
					conceptId: parsed.data.conceptId,
					isPrimary: true
				});
				if (draft.options.length > 0) {
					await db.insert(answerOptions).values(
						draft.options.map((opt, oIdx) => ({
							questionId: q.id,
							label: opt.key,
							optionMarkdown: opt.text,
							isCorrect: opt.key === draft.correctOptionKey,
							feedbackMarkdown: opt.diagnosticNote ?? null,
							sortOrder: oIdx
						}))
					);
				}
			}
		}

		return json({
			draftIds: insertedIds,
			notice:
				'Draft questions saved as DRAFT. Review, edit, and explicitly approve each question before publishing.'
		});
	} catch (err) {
		if (err instanceof AiProviderError) {
			return json({ error: err.message, code: err.code }, { status: err.status });
		}
		return json({ error: 'Unexpected AI generation error.' }, { status: 500 });
	}
};
