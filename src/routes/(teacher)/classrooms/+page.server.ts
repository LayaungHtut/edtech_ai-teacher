import { randomBytes } from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { and, count, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { createClassroomSchema } from '#lib/schemas';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	academicLevels,
	classroomEnrollments,
	classrooms,
	curricula,
	getDb,
	subjects
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const [rows, allCurricula, allSubjects, allLevels] = await Promise.all([
		db
			.select({
				id: classrooms.id,
				name: classrooms.name,
				description: classrooms.description,
				academicPeriod: classrooms.academicPeriod,
				enrollmentStatus: classrooms.enrollmentStatus,
				inviteCode: classrooms.inviteCode,
				isArchived: classrooms.isArchived,
				subjectName: subjects.name,
				curriculumName: curricula.name,
				levelName: academicLevels.name,
				studentCount: count(classroomEnrollments.id)
			})
			.from(classrooms)
			.innerJoin(subjects, eq(classrooms.subjectId, subjects.id))
			.innerJoin(curricula, eq(classrooms.curriculumId, curricula.id))
			.innerJoin(academicLevels, eq(classrooms.academicLevelId, academicLevels.id))
			.leftJoin(
				classroomEnrollments,
				and(
					eq(classroomEnrollments.classroomId, classrooms.id),
					eq(classroomEnrollments.isActive, true)
				)
			)
			.where(eq(classrooms.teacherId, teacher.id))
			.groupBy(classrooms.id, subjects.name, curricula.name, academicLevels.name)
			.orderBy(desc(classrooms.createdAt)),
		db.select({ id: curricula.id, name: curricula.name }).from(curricula),
		db.select({ id: subjects.id, name: subjects.name }).from(subjects),
		db.select({ id: academicLevels.id, name: academicLevels.name }).from(academicLevels)
	]);

	return {
		canCreateClassrooms: teacher.canCreateClassrooms,
		classrooms: rows.map((r) => ({ ...r, studentCount: Number(r.studentCount) })),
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
		const inviteCode = randomBytes(4).toString('hex').toUpperCase();

		await db.insert(classrooms).values({
			...parsed.data,
			institutionId: teacher.institutionId,
			teacherId: teacher.id,
			inviteCode
		});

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
			.set({ isArchived: !classroom.isArchived })
			.where(eq(classrooms.id, classroom.id));

		return { success: true };
	}
};
