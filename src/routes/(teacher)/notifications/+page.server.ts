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
		.where(eq(notifications.userId, teacher.id))
		.orderBy(desc(notifications.createdAt))
		.limit(50);

	return {
		notifications: rows.map((n) => ({
			id: n.id,
			category: n.type.toUpperCase(),
			title: n.title,
			body: n.body,
			actionUrl: n.actionUrl,
			isRead: n.isRead,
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
			.set({ isRead: true, readAt: new Date() })
			.where(
				and(eq(notifications.id, notificationId), eq(notifications.userId, teacher.id))
			);

		return { success: true };
	},

	markAllRead: async ({ locals }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();

		await db
			.update(notifications)
			.set({ isRead: true, readAt: new Date() })
			.where(eq(notifications.userId, teacher.id));

		return { success: true };
	}
};
