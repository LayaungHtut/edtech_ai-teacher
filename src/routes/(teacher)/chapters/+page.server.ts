import { fail } from '@sveltejs/kit';
import { asc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import {
	getTeacherClassroomIds,
	requireClassroomOwner,
	requireTeacher
} from '#lib/server/auth/guards';
import {
	academicLevels,
	chapters,
	classrooms,
	curricula,
	getDb,
	subjects
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const ownedIds = await getTeacherClassroomIds(teacher.id, db);

	const assignedRooms =
		ownedIds.length > 0
			? await db
					.select({
						id: classrooms.id,
						name: classrooms.name,
						curriculumId: classrooms.curriculumId,
						subjectId: classrooms.subjectId,
						academicLevelId: classrooms.academicLevelId,
						subjectName: subjects.name,
						levelName: academicLevels.name
					})
					.from(classrooms)
					.leftJoin(subjects, eq(classrooms.subjectId, subjects.id))
					.leftJoin(academicLevels, eq(classrooms.academicLevelId, academicLevels.id))
					.where(inArray(classrooms.id, ownedIds))
			: [];

	const allowedSubjectIds = Array.from(
		new Set(assignedRooms.map((r) => r.subjectId).filter((id): id is string => Boolean(id)))
	);

	const chapterRows =
		allowedSubjectIds.length > 0
			? await db
					.select({
						chapterId: chapters.id,
						chapterCode: chapters.code,
						chapterTitle: chapters.title,
						chapterStatus: chapters.status,
						chapterSort: chapters.sortOrder,
						subjectId: subjects.id,
						subjectName: subjects.name,
						levelId: academicLevels.id,
						levelName: academicLevels.name,
						curriculumId: curricula.id,
						curriculumName: curricula.name
					})
					.from(chapters)
					.innerJoin(subjects, eq(chapters.subjectId, subjects.id))
					.innerJoin(academicLevels, eq(chapters.academicLevelId, academicLevels.id))
					.innerJoin(curricula, eq(subjects.curriculumId, curricula.id))
					.where(inArray(subjects.id, allowedSubjectIds))
					.orderBy(asc(academicLevels.sortOrder), asc(subjects.sortOrder), asc(chapters.sortOrder))
			: [];

	return {
		assignedRooms,
		chapters: chapterRows
	};
};

export const actions: Actions = {
	createChapter: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const classroomId = String(fd.get('classroomId') ?? '').trim();
		const code = String(fd.get('code') ?? '').trim();
		const title = String(fd.get('title') ?? '').trim();
		const description = String(fd.get('description') ?? '').trim();

		if (!classroomId || code.length < 2 || title.length < 3) {
			return fail(400, {
				error: 'Select an assigned class and provide a chapter code (e.g., CH-5) and title.'
			});
		}

		const db = getDb();
		const room = await requireClassroomOwner(teacher.id, classroomId, db);
		if (!room.subjectId || !room.academicLevelId) {
			return fail(400, {
				error: 'This assigned class is missing a subject or grade level. Ask Admin to link it.'
			});
		}

		await db.insert(chapters).values({
			subjectId: room.subjectId,
			academicLevelId: room.academicLevelId,
			code,
			title,
			description,
			status: 'published'
		});

		return { successMessage: `Chapter "${title}" created under your assigned class.` };
	}
};
