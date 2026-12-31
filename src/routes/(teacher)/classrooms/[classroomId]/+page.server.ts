import { fail } from '@sveltejs/kit';
import { and, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import {
	classroomGroupSchema,
	frictionSettingsSchema,
	updateClassroomSchema
} from '#lib/schemas';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	classroomMemberships,
	classrooms,
	classroomSettings,
	getDb,
	platformSettings,
	profiles,
	studentSettings,
	users,
	type FrictionSettingsPayload
} from '#lib/server/db';
import {
	FALLBACK_PLATFORM_DEFAULTS,
	resolveFrictionSettings,
	validateOverridesAgainstPlatformPolicy
} from '#lib/server/services/settings';

interface StoredGroup {
	id: string;
	name: string;
	description: string;
	studentIds: string[];
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);
	const selectedOverrideStudentId = url.searchParams.get('overrideStudentId') || '';

	const [rosterRows, pendingRows, platformRows, classroomSettingRows] = await Promise.all([
		db
			.select({
				enrollmentId: classroomMemberships.id,
				studentId: users.id,
				fullName: profiles.displayName,
				email: users.email,
				enrolledAt: classroomMemberships.enrolledAt
			})
			.from(classroomMemberships)
			.innerJoin(users, eq(classroomMemberships.userId, users.id))
			.leftJoin(profiles, eq(profiles.userId, users.id))
			.where(
				and(
					eq(classroomMemberships.classroomId, classroom.id),
					eq(classroomMemberships.role, 'student'),
					eq(classroomMemberships.status, 'active')
				)
			),
		db
			.select({
				requestId: classroomMemberships.id,
				studentId: users.id,
				fullName: profiles.displayName,
				email: users.email,
				requestedAt: classroomMemberships.enrolledAt
			})
			.from(classroomMemberships)
			.innerJoin(users, eq(classroomMemberships.userId, users.id))
			.leftJoin(profiles, eq(profiles.userId, users.id))
			.where(
				and(
					eq(classroomMemberships.classroomId, classroom.id),
					eq(classroomMemberships.role, 'student'),
					eq(classroomMemberships.status, 'invited')
				)
			),
		db.select().from(platformSettings),
		db
			.select()
			.from(classroomSettings)
			.where(eq(classroomSettings.classroomId, classroom.id))
			.limit(1)
	]);

	const roster = rosterRows.map((r) => ({
		...r,
		fullName: r.fullName ?? r.email
	}));
	const pendingRequests = pendingRows.map((r) => ({
		...r,
		fullName: r.fullName ?? r.email
	}));

	const studentIds = roster.map((r) => r.studentId);
	const allStudentSettingRows =
		studentIds.length > 0
			? await db
					.select()
					.from(studentSettings)
					.where(inArray(studentSettings.studentId, studentIds))
			: [];

	const validSelectedStudent = roster.find((r) => r.studentId === selectedOverrideStudentId);
	const activeStudentOverride = validSelectedStudent
		? ((allStudentSettingRows.find((o) => o.studentId === validSelectedStudent.studentId)
				?.settingsJson as Partial<FrictionSettingsPayload>) ?? null)
		: null;

	const classroomJson = (classroomSettingRows[0]?.settingsJson ?? {}) as Record<string, unknown>;
	const groups = (Array.isArray(classroomJson._groups) ? classroomJson._groups : []) as StoredGroup[];

	const lockedKeys = platformRows
		.filter((p) => !p.allowClassroomOverride && p.key in FALLBACK_PLATFORM_DEFAULTS)
		.map((p) => p.key as keyof FrictionSettingsPayload);

	const resolvedSettings = resolveFrictionSettings({
		platformDefaults: FALLBACK_PLATFORM_DEFAULTS,
		lockedKeys,
		maxAllowedHintLevel: 3,
		classroomOverrides: classroomJson as Partial<FrictionSettingsPayload>,
		studentOverrides: activeStudentOverride
	});

	return {
		classroom: {
			id: classroom.id,
			name: classroom.name,
			description: '',
			academicPeriod: classroom.term ?? 'Current Term',
			enrollmentStatus: 'INVITE_ONLY' as const,
			inviteCode: classroom.code
		},
		roster,
		pendingRequests,
		groups,
		selectedOverrideStudentId: validSelectedStudent?.studentId ?? '',
		hasStudentOverride: Boolean(
			activeStudentOverride && Object.keys(activeStudentOverride).length > 0
		),
		overrideCountByStudent: allStudentSettingRows
			.filter((o) => Object.keys(o.settingsJson).length > 0)
			.map((o) => o.studentId),
		resolvedSettings
	};
};

export const actions: Actions = {
	updateClassroom: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const parsed = updateClassroomSchema.safeParse({
			name: String(fd.get('name') ?? ''),
			academicPeriod: String(fd.get('academicPeriod') ?? '')
		});

		if (!parsed.success) {
			return fail(400, { error: 'Please provide valid classroom details.' });
		}

		await db
			.update(classrooms)
			.set({
				name: parsed.data.name ?? classroom.name,
				term: parsed.data.academicPeriod ?? classroom.term,
				updatedAt: new Date()
			})
			.where(eq(classrooms.id, classroom.id));

		return { successMessage: 'Classroom details updated.' };
	},

	addStudent: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const email = String(fd.get('email') ?? '')
			.trim()
			.toLowerCase();
		if (!email || !email.includes('@')) {
			return fail(400, { error: 'Enter a valid student email address.' });
		}

		const [student] = await db.select().from(users).where(eq(users.email, email)).limit(1);
		if (!student) {
			return fail(404, { error: 'No user account found with that email.' });
		}

		await db
			.insert(classroomMemberships)
			.values({
				classroomId: classroom.id,
				userId: student.id,
				role: 'student',
				status: 'active'
			})
			.onConflictDoUpdate({
				target: [classroomMemberships.classroomId, classroomMemberships.userId],
				set: { status: 'active', role: 'student' }
			});

		return { successMessage: `${student.email} added to classroom.` };
	},

	reviewRequest: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const requestId = String(fd.get('requestId') ?? '');
		const decision = String(fd.get('decision') ?? '');

		await db
			.update(classroomMemberships)
			.set({ status: decision === 'APPROVED' ? 'active' : 'dropped' })
			.where(
				and(
					eq(classroomMemberships.id, requestId),
					eq(classroomMemberships.classroomId, classroom.id)
				)
			);

		return { successMessage: `Enrollment request ${decision.toLowerCase()}.` };
	},

	removeStudent: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const studentId = String(fd.get('studentId') ?? '');
		await db
			.update(classroomMemberships)
			.set({ status: 'dropped' })
			.where(
				and(
					eq(classroomMemberships.classroomId, classroom.id),
					eq(classroomMemberships.userId, studentId)
				)
			);

		return { successMessage: 'Student removed from classroom.' };
	},

	createGroup: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const parsed = classroomGroupSchema.safeParse({
			name: String(fd.get('name') ?? ''),
			description: String(fd.get('description') ?? ''),
			studentIds: fd.getAll('studentIds').map(String).filter(Boolean)
		});
		if (!parsed.success) {
			return fail(400, { error: 'Invalid student group details.' });
		}

		const [existingRow] = await db
			.select()
			.from(classroomSettings)
			.where(eq(classroomSettings.classroomId, classroom.id))
			.limit(1);

		const currentJson = (existingRow?.settingsJson ?? {}) as Record<string, unknown>;
		const currentGroups = (Array.isArray(currentJson._groups) ? currentJson._groups : []) as StoredGroup[];
		const nextGroups: StoredGroup[] = [
			...currentGroups,
			{ id: crypto.randomUUID(), ...parsed.data }
		];

		await db
			.insert(classroomSettings)
			.values({
				classroomId: classroom.id,
				settingsJson: { ...currentJson, _groups: nextGroups },
				updatedBy: teacher.id
			})
			.onConflictDoUpdate({
				target: [classroomSettings.classroomId],
				set: {
					settingsJson: { ...currentJson, _groups: nextGroups },
					updatedBy: teacher.id,
					updatedAt: new Date()
				}
			});

		return { successMessage: 'Student group created.' };
	},

	deleteGroup: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const groupId = String(fd.get('groupId') ?? '');

		const [existingRow] = await db
			.select()
			.from(classroomSettings)
			.where(eq(classroomSettings.classroomId, classroom.id))
			.limit(1);

		const currentJson = (existingRow?.settingsJson ?? {}) as Record<string, unknown>;
		const currentGroups = (Array.isArray(currentJson._groups) ? currentJson._groups : []) as StoredGroup[];
		const nextGroups = currentGroups.filter((g) => g.id !== groupId);

		await db
			.update(classroomSettings)
			.set({
				settingsJson: { ...currentJson, _groups: nextGroups },
				updatedBy: teacher.id,
				updatedAt: new Date()
			})
			.where(eq(classroomSettings.classroomId, classroom.id));

		return { successMessage: 'Student group deleted.' };
	},

	updateSettings: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const practiceModes = fd.getAll('practiceModes').map(String);
		const parsed = frictionSettingsSchema.safeParse({
			assessmentDurationMinutes: fd.get('assessmentDurationMinutes'),
			questionCount: fd.get('questionCount'),
			difficulty: fd.get('difficulty') || undefined,
			hintsEnabled: fd.get('hintsEnabled') === 'on',
			maxHintLevel: fd.get('maxHintLevel'),
			practiceModes: practiceModes.length > 0 ? practiceModes : undefined,
			retentionIntervalDays: fd.get('retentionIntervalDays'),
			aiTutorEnabled: fd.get('aiTutorEnabled') === 'on'
		});

		if (!parsed.success) {
			return fail(400, { error: 'Invalid classroom settings values.' });
		}

		const policy = validateOverridesAgainstPlatformPolicy(
			parsed.data as Partial<FrictionSettingsPayload>,
			[],
			3
		);
		if (!policy.valid) {
			return fail(403, { error: policy.violations.join(' ') });
		}

		const studentId = String(fd.get('studentId') ?? '');
		if (studentId) {
			await db
				.insert(studentSettings)
				.values({
					studentId,
					settingsJson: parsed.data as Record<string, unknown>
				})
				.onConflictDoUpdate({
					target: [studentSettings.studentId],
					set: {
						settingsJson: parsed.data as Record<string, unknown>,
						updatedAt: new Date()
					}
				});
			return { successMessage: 'Student friction override saved.' };
		}

		const [existingRow] = await db
			.select()
			.from(classroomSettings)
			.where(eq(classroomSettings.classroomId, classroom.id))
			.limit(1);
		const currentJson = (existingRow?.settingsJson ?? {}) as Record<string, unknown>;

		await db
			.insert(classroomSettings)
			.values({
				classroomId: classroom.id,
				settingsJson: { ...currentJson, ...parsed.data },
				updatedBy: teacher.id
			})
			.onConflictDoUpdate({
				target: [classroomSettings.classroomId],
				set: {
					settingsJson: { ...currentJson, ...parsed.data },
					updatedBy: teacher.id,
					updatedAt: new Date()
				}
			});

		return { successMessage: 'Classroom default settings saved.' };
	},

	resetStudentOverride: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const studentId = String(fd.get('studentId') ?? '');
		if (!studentId) return fail(400, { error: 'Student ID is required.' });

		await db.delete(studentSettings).where(eq(studentSettings.studentId, studentId));
		return { successMessage: 'Student override reset to inherit classroom defaults.' };
	}
};
