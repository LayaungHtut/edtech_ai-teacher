import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { clearSessionCookie, revokeSession } from '#lib/server/auth/session';

export const actions: Actions = {
	default: async ({ locals, cookies }) => {
		if (locals.session) {
			await revokeSession(locals.session.id);
		}
		clearSessionCookie(cookies);
		throw redirect(303, '/login');
	}
};
