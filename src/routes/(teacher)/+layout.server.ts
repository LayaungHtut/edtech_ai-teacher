import { and, count, eq } from 'drizzle-orm';
import type { LayoutServerLoad } from './$types';
import { requireTeacher } from '#lib/server/auth/guards';
import { classrooms, getDb, notifications } from '#lib/server/db';

export const load: LayoutServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const [teacherClassrooms, unreadRows] = await Promise.all([
		db
			.select({
				id: classrooms.id,
				name: classrooms.name,
				academicPeriod: classrooms.academicPeriod,
				isArchived: classrooms.isArchived
			})
			.from(classrooms)
			.where(and(eq(classrooms.teacherId, teacher.id), eq(classrooms.isArchived, false))),
		db
			.select({ value: count() })
			.from(notifications)
			.where(and(eq(notifications.recipientUserId, teacher.id), eq(notifications.isRead, false)))
	]);

	return {
		teacher,
		classrooms: teacherClassrooms,
		unreadNotifications: Number(unreadRows[0]?.value ?? 0)
	};
};
