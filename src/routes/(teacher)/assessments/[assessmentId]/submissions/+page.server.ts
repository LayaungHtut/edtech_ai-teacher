import { desc, eq, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { requireAssessmentOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	answerOptions,
	assessmentAttempts,
	assessmentQuestions,
	getDb,
	profiles,
	studentResponses,
	users
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, params }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

	const attempts = await db
		.select({
			attemptId: assessmentAttempts.id,
			studentId: users.id,
			studentName: profiles.displayName,
			studentEmail: users.email,
			scorePercent: assessmentAttempts.scorePct,
			startedAt: assessmentAttempts.startedAt,
			submittedAt: assessmentAttempts.submittedAt
		})
		.from(assessmentAttempts)
		.innerJoin(users, eq(assessmentAttempts.studentId, users.id))
		.leftJoin(profiles, eq(profiles.userId, users.id))
		.where(eq(assessmentAttempts.assessmentId, assessment.id))
		.orderBy(desc(assessmentAttempts.submittedAt));

	const attemptIds = attempts.map((a) => a.attemptId);
	const responses =
		attemptIds.length > 0
			? await db
					.select({
						id: studentResponses.id,
						attemptId: studentResponses.attemptId,
						questionId: studentResponses.questionId,
						questionStem: assessmentQuestions.promptMarkdown,
						selectedOptionIdsJson: studentResponses.selectedOptionIdsJson,
						isCorrect: studentResponses.isCorrect,
						timeSpentSeconds: studentResponses.timeSpentSeconds
					})
					.from(studentResponses)
					.innerJoin(
						assessmentQuestions,
						eq(studentResponses.questionId, assessmentQuestions.id)
					)
					.where(inArray(studentResponses.attemptId, attemptIds))
			: [];

	const qIds = Array.from(new Set(responses.map((r) => r.questionId)));
	const opts =
		qIds.length > 0
			? await db.select().from(answerOptions).where(inArray(answerOptions.questionId, qIds))
			: [];

	return {
		assessment,
		attempts: attempts.map((a) => {
			const durationSeconds =
				a.submittedAt && a.startedAt
					? Math.max(0, Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 1000))
					: 0;
			return {
				attemptId: a.attemptId,
				studentId: a.studentId,
				studentName: a.studentName ?? a.studentEmail,
				scorePercent: a.scorePercent != null ? Number(a.scorePercent) : null,
				durationSeconds,
				submittedAt: a.submittedAt?.toISOString() ?? null,
				responses: responses
					.filter((r) => r.attemptId === a.attemptId)
					.map((r) => {
						const qOpts = opts.filter((o) => o.questionId === r.questionId);
						const correctOpt = qOpts.find((o) => o.isCorrect);
						const selectedOpt = qOpts.find((o) => r.selectedOptionIdsJson.includes(o.id));
						return {
							id: r.id,
							questionStem: r.questionStem,
							selectedOptionKey: selectedOpt?.label ?? null,
							correctOptionKey: correctOpt?.label ?? '—',
							isCorrect: Boolean(r.isCorrect),
							primaryErrorCategory: r.isCorrect ? null : 'CONCEPTUAL_GAP',
							secondaryErrorCategory: null,
							confidenceLevel: null,
							hintLevelUsed: 0,
							timeSpentSeconds: r.timeSpentSeconds
						};
					})
			};
		})
	};
};
