import { desc, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import { concepts, getDb, retentionReviews, users } from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, params }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

	const reviews = await db
		.select({
			id: retentionReviews.id,
			studentId: users.id,
			studentName: users.fullName,
			conceptTitle: concepts.title,
			scheduledFor: retentionReviews.scheduledFor,
			completedAt: retentionReviews.completedAt,
			retentionScorePercent: retentionReviews.retentionScorePercent,
			isAtRisk: retentionReviews.isAtRisk
		})
		.from(retentionReviews)
		.innerJoin(users, eq(retentionReviews.studentId, users.id))
		.innerJoin(concepts, eq(retentionReviews.conceptId, concepts.id))
		.where(eq(retentionReviews.classroomId, classroom.id))
		.orderBy(desc(retentionReviews.scheduledFor))
		.limit(50);

	const now = Date.now();
	const overdueCount = reviews.filter(
		(r) => !r.completedAt && r.scheduledFor.getTime() < now
	).length;
	const atRiskCount = reviews.filter((r) => r.isAtRisk).length;

	return {
		classroom,
		overdueCount,
		atRiskCount,
		reviews: reviews.map((r) => ({
			...r,
			scheduledFor: r.scheduledFor.toISOString(),
			completedAt: r.completedAt?.toISOString() ?? null
		}))
	};
};
