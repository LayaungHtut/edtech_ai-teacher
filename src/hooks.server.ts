import type { Handle } from '@sveltejs/kit';
import {
	clearSessionCookie,
	SESSION_COOKIE_NAME,
	validateSessionToken
} from '#lib/server/auth/session';

export const handle: Handle = async ({ event, resolve }) => {
	const rawToken = event.cookies.get(SESSION_COOKIE_NAME);

	if (rawToken) {
		try {
			const { session, user } = await validateSessionToken(rawToken);
			if (session && user) {
				event.locals.session = session;
				event.locals.user = user;
			} else {
				event.locals.session = null;
				event.locals.user = null;
				clearSessionCookie(event.cookies);
			}
		} catch {
			event.locals.session = null;
			event.locals.user = null;
		}
	} else {
		event.locals.session = null;
		event.locals.user = null;
	}

	const response = await resolve(event);
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	return response;
};
