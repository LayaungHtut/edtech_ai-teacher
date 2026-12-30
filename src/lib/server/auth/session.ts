import { createHash, randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { getDb, sessions, users, type AppDatabase } from '../db';

export const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'edtech_session';
const DEFAULT_SESSION_TTL_HOURS = Number(process.env.SESSION_TTL_HOURS || 168);

export function hashSessionToken(rawToken: string): string {
	return createHash('sha256').update(rawToken).digest('hex');
}

export function generateSessionToken(): string {
	return randomBytes(32).toString('base64url');
}

export async function createSession(
	userId: string,
	db: AppDatabase = getDb()
): Promise<{ rawToken: string; sessionId: string; expiresAt: Date }> {
	const rawToken = generateSessionToken();
	const sessionId = hashSessionToken(rawToken);
	const expiresAt = new Date(Date.now() + DEFAULT_SESSION_TTL_HOURS * 60 * 60 * 1000);

	await db.insert(sessions).values({
		id: sessionId,
		userId,
		expiresAt
	});

	return { rawToken, sessionId, expiresAt };
}

export async function validateSessionToken(
	rawToken: string,
	db: AppDatabase = getDb()
): Promise<{
	session: App.Locals['session'];
	user: App.Locals['user'];
}> {
	if (!rawToken) return { session: null, user: null };

	const sessionId = hashSessionToken(rawToken);
	const now = new Date();

	const rows = await db
		.select({
			sessionId: sessions.id,
			sessionUserId: sessions.userId,
			expiresAt: sessions.expiresAt,
			userId: users.id,
			email: users.email,
			fullName: users.fullName,
			role: users.role,
			institutionId: users.institutionId,
			canCreateClassrooms: users.canCreateClassrooms,
			canProposeCurriculum: users.canProposeCurriculum,
			canCreateMaterials: users.canCreateMaterials,
			isActive: users.isActive
		})
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(
			and(eq(sessions.id, sessionId), isNull(sessions.revokedAt), gt(sessions.expiresAt, now))
		)
		.limit(1);

	const row = rows[0];
	if (!row || !row.isActive) {
		return { session: null, user: null };
	}

	// Teacher application only authorizes teacher, lead_teacher, or admin roles
	if (row.role === 'student') {
		return { session: null, user: null };
	}

	return {
		session: {
			id: row.sessionId,
			userId: row.sessionUserId,
			expiresAt: row.expiresAt
		},
		user: {
			id: row.userId,
			email: row.email,
			fullName: row.fullName,
			role: row.role,
			institutionId: row.institutionId,
			canCreateClassrooms: row.canCreateClassrooms,
			canProposeCurriculum: row.canProposeCurriculum,
			canCreateMaterials: row.canCreateMaterials
		}
	};
}

export async function revokeSession(
	sessionId: string,
	db: AppDatabase = getDb()
): Promise<void> {
	await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, sessionId));
}

export function setSessionCookie(cookies: Cookies, rawToken: string, expiresAt: Date): void {
	cookies.set(SESSION_COOKIE_NAME, rawToken, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		expires: expiresAt
	});
}

export function clearSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}
