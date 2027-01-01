import { asc, eq, inArray } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { getTeacherClassroomIds, requireTeacher } from '#lib/server/auth/guards';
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

	const teacherRooms =
		ownedIds.length > 0
			? await db
					.select({
						id: classrooms.id,
						name: classrooms.name,
						curriculumId: classrooms.curriculumId,
						subjectId: classrooms.subjectId,
						academicLevelId: classrooms.academicLevelId
					})
					.from(classrooms)
					.where(inArray(classrooms.id, ownedIds))
			: [];

	const allowedCurriculumIds = Array.from(
		new Set(teacherRooms.map((r) => r.curriculumId).filter((id): id is string => Boolean(id)))
	);

	const chapterRows =
		allowedCurriculumIds.length > 0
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
					.where(inArray(curricula.id, allowedCurriculumIds))
					.orderBy(asc(academicLevels.sortOrder), asc(subjects.sortOrder), asc(chapters.sortOrder))
			: await db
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
					.orderBy(asc(academicLevels.sortOrder), asc(subjects.sortOrder), asc(chapters.sortOrder))
					.limit(100);

	return {
		chapters: chapterRows
	};
};
