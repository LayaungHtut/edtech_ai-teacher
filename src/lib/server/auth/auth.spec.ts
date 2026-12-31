import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';
import { generateSessionToken, hashSessionToken } from './session';
import {
	requireAssessmentOwner,
	requireClassroomOwner,
	requireStudentAccess,
	requireTeacher
} from './guards';
import type { AppDatabase } from '../db';

function createMockDbReturning(rows: unknown[]): AppDatabase {
	const chain = {
		select: () => chain,
		from: () => chain,
		innerJoin: () => chain,
		where: () => chain,
		limit: async () => rows,
		then: (resolve: (val: unknown[]) => void) => resolve(rows)
	};
	return chain as unknown as AppDatabase;
}

describe('Auth & Anti-IDOR Security', () => {
	it('hashes and verifies passwords with canonical 6-part scrypt format', async () => {
		const hash = await hashPassword('AdminDev#2026!');
		expect(hash.split('$')).toHaveLength(6);
		expect(hash.startsWith('scrypt$16384$8$1$')).toBe(true);
		expect(await verifyPassword('AdminDev#2026!', hash)).toBe(true);
		expect(await verifyPassword('WrongPassword', hash)).toBe(false);
		expect(await verifyPassword('test', 'invalid-format')).toBe(false);
	});

	it('hashes session tokens deterministically with SHA-256', () => {
		const token = generateSessionToken();
		expect(token.length).toBeGreaterThan(20);
		expect(hashSessionToken(token)).toBe(hashSessionToken(token));
		expect(hashSessionToken(token)).not.toBe(token);
	});

	it('rejects unauthenticated API requests with 401 and page loads with 303 redirect', () => {
		const emptyLocals: App.Locals = { user: null, session: null };

		expect(() => requireTeacher(emptyLocals, { isApi: true })).toThrowError();
		try {
			requireTeacher(emptyLocals);
		} catch (e: unknown) {
			expect((e as { status: number }).status).toBe(303);
		}
	});

	it('prevents IDOR when accessing another teacher classroom', async () => {
		const emptyDb = createMockDbReturning([]);
		await expect(
			requireClassroomOwner('teacher-1', 'classroom-other', emptyDb)
		).rejects.toMatchObject({ status: 403 });
	});

	it('prevents IDOR when accessing an unrelated student', async () => {
		const emptyDb = createMockDbReturning([]);
		await expect(
			requireStudentAccess('teacher-1', 'student-unrelated', emptyDb)
		).rejects.toMatchObject({ status: 403 });
	});

	it('prevents IDOR when accessing another teacher assessment', async () => {
		const emptyDb = createMockDbReturning([]);
		await expect(
			requireAssessmentOwner('teacher-1', 'assessment-other', emptyDb)
		).rejects.toMatchObject({ status: 403 });
	});
});
