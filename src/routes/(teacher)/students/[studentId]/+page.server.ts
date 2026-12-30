import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { requireStudentAccess, requireTeacher } from '#lib/server/auth/guards';
import {
	assessmentAttempts,
	assessmentResponses,
	assessments,
	concepts,
	getDb,
	learningHistoryEvents,
	retentionReviews,
	studentConceptMastery,
	studentMistakes,
	users
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, params }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	// Anti-IDOR: ensures student is enrolled in a classroom owned by this teacher
	const enrollments = await requireStudentAccess(teacher.id, params.studentId, db);
	const authorizedClassroomIds = enrollments.map((e) => e.classroomId);

	const [studentRows, masteryRows, mistakeRows, reviewRows, historyRows, attemptRows] =
		await Promise.all([
			db
				.select({ id: users.id, fullName: users.fullName, email: users.email })
				.from(users)
				.where(eq(users.id, params.studentId))
				.limit(1),
			db
				.select({
					conceptId: concepts.id,
					conceptTitle: concepts.title,
					masteryPercent: studentConceptMastery.masteryPercent,
					retentionPercent: studentConceptMastery.retentionPercent,
					timePressureFlag: studentConceptMastery.timePressureFlag,
					learningMinutes: studentConceptMastery.learningMinutes,
					nextReviewAt: studentConceptMastery.nextReviewAt
				})
				.from(studentConceptMastery)
				.innerJoin(concepts, eq(studentConceptMastery.conceptId, concepts.id))
				.where(
					and(
						eq(studentConceptMastery.studentId, params.studentId),
						inArray(studentConceptMastery.classroomId, authorizedClassroomIds)
					)
				),
			db
				.select({
					id: studentMistakes.id,
					conceptTitle: concepts.title,
					primaryErrorCategory: studentMistakes.primaryErrorCategory,
					secondaryErrorCategory: studentMistakes.secondaryErrorCategory,
					status: studentMistakes.status,
					frequency: studentMistakes.frequency,
					supportingEvidence: studentMistakes.supportingEvidence,
					recommendedPractice: studentMistakes.recommendedPractice,
					unseenVerificationCount: studentMistakes.unseenVerificationCount,
					retentionVerified: studentMistakes.retentionVerified,
					lastOccurredAt: studentMistakes.lastOccurredAt
				})
				.from(studentMistakes)
				.innerJoin(concepts, eq(studentMistakes.conceptId, concepts.id))
				.where(
					and(
						eq(studentMistakes.studentId, params.studentId),
						inArray(studentMistakes.classroomId, authorizedClassroomIds)
					)
				)
				.orderBy(desc(studentMistakes.lastOccurredAt)),
			db
				.select({
					id: retentionReviews.id,
					conceptTitle: concepts.title,
					scheduledFor: retentionReviews.scheduledFor,
					completedAt: retentionReviews.completedAt,
					retentionScorePercent: retentionReviews.retentionScorePercent,
					isAtRisk: retentionReviews.isAtRisk
				})
				.from(retentionReviews)
				.innerJoin(concepts, eq(retentionReviews.conceptId, concepts.id))
				.where(
					and(
						eq(retentionReviews.studentId, params.studentId),
						inArray(retentionReviews.classroomId, authorizedClassroomIds)
					)
				)
				.orderBy(desc(retentionReviews.scheduledFor))
				.limit(12),
			db
				.select()
				.from(learningHistoryEvents)
				.where(
					and(
						eq(learningHistoryEvents.studentId, params.studentId),
						inArray(learningHistoryEvents.classroomId, authorizedClassroomIds)
					)
				)
				.orderBy(desc(learningHistoryEvents.occurredAt))
				.limit(25),
			db
				.select({
					attemptId: assessmentAttempts.id,
					assessmentId: assessments.id,
					assessmentTitle: assessments.title,
					assessmentType: assessments.type,
					scorePercent: assessmentAttempts.scorePercent,
					durationSeconds: assessmentAttempts.durationSeconds,
					submittedAt: assessmentAttempts.submittedAt
				})
				.from(assessmentAttempts)
				.innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
				.where(
					and(
						eq(assessmentAttempts.studentId, params.studentId),
						inArray(assessments.classroomId, authorizedClassroomIds)
					)
				)
				.orderBy(desc(assessmentAttempts.submittedAt))
				.limit(10)
		]);

	const attemptIds = attemptRows.map((a) => a.attemptId);
	const [hintSummary, confidenceSummary] =
		attemptIds.length > 0
			? await Promise.all([
					db
						.select({
							hintLevel: assessmentResponses.hintLevelUsed,
							total: count()
						})
						.from(assessmentResponses)
						.where(inArray(assessmentResponses.attemptId, attemptIds))
						.groupBy(assessmentResponses.hintLevelUsed),
					db
						.select({
							confidence: assessmentResponses.confidenceLevel,
							total: count()
						})
						.from(assessmentResponses)
						.where(inArray(assessmentResponses.attemptId, attemptIds))
						.groupBy(assessmentResponses.confidenceLevel)
				])
			: [[], []];

	return {
		student: studentRows[0],
		enrollments,
		mastery: masteryRows.map((m) => ({
			...m,
			nextReviewAt: m.nextReviewAt?.toISOString() ?? null
		})),
		mistakes: mistakeRows.map((m) => ({
			...m,
			lastOccurredAt: m.lastOccurredAt.toISOString()
		})),
		reviews: reviewRows.map((r) => ({
			...r,
			scheduledFor: r.scheduledFor.toISOString(),
			completedAt: r.completedAt?.toISOString() ?? null
		})),
		history: historyRows.map((h) => ({
			...h,
			occurredAt: h.occurredAt.toISOString()
		})),
		attempts: attemptRows.map((a) => ({
			...a,
			submittedAt: a.submittedAt?.toISOString() ?? null
		})),
		hintSummary: hintSummary.map((h) => ({
			hintLevel: h.hintLevel,
			total: Number(h.total)
		})),
		confidenceSummary: confidenceSummary
			.filter((c) => c.confidence !== null)
			.map((c) => ({
				confidence: c.confidence as string,
				total: Number(c.total)
			}))
	};
};
