import { createHash, randomBytes } from 'node:crypto';
import * as privateEnv from '$app/env/private';
import type { Cookies } from '@sveltejs/kit';

const env = privateEnv as Record<string, string | undefined>;
import { and, eq, gt, isNull } from 'drizzle-orm';
import {
	getDb,
	institutionMemberships,
	profiles,
	roles,
	sessions,
	userRoles,
	users,
	type AppDatabase
} from '../db';

export const SESSION_COOKIE_NAME =
	process.env.SESSION_COOKIE_NAME || env.SESSION_COOKIE_NAME || 'edtech_teacher_session';
const DEFAULT_SESSION_TTL_HOURS = Number(
	process.env.SESSION_TTL_HOURS || env.SESSION_TTL_HOURS || 24
);

export function hashSessionToken(rawToken: string): string {
	return createHash('sha256').update(rawToken).digest('hex');
}

export function generateSessionToken(): string {
	return randomBytes(32).toString('base64url');
}

export async function createSession(
	userId: string,
	db: AppDatabase = getDb(),
	meta: { ipAddress?: string; userAgent?: string } = {}
): Promise<{ rawToken: string; sessionId: string; expiresAt: Date }> {
	const rawToken = generateSessionToken();
	const tokenHash = hashSessionToken(rawToken);
	const expiresAt = new Date(Date.now() + DEFAULT_SESSION_TTL_HOURS * 60 * 60 * 1000);

	const [created] = await db
		.insert(sessions)
		.values({
			userId,
			tokenHash,
			appScope: 'teacher',
			ipAddress: meta.ipAddress ?? null,
			userAgent: meta.userAgent ?? null,
			expiresAt
		})
		.returning({ id: sessions.id });

	await db
		.update(users)
		.set({ lastLoginAt: new Date(), failedLoginAttempts: 0, lockedUntil: null })
		.where(eq(users.id, userId));

	return { rawToken, sessionId: created.id, expiresAt };
}

export async function loadTeacherAuthorization(
	userId: string,
	db: AppDatabase = getDb()
): Promise<App.Locals['user']> {
	const [userRow] = await db
		.select({
			id: users.id,
			email: users.email,
			status: users.status,
			displayName: profiles.displayName,
			firstName: profiles.firstName,
			lastName: profiles.lastName
		})
		.from(users)
		.leftJoin(profiles, eq(profiles.userId, users.id))
		.where(eq(users.id, userId))
		.limit(1);

	if (!userRow || userRow.status !== 'active') return null;

	const [roleRows, memberships] = await Promise.all([
		db
			.select({
				slug: roles.slug,
				scope: roles.scope,
				institutionId: userRoles.institutionId
			})
			.from(userRoles)
			.innerJoin(roles, eq(roles.id, userRoles.roleId))
			.where(eq(userRoles.userId, userRow.id)),
		db
			.select({
				institutionId: institutionMemberships.institutionId,
				memberRole: institutionMemberships.memberRole
			})
			.from(institutionMemberships)
			.where(
				and(
					eq(institutionMemberships.userId, userRow.id),
					eq(institutionMemberships.status, 'active')
				)
			)
	]);

	const isAdmin = roleRows.some((r) => r.scope === 'admin' || r.slug.includes('admin'));
	const isTeacher =
		roleRows.some((r) => r.scope === 'teacher' || r.slug.includes('teacher')) ||
		memberships.some((m) => m.memberRole === 'teacher' || m.memberRole === 'institution_admin');

	if (!isTeacher && !isAdmin) return null;

	const institutionId =
		memberships[0]?.institutionId ??
		roleRows.find((r) => r.institutionId)?.institutionId ??
		'';

	const fullName =
		userRow.displayName ||
		[userRow.firstName, userRow.lastName].filter(Boolean).join(' ') ||
		userRow.email;

	return {
		id: userRow.id,
		email: userRow.email,
		fullName,
		role: isAdmin ? 'admin' : 'teacher',
		institutionId,
		canCreateClassrooms: false, // Admin owns class creation & teacher assignment
		canProposeCurriculum: true,
		canCreateMaterials: true
	};
}

export async function validateSessionToken(
	rawToken: string,
	db: AppDatabase = getDb()
): Promise<{
	session: App.Locals['session'];
	user: App.Locals['user'];
}> {
	if (!rawToken) return { session: null, user: null };

	const tokenHash = hashSessionToken(rawToken);
	const now = new Date();

	const [sessionRow] = await db
		.select()
		.from(sessions)
		.where(
			and(
				eq(sessions.tokenHash, tokenHash),
				eq(sessions.appScope, 'teacher'),
				isNull(sessions.revokedAt),
				gt(sessions.expiresAt, now)
			)
		)
		.limit(1);

	if (!sessionRow) return { session: null, user: null };

	const teacherUser = await loadTeacherAuthorization(sessionRow.userId, db);
	if (!teacherUser) return { session: null, user: null };

	void db
		.update(sessions)
		.set({ lastSeenAt: now })
		.where(eq(sessions.id, sessionRow.id))
		.catch(() => {});

	return {
		session: {
			id: sessionRow.id,
			userId: sessionRow.userId,
			expiresAt: sessionRow.expiresAt
		},
		user: teacherUser
	};
}

export async function revokeSession(
	sessionId: string,
	db: AppDatabase = getDb()
): Promise<void> {
	await db
		.update(sessions)
		.set({ revokedAt: new Date(), revokedReason: 'logout' })
		.where(eq(sessions.id, sessionId));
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
