import { randomBytes } from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { createClassroomSchema } from '#lib/schemas';
import {
	getTeacherClassroomIds,
	requireClassroomOwner,
	requireTeacher
} from '#lib/server/auth/guards';
import {
	academicLevels,
	classroomMemberships,
	classrooms,
	curricula,
	getDb,
	institutions,
	subjects
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const ownedIds = await getTeacherClassroomIds(teacher.id, db);

	const [rows, allCurricula, allSubjects, allLevels] = await Promise.all([
		ownedIds.length > 0
			? db
					.select({
						id: classrooms.id,
						name: classrooms.name,
						term: classrooms.term,
						code: classrooms.code,
						status: classrooms.status,
						subjectName: subjects.name,
						curriculumName: curricula.name,
						levelName: academicLevels.name,
						studentCount: count(classroomMemberships.id)
					})
					.from(classrooms)
					.leftJoin(subjects, eq(classrooms.subjectId, subjects.id))
					.leftJoin(curricula, eq(classrooms.curriculumId, curricula.id))
					.leftJoin(academicLevels, eq(classrooms.academicLevelId, academicLevels.id))
					.leftJoin(
						classroomMemberships,
						and(
							eq(classroomMemberships.classroomId, classrooms.id),
							eq(classroomMemberships.role, 'student'),
							eq(classroomMemberships.status, 'active')
						)
					)
					.where(inArray(classrooms.id, ownedIds))
					.groupBy(classrooms.id, subjects.name, curricula.name, academicLevels.name)
					.orderBy(desc(classrooms.createdAt))
			: Promise.resolve([]),
		db.select({ id: curricula.id, name: curricula.name }).from(curricula),
		db.select({ id: subjects.id, name: subjects.name }).from(subjects),
		db.select({ id: academicLevels.id, name: academicLevels.name }).from(academicLevels)
	]);

	return {
		canCreateClassrooms: teacher.canCreateClassrooms,
		classrooms: rows.map((r) => ({
			id: r.id,
			name: r.name,
			academicPeriod: r.term ?? 'Current Term',
			inviteCode: r.code,
			isArchived: r.status === 'archived',
			subjectName: r.subjectName ?? 'General',
			curriculumName: r.curriculumName ?? 'Unassigned',
			levelName: r.levelName ?? 'All Levels',
			studentCount: Number(r.studentCount)
		})),
		options: { curricula: allCurricula, subjects: allSubjects, levels: allLevels }
	};
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		if (!teacher.canCreateClassrooms) {
			return fail(403, { error: 'Your account is not permitted to create classrooms.' });
		}

		const fd = await request.formData();
		const parsed = createClassroomSchema.safeParse({
			name: String(fd.get('name') ?? ''),
			description: String(fd.get('description') ?? ''),
			curriculumId: String(fd.get('curriculumId') ?? ''),
			subjectId: String(fd.get('subjectId') ?? ''),
			academicLevelId: String(fd.get('academicLevelId') ?? ''),
			academicPeriod: String(fd.get('academicPeriod') ?? ''),
			enrollmentStatus: String(fd.get('enrollmentStatus') ?? 'INVITE_ONLY')
		});

		if (!parsed.success) {
			return fail(400, { error: 'Please complete all required classroom fields accurately.' });
		}

		const db = getDb();
		let institutionId = teacher.institutionId;
		if (!institutionId) {
			const [firstInst] = await db.select({ id: institutions.id }).from(institutions).limit(1);
			if (!firstInst) {
				return fail(400, { error: 'No institution configured for this teacher account.' });
			}
			institutionId = firstInst.id;
		}

		const code = randomBytes(4).toString('hex').toUpperCase();

		const [created] = await db
			.insert(classrooms)
			.values({
				institutionId,
				curriculumId: parsed.data.curriculumId,
				subjectId: parsed.data.subjectId,
				academicLevelId: parsed.data.academicLevelId,
				name: parsed.data.name,
				code,
				term: parsed.data.academicPeriod,
				status: 'active',
				createdBy: teacher.id
			})
			.returning({ id: classrooms.id });

		if (created) {
			await db
				.insert(classroomMemberships)
				.values({
					classroomId: created.id,
					userId: teacher.id,
					role: 'lead_teacher',
					status: 'active'
				})
				.onConflictDoNothing();
		}

		return { success: true };
	},

	toggleArchive: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const classroomId = String(fd.get('classroomId') ?? '');
		const classroom = await requireClassroomOwner(teacher.id, classroomId);

		const db = getDb();
		await db
			.update(classrooms)
			.set({
				status: classroom.status === 'archived' ? 'active' : 'archived',
				updatedAt: new Date()
			})
			.where(eq(classrooms.id, classroom.id));

		return { success: true };
	}
};
