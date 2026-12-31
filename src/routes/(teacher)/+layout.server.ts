import { and, count, eq, inArray } from 'drizzle-orm';
import type { LayoutServerLoad } from './$types';
import { getTeacherClassroomIds, requireTeacher } from '#lib/server/auth/guards';
import { classrooms, getDb, notifications } from '#lib/server/db';

export const load: LayoutServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const ownedIds = await getTeacherClassroomIds(teacher.id, db);

	const [teacherClassrooms, unreadRows] = await Promise.all([
		ownedIds.length > 0
			? db
					.select({
						id: classrooms.id,
						name: classrooms.name,
						academicPeriod: classrooms.term,
						status: classrooms.status
					})
					.from(classrooms)
					.where(and(inArray(classrooms.id, ownedIds), eq(classrooms.status, 'active')))
			: Promise.resolve([]),
		db
			.select({ value: count() })
			.from(notifications)
			.where(and(eq(notifications.userId, teacher.id), eq(notifications.isRead, false)))
	]);

	return {
		teacher,
		classrooms: teacherClassrooms.map((c) => ({
			id: c.id,
			name: c.name,
			academicPeriod: c.academicPeriod ?? 'Current Term',
			isArchived: c.status === 'archived'
		})),
		unreadNotifications: Number(unreadRows[0]?.value ?? 0)
	};
};
