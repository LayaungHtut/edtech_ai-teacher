import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { loginSchema } from '#lib/schemas';
import { getDb, users } from '#lib/server/db';
import { verifyPassword } from '#lib/server/auth/password';
import { createSession, setSessionCookie } from '#lib/server/auth/session';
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
		const rateKey = `login:${getClientAddress()}:${email.toLowerCase()}`;
		const rate = checkRateLimit(rateKey, 10, 15 * 60 * 1000);
		if (!rate.allowed) {
			return fail(429, {
				error: `Too many login attempts. Please try again in ${rate.retryAfterSeconds} seconds.`,
				email
			});
		}

		const db = getDb();
		const rows = await db
			.select()
			.from(users)
			.where(eq(users.email, email.toLowerCase()))
			.limit(1);

		const user = rows[0];
		if (
			!user ||
			!user.isActive ||
			user.role === 'student' ||
			!verifyPassword(password, user.passwordHash)
		) {
			return fail(401, {
				error: 'Invalid email or password, or account is not authorized for the Teacher Application.',
				email
			});
		}

		const { rawToken, expiresAt } = await createSession(user.id, db);
		setSessionCookie(cookies, rawToken, expiresAt);

		throw redirect(303, '/dashboard');
	}
};
