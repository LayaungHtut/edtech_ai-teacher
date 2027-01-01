import { fail } from '@sveltejs/kit';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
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
	subjects
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	// Strictly load classrooms assigned to this teacher by Admin via active classroom_memberships
	const ownedIds = await getTeacherClassroomIds(teacher.id, db);

	const rows =
		ownedIds.length > 0
			? await db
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
			: [];

	return {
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
		}))
	};
};

export const actions: Actions = {
	create: async ({ locals }) => {
		requireTeacher(locals);
		return fail(403, {
			error:
				'Administrators create classes (grade + subject) and assign teachers. Contact your school administrator to be assigned to a new class.'
		});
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
