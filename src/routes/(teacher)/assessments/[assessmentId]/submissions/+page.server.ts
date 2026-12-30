import { desc, eq, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { requireAssessmentOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	assessmentAttempts,
	assessmentQuestions,
	assessmentResponses,
	getDb,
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
			studentName: users.fullName,
			scorePercent: assessmentAttempts.scorePercent,
			durationSeconds: assessmentAttempts.durationSeconds,
			submittedAt: assessmentAttempts.submittedAt
		})
		.from(assessmentAttempts)
		.innerJoin(users, eq(assessmentAttempts.studentId, users.id))
		.where(eq(assessmentAttempts.assessmentId, assessment.id))
		.orderBy(desc(assessmentAttempts.submittedAt));

	const attemptIds = attempts.map((a) => a.attemptId);
	const responses =
		attemptIds.length > 0
			? await db
					.select({
						id: assessmentResponses.id,
						attemptId: assessmentResponses.attemptId,
						questionStem: assessmentQuestions.stem,
						selectedOptionKey: assessmentResponses.selectedOptionKey,
						correctOptionKey: assessmentQuestions.correctOptionKey,
						isCorrect: assessmentResponses.isCorrect,
						primaryErrorCategory: assessmentResponses.primaryErrorCategory,
						secondaryErrorCategory: assessmentResponses.secondaryErrorCategory,
						confidenceLevel: assessmentResponses.confidenceLevel,
						hintLevelUsed: assessmentResponses.hintLevelUsed,
						timeSpentSeconds: assessmentResponses.timeSpentSeconds
					})
					.from(assessmentResponses)
					.innerJoin(
						assessmentQuestions,
						eq(assessmentResponses.questionId, assessmentQuestions.id)
					)
					.where(inArray(assessmentResponses.attemptId, attemptIds))
			: [];

	return {
		assessment,
		attempts: attempts.map((a) => ({
			...a,
			submittedAt: a.submittedAt?.toISOString() ?? null,
			responses: responses.filter((r) => r.attemptId === a.attemptId)
		}))
	};
};
