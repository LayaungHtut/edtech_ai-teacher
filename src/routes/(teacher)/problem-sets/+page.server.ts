import { fail } from '@sveltejs/kit';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { createProblemSetSchema } from '#lib/schemas';
import {
	getTeacherClassroomIds,
	requireClassroomOwner,
	requireTeacher
} from '#lib/server/auth/guards';
import {
	answerOptions,
	assessmentAssignments,
	assessmentQuestions,
	assessments,
	classroomMemberships,
	classrooms,
	concepts,
	getDb,
	profiles,
	questionConceptMappings,
	users
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const ownedIds = await getTeacherClassroomIds(teacher.id, db);

	const teacherClassrooms =
		ownedIds.length > 0
			? await db
					.select({ id: classrooms.id, name: classrooms.name })
					.from(classrooms)
					.where(inArray(classrooms.id, ownedIds))
			: [];

	const [sets, conceptList, availableQuestions, enrolledStudents] = await Promise.all([
		db
			.select({
				id: assessments.id,
				title: assessments.title,
				rationale: assessments.description,
				classroomName: classrooms.name
			})
			.from(assessments)
			.leftJoin(classrooms, eq(assessments.classroomId, classrooms.id))
			.where(
				and(
					eq(assessments.authorId, teacher.id),
					eq(assessments.assessmentType, 'practice_check')
				)
			)
			.orderBy(desc(assessments.createdAt)),
		db.select({ id: concepts.id, title: concepts.name }).from(concepts).limit(100),
		db
			.select({
				id: assessmentQuestions.id,
				stem: assessmentQuestions.promptMarkdown,
				difficulty: assessmentQuestions.difficulty,
				conceptId: concepts.id,
				conceptTitle: concepts.name
			})
			.from(assessmentQuestions)
			.innerJoin(
				questionConceptMappings,
				eq(questionConceptMappings.questionId, assessmentQuestions.id)
			)
			.innerJoin(concepts, eq(questionConceptMappings.conceptId, concepts.id))
			.where(eq(assessmentQuestions.status, 'published'))
			.limit(100),
		ownedIds.length > 0
			? db
					.select({
						classroomId: classroomMemberships.classroomId,
						studentId: users.id,
						fullName: profiles.displayName,
						email: users.email
					})
					.from(classroomMemberships)
					.innerJoin(users, eq(classroomMemberships.userId, users.id))
					.leftJoin(profiles, eq(profiles.userId, users.id))
					.where(
						and(
							inArray(classroomMemberships.classroomId, ownedIds),
							eq(classroomMemberships.role, 'student'),
							eq(classroomMemberships.status, 'active')
						)
					)
			: Promise.resolve([])
	]);

	return {
		problemSets: sets.map((s) => ({
			id: s.id,
			title: s.title,
			rationale: s.rationale ?? '',
			targetConceptIds: [] as string[],
			questionIds: [] as string[],
			assignedStudentIds: [] as string[],
			dueAt: null,
			classroomName: s.classroomName ?? 'General'
		})),
		classrooms: teacherClassrooms,
		concepts: conceptList,
		availableQuestions: availableQuestions.map((q) => ({
			...q,
			difficulty: q.difficulty.toUpperCase()
		})),
		enrolledStudents: enrolledStudents.map((s) => ({
			classroomId: s.classroomId,
			studentId: s.studentId,
			fullName: s.fullName ?? s.email
		}))
	};
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();

		const dueAtRaw = String(fd.get('dueAt') ?? '').trim();
		const parsedDue = dueAtRaw ? new Date(dueAtRaw) : null;
		const dueAtIso =
			parsedDue && !Number.isNaN(parsedDue.getTime()) ? parsedDue.toISOString() : '';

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
			const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid problem set details.';
			return fail(400, { error: firstIssue });
		}

		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, parsed.data.classroomId, db);

		const [created] = await db
			.insert(assessments)
			.values({
				classroomId: classroom.id,
				curriculumId: classroom.curriculumId,
				authorId: teacher.id,
				title: parsed.data.title,
				description: parsed.data.rationale,
				assessmentType: 'practice_check',
				sourceScope: 'teacher',
				status: 'published'
			})
			.returning({ id: assessments.id });

		if (created) {
			// Clone selected questions + options so edtech_ai_student can run & score this set immediately
			if (parsed.data.questionIds.length > 0) {
				const sourceQuestions = await db
					.select()
					.from(assessmentQuestions)
					.where(inArray(assessmentQuestions.id, parsed.data.questionIds));

				for (let idx = 0; idx < sourceQuestions.length; idx++) {
					const q = sourceQuestions[idx]!;
					const [clonedQ] = await db
						.insert(assessmentQuestions)
						.values({
							assessmentId: created.id,
							sourceScope: 'teacher',
							questionType: q.questionType,
							promptMarkdown: q.promptMarkdown,
							solutionMarkdown: q.solutionMarkdown,
							hintsJson: q.hintsJson,
							difficulty: q.difficulty,
							points: q.points,
							sortOrder: idx,
							status: 'published',
							authorId: teacher.id
						})
						.returning({ id: assessmentQuestions.id });

					if (clonedQ) {
						const opts = await db
							.select()
							.from(answerOptions)
							.where(eq(answerOptions.questionId, q.id));
						if (opts.length > 0) {
							await db.insert(answerOptions).values(
								opts.map((o) => ({
									questionId: clonedQ.id,
									label: o.label,
									optionMarkdown: o.optionMarkdown,
									isCorrect: o.isCorrect,
									misconceptionTagId: o.misconceptionTagId,
									feedbackMarkdown: o.feedbackMarkdown,
									sortOrder: o.sortOrder
								}))
							);
						}
					}
				}
			}

			const dueAt = parsed.data.dueAt ? new Date(parsed.data.dueAt) : null;
			if (parsed.data.assignedStudentIds.length > 0) {
				await db.insert(assessmentAssignments).values(
					parsed.data.assignedStudentIds.map((studentId) => ({
						assessmentId: created.id,
						classroomId: classroom.id,
						studentId,
						assignedBy: teacher.id,
						dueAt,
						status: 'open' as const
					}))
				);
			} else {
				await db.insert(assessmentAssignments).values({
					assessmentId: created.id,
					classroomId: classroom.id,
					assignedBy: teacher.id,
					dueAt,
					status: 'open'
				});
			}
		}

		return { successMessage: 'Targeted problem set created and assigned.' };
	},

	delete: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const id = String(fd.get('id') ?? '');
		const db = getDb();

		await db
			.delete(assessments)
			.where(and(eq(assessments.id, id), eq(assessments.authorId, teacher.id)));

		return { successMessage: 'Targeted problem set deleted.' };
	}
};
