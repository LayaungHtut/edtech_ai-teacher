import { fail } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import {
	classroomGroupSchema,
	frictionSettingsSchema,
	updateClassroomSchema
} from '#lib/schemas';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	classroomEnrollments,
	classroomGroups,
	classroomSettings,
	enrollmentRequests,
	getDb,
	platformSettings,
	studentSettingOverrides,
	users,
	type FrictionSettingsPayload
} from '#lib/server/db';
import {
	FALLBACK_PLATFORM_DEFAULTS,
	resolveFrictionSettings,
	validateOverridesAgainstPlatformPolicy
} from '#lib/server/services/settings';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);
	const selectedOverrideStudentId = url.searchParams.get('overrideStudentId') || '';

	const [roster, pendingRequests, groups, platformRows, classroomSettingRows, allStudentOverrides] =
		await Promise.all([
			db
				.select({
					enrollmentId: classroomEnrollments.id,
					studentId: users.id,
					fullName: users.fullName,
					email: users.email,
					enrolledAt: classroomEnrollments.enrolledAt
				})
				.from(classroomEnrollments)
				.innerJoin(users, eq(classroomEnrollments.studentId, users.id))
				.where(
					and(
						eq(classroomEnrollments.classroomId, classroom.id),
						eq(classroomEnrollments.isActive, true)
					)
				),
			db
				.select({
					requestId: enrollmentRequests.id,
					studentId: users.id,
					fullName: users.fullName,
					email: users.email,
					requestedAt: enrollmentRequests.requestedAt
				})
				.from(enrollmentRequests)
				.innerJoin(users, eq(enrollmentRequests.studentId, users.id))
				.where(
					and(
						eq(enrollmentRequests.classroomId, classroom.id),
						eq(enrollmentRequests.status, 'PENDING')
					)
				),
			db
				.select()
				.from(classroomGroups)
				.where(eq(classroomGroups.classroomId, classroom.id)),
			db
				.select()
				.from(platformSettings)
				.where(eq(platformSettings.institutionId, teacher.institutionId))
				.limit(1),
			db
				.select()
				.from(classroomSettings)
				.where(eq(classroomSettings.classroomId, classroom.id))
				.limit(1),
			db
				.select()
				.from(studentSettingOverrides)
				.where(eq(studentSettingOverrides.classroomId, classroom.id))
		]);

	const validSelectedStudent = roster.find((r) => r.studentId === selectedOverrideStudentId);
	const activeStudentOverride = validSelectedStudent
		? allStudentOverrides.find((o) => o.studentId === validSelectedStudent.studentId)?.overrides ??
			null
		: null;

	const platformRow = platformRows[0];
	const resolvedSettings = resolveFrictionSettings({
		platformDefaults: platformRow?.defaults ?? FALLBACK_PLATFORM_DEFAULTS,
		lockedKeys: platformRow?.lockedKeys ?? [],
		maxAllowedHintLevel: platformRow?.maxAllowedHintLevel ?? 3,
		classroomOverrides: classroomSettingRows[0]?.overrides ?? {},
		studentOverrides: activeStudentOverride
	});

	return {
		classroom,
		roster,
		pendingRequests,
		groups,
		selectedOverrideStudentId: validSelectedStudent?.studentId ?? '',
		hasStudentOverride: Boolean(activeStudentOverride),
		overrideCountByStudent: allStudentOverrides.map((o) => o.studentId),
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
			description: String(fd.get('description') ?? ''),
			academicPeriod: String(fd.get('academicPeriod') ?? ''),
			enrollmentStatus: String(fd.get('enrollmentStatus') ?? classroom.enrollmentStatus)
		});

		if (!parsed.success) {
			return fail(400, { error: 'Please provide valid classroom details.' });
		}

		await db
			.update(classrooms)
			.set({
				name: parsed.data.name ?? classroom.name,
				description: parsed.data.description ?? classroom.description,
				academicPeriod: parsed.data.academicPeriod ?? classroom.academicPeriod,
				enrollmentStatus: parsed.data.enrollmentStatus ?? classroom.enrollmentStatus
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

		const studentRows = await db
			.select()
			.from(users)
			.where(
				and(
					eq(users.email, email),
					eq(users.institutionId, teacher.institutionId),
					eq(users.role, 'student')
				)
			)
			.limit(1);

		const student = studentRows[0];
		if (!student) {
			return fail(404, {
				error: 'No student account found in your institution with that email.'
			});
		}

		await db
			.insert(classroomEnrollments)
			.values({ classroomId: classroom.id, studentId: student.id, isActive: true })
			.onConflictDoUpdate({
				target: [classroomEnrollments.classroomId, classroomEnrollments.studentId],
				set: { isActive: true }
			});

		return { successMessage: `${student.fullName} added to classroom.` };
	},

	reviewRequest: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const requestId = String(fd.get('requestId') ?? '');
		const decision = String(fd.get('decision') ?? '');
		if (decision !== 'APPROVED' && decision !== 'REJECTED') {
			return fail(400, { error: 'Invalid enrollment decision.' });
		}

		const reqRows = await db
			.select()
			.from(enrollmentRequests)
			.where(
				and(
					eq(enrollmentRequests.id, requestId),
					eq(enrollmentRequests.classroomId, classroom.id)
				)
			)
			.limit(1);

		const reqRow = reqRows[0];
		if (!reqRow) return fail(404, { error: 'Enrollment request not found.' });

		await db
			.update(enrollmentRequests)
			.set({ status: decision, reviewedAt: new Date() })
			.where(eq(enrollmentRequests.id, reqRow.id));

		if (decision === 'APPROVED') {
			await db
				.insert(classroomEnrollments)
				.values({ classroomId: classroom.id, studentId: reqRow.studentId, isActive: true })
				.onConflictDoUpdate({
					target: [classroomEnrollments.classroomId, classroomEnrollments.studentId],
					set: { isActive: true }
				});
		}

		return { successMessage: `Enrollment request ${decision.toLowerCase()}.` };
	},

	removeStudent: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const studentId = String(fd.get('studentId') ?? '');
		await db
			.update(classroomEnrollments)
			.set({ isActive: false })
			.where(
				and(
					eq(classroomEnrollments.classroomId, classroom.id),
					eq(classroomEnrollments.studentId, studentId)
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

		await db.insert(classroomGroups).values({
			classroomId: classroom.id,
			...parsed.data
		});

		return { successMessage: 'Student group created.' };
	},

	deleteGroup: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const groupId = String(fd.get('groupId') ?? '');
		await db
			.delete(classroomGroups)
			.where(
				and(eq(classroomGroups.id, groupId), eq(classroomGroups.classroomId, classroom.id))
			);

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

		const platformRows = await db
			.select()
			.from(platformSettings)
			.where(eq(platformSettings.institutionId, teacher.institutionId))
			.limit(1);

		const policy = validateOverridesAgainstPlatformPolicy(
			parsed.data as Partial<FrictionSettingsPayload>,
			platformRows[0]?.lockedKeys ?? [],
			platformRows[0]?.maxAllowedHintLevel ?? 3
		);

		if (!policy.valid) {
			return fail(403, { error: policy.violations.join(' ') });
		}

		const studentId = String(fd.get('studentId') ?? '');
		if (studentId) {
			await db
				.insert(studentSettingOverrides)
				.values({
					classroomId: classroom.id,
					studentId,
					overrides: parsed.data as Partial<FrictionSettingsPayload>
				})
				.onConflictDoUpdate({
					target: [studentSettingOverrides.classroomId, studentSettingOverrides.studentId],
					set: {
						overrides: parsed.data as Partial<FrictionSettingsPayload>,
						updatedAt: new Date()
					}
				});
			return { successMessage: 'Student friction override saved.' };
		}

		await db
			.insert(classroomSettings)
			.values({
				classroomId: classroom.id,
				overrides: parsed.data as Partial<FrictionSettingsPayload>
			})
			.onConflictDoUpdate({
				target: [classroomSettings.classroomId],
				set: {
					overrides: parsed.data as Partial<FrictionSettingsPayload>,
					updatedAt: new Date()
				}
			});

		return { successMessage: 'Classroom default settings saved.' };
	},

	resetStudentOverride: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, params.classroomId, db);

		const fd = await request.formData();
		const studentId = String(fd.get('studentId') ?? '');
		if (!studentId) return fail(400, { error: 'Student ID is required.' });

		await db
			.delete(studentSettingOverrides)
			.where(
				and(
					eq(studentSettingOverrides.classroomId, classroom.id),
					eq(studentSettingOverrides.studentId, studentId)
				)
			);

		return { successMessage: 'Student override reset to inherit classroom defaults.' };
	}
};
