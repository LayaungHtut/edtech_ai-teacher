import { and, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { requireTeacher } from '#lib/server/auth/guards';
import { getDb, notifications } from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const rows = await db
		.select()
		.from(notifications)
		.where(eq(notifications.recipientUserId, teacher.id))
		.orderBy(desc(notifications.createdAt))
		.limit(50);

	return {
		notifications: rows.map((n) => ({
			...n,
			createdAt: n.createdAt.toISOString()
		}))
	};
};

export const actions: Actions = {
	markRead: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const notificationId = String(fd.get('notificationId') ?? '');
		const db = getDb();

		await db
			.update(notifications)
			.set({ isRead: true })
			.where(
				and(
					eq(notifications.id, notificationId),
					eq(notifications.recipientUserId, teacher.id)
				)
			);

		return { success: true };
	},

	markAllRead: async ({ locals }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();

		await db
			.update(notifications)
			.set({ isRead: true })
			.where(eq(notifications.recipientUserId, teacher.id));

		return { success: true };
	}
};
