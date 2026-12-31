import { and, desc, eq, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	classroomMemberships,
	concepts,
	getDb,
	profiles,
	retentionAttempts,
	retentionSchedules,
	users
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, params }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

	const memberRows = await db
		.select({ userId: classroomMemberships.userId })
		.from(classroomMemberships)
		.where(
			and(
				eq(classroomMemberships.classroomId, classroom.id),
				eq(classroomMemberships.role, 'student'),
				eq(classroomMemberships.status, 'active')
			)
		);

	const studentIds = memberRows.map((m) => m.userId);
	if (studentIds.length === 0) {
		return { classroom, overdueCount: 0, atRiskCount: 0, reviews: [] };
	}

	const [schedules, attempts] = await Promise.all([
		db
			.select({
				id: retentionSchedules.id,
				studentId: users.id,
				studentName: profiles.displayName,
				studentEmail: users.email,
				conceptTitle: concepts.name,
				scheduledFor: retentionSchedules.nextReviewAt,
				completedAt: retentionSchedules.lastReviewedAt,
				status: retentionSchedules.status
			})
			.from(retentionSchedules)
			.innerJoin(users, eq(retentionSchedules.studentId, users.id))
			.leftJoin(profiles, eq(profiles.userId, users.id))
			.innerJoin(concepts, eq(retentionSchedules.conceptId, concepts.id))
			.where(inArray(retentionSchedules.studentId, studentIds))
			.orderBy(desc(retentionSchedules.nextReviewAt))
			.limit(50),
		db
			.select({
				scheduleId: retentionAttempts.scheduleId,
				recallScore: retentionAttempts.recallScore
			})
			.from(retentionAttempts)
			.where(inArray(retentionAttempts.studentId, studentIds))
			.orderBy(desc(retentionAttempts.attemptedAt))
	]);

	const latestScoreBySchedule = new Map<string, number>();
	for (const a of attempts) {
		if (!latestScoreBySchedule.has(a.scheduleId)) {
			latestScoreBySchedule.set(a.scheduleId, Number(a.recallScore));
		}
	}

	const now = Date.now();
	const overdueCount = schedules.filter(
		(r) => r.status === 'overdue' || (!r.completedAt && r.scheduledFor.getTime() < now)
	).length;
	const atRiskCount = schedules.filter((r) => r.status === 'overdue').length;

	return {
		classroom,
		overdueCount,
		atRiskCount,
		reviews: schedules.map((r) => ({
			id: r.id,
			studentId: r.studentId,
			studentName: r.studentName ?? r.studentEmail,
			conceptTitle: r.conceptTitle,
			scheduledFor: r.scheduledFor.toISOString(),
			completedAt: r.completedAt?.toISOString() ?? null,
			retentionScorePercent: latestScoreBySchedule.get(r.id) ?? null,
			isAtRisk: r.status === 'overdue'
		}))
	};
};
