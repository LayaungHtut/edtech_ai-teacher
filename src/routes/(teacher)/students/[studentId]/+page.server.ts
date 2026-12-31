import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { requireStudentAccess, requireTeacher } from '#lib/server/auth/guards';
import {
	assessmentAttempts,
	assessments,
	concepts,
	getDb,
	hintEvents,
	learningActivityEvents,
	masteryRecords,
	mistakeRecords,
	profiles,
	retentionSchedules,
	users
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, params }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const enrollments = await requireStudentAccess(teacher.id, params.studentId, db);
	const authorizedClassroomIds = enrollments.map((e) => e.classroomId);

	const [
		studentRows,
		masteryRows,
		mistakeRows,
		scheduleRows,
		historyRows,
		attemptRows,
		hintRows
	] = await Promise.all([
		db
			.select({
				id: users.id,
				email: users.email,
				fullName: profiles.displayName
			})
			.from(users)
			.leftJoin(profiles, eq(profiles.userId, users.id))
			.where(eq(users.id, params.studentId))
			.limit(1),
		db
			.select({
				conceptId: concepts.id,
				conceptTitle: concepts.name,
				masteryScore: masteryRecords.masteryScore,
				confidenceScore: masteryRecords.confidenceScore,
				masteryState: masteryRecords.masteryState
			})
			.from(masteryRecords)
			.innerJoin(concepts, eq(masteryRecords.conceptId, concepts.id))
			.where(eq(masteryRecords.studentId, params.studentId)),
		db
			.select({
				id: mistakeRecords.id,
				conceptTitle: concepts.name,
				sourceType: mistakeRecords.sourceType,
				errorSummary: mistakeRecords.errorSummary,
				resolvedAt: mistakeRecords.resolvedAt,
				createdAt: mistakeRecords.createdAt
			})
			.from(mistakeRecords)
			.innerJoin(concepts, eq(mistakeRecords.conceptId, concepts.id))
			.where(eq(mistakeRecords.studentId, params.studentId))
			.orderBy(desc(mistakeRecords.createdAt)),
		db
			.select({
				id: retentionSchedules.id,
				conceptTitle: concepts.name,
				scheduledFor: retentionSchedules.nextReviewAt,
				completedAt: retentionSchedules.lastReviewedAt,
				status: retentionSchedules.status
			})
			.from(retentionSchedules)
			.innerJoin(concepts, eq(retentionSchedules.conceptId, concepts.id))
			.where(eq(retentionSchedules.studentId, params.studentId))
			.orderBy(desc(retentionSchedules.nextReviewAt))
			.limit(12),
		db
			.select()
			.from(learningActivityEvents)
			.where(eq(learningActivityEvents.userId, params.studentId))
			.orderBy(desc(learningActivityEvents.occurredAt))
			.limit(25),
		db
			.select({
				attemptId: assessmentAttempts.id,
				assessmentId: assessments.id,
				assessmentTitle: assessments.title,
				assessmentType: assessments.assessmentType,
				scorePct: assessmentAttempts.scorePct,
				startedAt: assessmentAttempts.startedAt,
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
			.limit(10),
		db
			.select({
				hintLevel: hintEvents.hintLevel,
				total: count()
			})
			.from(hintEvents)
			.where(eq(hintEvents.studentId, params.studentId))
			.groupBy(hintEvents.hintLevel)
	]);

	const studentRow = studentRows[0];

	return {
		student: studentRow
			? {
					id: studentRow.id,
					email: studentRow.email,
					fullName: studentRow.fullName ?? studentRow.email
				}
			: undefined,
		enrollments,
		mastery: masteryRows.map((m) => ({
			conceptId: m.conceptId,
			conceptTitle: m.conceptTitle,
			masteryPercent: Number(m.masteryScore),
			retentionPercent: Number(m.masteryScore),
			timePressureFlag: false,
			learningMinutes: 0,
			nextReviewAt: null
		})),
		mistakes: mistakeRows.map((m) => ({
			id: m.id,
			conceptTitle: m.conceptTitle,
			primaryErrorCategory: m.sourceType.toUpperCase(),
			secondaryErrorCategory: null,
			status: m.resolvedAt ? 'RESOLVED' : 'ACTIVE',
			frequency: 1,
			supportingEvidence: m.errorSummary,
			recommendedPractice: 'Review concept teaching modes and complete unseen verification items.',
			unseenVerificationCount: 0,
			retentionVerified: Boolean(m.resolvedAt),
			lastOccurredAt: m.createdAt.toISOString()
		})),
		reviews: scheduleRows.map((r) => ({
			id: r.id,
			conceptTitle: r.conceptTitle,
			scheduledFor: r.scheduledFor.toISOString(),
			completedAt: r.completedAt?.toISOString() ?? null,
			retentionScorePercent: null,
			isAtRisk: r.status === 'overdue'
		})),
		history: historyRows.map((h) => ({
			id: h.id,
			stage: h.eventType.toUpperCase(),
			title: h.eventType.replaceAll('_', ' '),
			evidenceDetail: `Duration: ${Math.round(h.durationSeconds / 60)} min`,
			occurredAt: h.occurredAt.toISOString()
		})),
		attempts: attemptRows.map((a) => ({
			attemptId: a.attemptId,
			assessmentId: a.assessmentId,
			assessmentTitle: a.assessmentTitle,
			assessmentType: a.assessmentType.toUpperCase(),
			scorePercent: a.scorePct != null ? Number(a.scorePct) : null,
			durationSeconds:
				a.submittedAt && a.startedAt
					? Math.max(0, Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 1000))
					: 0,
			submittedAt: a.submittedAt?.toISOString() ?? null
		})),
		hintSummary: hintRows.map((h) => ({
			hintLevel: h.hintLevel,
			total: Number(h.total)
		})),
		confidenceSummary: [] as { confidence: string; total: number }[]
	};
};
