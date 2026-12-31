import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { loginSchema } from '#lib/schemas';
import { getDb, users } from '#lib/server/db';
import { verifyPassword } from '#lib/server/auth/password';
import {
	createSession,
	loadTeacherAuthorization,
	setSessionCookie
} from '#lib/server/auth/session';
import { checkRateLimit } from '#lib/server/security/rate-limit';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user && locals.session) {
		throw redirect(303, '/dashboard');
	}
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const formData = await request.formData();
		const parsed = loginSchema.safeParse({
			email: String(formData.get('email') ?? ''),
			password: String(formData.get('password') ?? '')
		});

		if (!parsed.success) {
			return fail(400, {
				error: 'Please enter a valid email and password.',
				email: String(formData.get('email') ?? '')
			});
		}

		const { email, password } = parsed.data;
		const normalizedEmail = email.toLowerCase();
		const rateKey = `login:${getClientAddress()}:${normalizedEmail}`;
		const rate = checkRateLimit(rateKey, 10, 15 * 60 * 1000);
		if (!rate.allowed) {
			return fail(429, {
				error: `Too many login attempts. Please try again in ${rate.retryAfterSeconds} seconds.`,
				email
			});
		}

		const db = getDb();
		const [user] = await db
			.select()
			.from(users)
			.where(eq(users.email, normalizedEmail))
			.limit(1);

		if (!user || user.status !== 'active') {
			return fail(401, {
				error: 'Invalid email or password.',
				email
			});
		}

		const validPassword = await verifyPassword(password, user.passwordHash);
		if (!validPassword) {
			return fail(401, {
				error: 'Invalid email or password.',
				email
			});
		}

		const teacherAuth = await loadTeacherAuthorization(user.id, db);
		if (!teacherAuth) {
			return fail(403, {
				error: 'This account does not have Teacher Application access.',
				email
			});
		}

		const { rawToken, expiresAt } = await createSession(user.id, db, {
			ipAddress: getClientAddress(),
			userAgent: request.headers.get('user-agent') ?? undefined
		});
		setSessionCookie(cookies, rawToken, expiresAt);

		throw redirect(303, '/dashboard');
	}
};
