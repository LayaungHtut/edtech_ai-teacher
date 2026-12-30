import { fail } from '@sveltejs/kit';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { createProblemSetSchema } from '#lib/schemas';
import { requireClassroomOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	assessmentQuestions,
	assessments,
	classroomEnrollments,
	classrooms,
	concepts,
	getDb,
	targetedProblemSets,
	users
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const teacherClassrooms = await db
		.select({ id: classrooms.id, name: classrooms.name })
		.from(classrooms)
		.where(eq(classrooms.teacherId, teacher.id));

	const classroomIds = teacherClassrooms.map((c) => c.id);

	const [sets, conceptList, availableQuestions, enrolledStudents] = await Promise.all([
		db
			.select({
				id: targetedProblemSets.id,
				title: targetedProblemSets.title,
				rationale: targetedProblemSets.rationale,
				targetConceptIds: targetedProblemSets.targetConceptIds,
				questionIds: targetedProblemSets.questionIds,
				assignedStudentIds: targetedProblemSets.assignedStudentIds,
				dueAt: targetedProblemSets.dueAt,
				classroomName: classrooms.name
			})
			.from(targetedProblemSets)
			.innerJoin(classrooms, eq(targetedProblemSets.classroomId, classrooms.id))
			.where(eq(targetedProblemSets.teacherId, teacher.id))
			.orderBy(desc(targetedProblemSets.createdAt)),
		db.select({ id: concepts.id, title: concepts.title }).from(concepts).limit(100),
		db
			.select({
				id: assessmentQuestions.id,
				stem: assessmentQuestions.stem,
				difficulty: assessmentQuestions.difficulty,
				conceptId: assessmentQuestions.conceptId,
				conceptTitle: concepts.title
			})
			.from(assessmentQuestions)
			.innerJoin(assessments, eq(assessmentQuestions.assessmentId, assessments.id))
			.innerJoin(concepts, eq(assessmentQuestions.conceptId, concepts.id))
			.where(
				and(
					eq(assessments.teacherId, teacher.id),
					eq(assessmentQuestions.teacherApproved, true)
				)
			)
			.limit(100),
		classroomIds.length > 0
			? db
					.select({
						classroomId: classroomEnrollments.classroomId,
						studentId: users.id,
						fullName: users.fullName
					})
					.from(classroomEnrollments)
					.innerJoin(users, eq(classroomEnrollments.studentId, users.id))
					.where(
						and(
							inArray(classroomEnrollments.classroomId, classroomIds),
							eq(classroomEnrollments.isActive, true)
						)
					)
			: Promise.resolve([])
	]);

	return {
		problemSets: sets.map((s) => ({ ...s, dueAt: s.dueAt?.toISOString() ?? null })),
		classrooms: teacherClassrooms,
		concepts: conceptList,
		availableQuestions,
		enrolledStudents
	};
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();

		const dueAtRaw = String(fd.get('dueAt') ?? '');
		const dueAtIso = dueAtRaw ? new Date(dueAtRaw).toISOString() : '';

		const parsed = createProblemSetSchema.safeParse({
			classroomId: String(fd.get('classroomId') ?? ''),
			title: String(fd.get('title') ?? ''),
			rationale: String(fd.get('rationale') ?? ''),
			targetConceptIds: fd.getAll('targetConceptIds').map(String).filter(Boolean),
			questionIds: fd.getAll('questionIds').map(String).filter(Boolean),
			assignedStudentIds: fd.getAll('assignedStudentIds').map(String).filter(Boolean),
			dueAt: dueAtIso
		});

		if (!parsed.success) {
			return fail(400, { error: 'Select a classroom, title, rationale, and at least one concept.' });
		}

		const db = getDb();
		await requireClassroomOwner(teacher.id, parsed.data.classroomId, db);

		await db.insert(targetedProblemSets).values({
			classroomId: parsed.data.classroomId,
			teacherId: teacher.id,
			title: parsed.data.title,
			rationale: parsed.data.rationale,
			targetConceptIds: parsed.data.targetConceptIds,
			questionIds: parsed.data.questionIds,
			assignedStudentIds: parsed.data.assignedStudentIds,
			dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null
		});

		return { successMessage: 'Targeted problem set created and assigned.' };
	},

	delete: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const db = getDb();

		await db
			.delete(targetedProblemSets)
			.where(
				and(eq(targetedProblemSets.id, id), eq(targetedProblemSets.teacherId, teacher.id))
			);

		return { successMessage: 'Targeted problem set deleted.' };
	}
};
