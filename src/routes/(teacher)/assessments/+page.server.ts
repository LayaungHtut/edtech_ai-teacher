import { fail } from '@sveltejs/kit';
import { desc, eq, inArray, or } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { createAssessmentSchema } from '#lib/schemas';
import {
	getTeacherClassroomIds,
	requireAssessmentOwner,
	requireClassroomOwner,
	requireTeacher
} from '#lib/server/auth/guards';
import { answerOptions, assessmentQuestions, assessments, classrooms, getDb } from '#lib/server/db';

const TYPE_MAP = {
	MCQ: 'formative',
	DIAGNOSTIC: 'diagnostic',
	TOPIC_QUIZ: 'formative',
	TIMED: 'summative',
	PRACTICE: 'practice_check',
	RETENTION: 'retention_check'
} as const;

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const ownedIds = await getTeacherClassroomIds(teacher.id, db);

	const [rows, teacherClassrooms] = await Promise.all([
		db
			.select({
				id: assessments.id,
				title: assessments.title,
				type: assessments.assessmentType,
				status: assessments.status,
				durationMinutes: assessments.timeLimitMinutes,
				classroomName: classrooms.name
			})
			.from(assessments)
			.leftJoin(classrooms, eq(assessments.classroomId, classrooms.id))
			.where(
				ownedIds.length > 0
					? or(eq(assessments.authorId, teacher.id), inArray(assessments.classroomId, ownedIds))
					: eq(assessments.authorId, teacher.id)
			)
			.orderBy(desc(assessments.updatedAt)),
		ownedIds.length > 0
			? db
					.select({ id: classrooms.id, name: classrooms.name })
					.from(classrooms)
					.where(inArray(classrooms.id, ownedIds))
			: Promise.resolve([])
	]);

	return {
		assessments: rows.map((r) => ({
			id: r.id,
			title: r.title,
			type: r.type.toUpperCase(),
			status: r.status.toUpperCase(),
			durationMinutes: r.durationMinutes ?? 30,
			dueAt: null,
			classroomName: r.classroomName ?? 'General'
		})),
		classrooms: teacherClassrooms
	};
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();

		const parsed = createAssessmentSchema.safeParse({
			classroomId: String(fd.get('classroomId') ?? ''),
			title: String(fd.get('title') ?? ''),
			description: String(fd.get('description') ?? ''),
			type: String(fd.get('type') ?? 'TOPIC_QUIZ'),
			durationMinutes: fd.get('durationMinutes') ?? 30,
			maxAttempts: fd.get('maxAttempts') ?? 1
		});

		if (!parsed.success) {
			return fail(400, { error: 'Please complete all required assessment fields.' });
		}

		const db = getDb();
		const classroom = await requireClassroomOwner(teacher.id, parsed.data.classroomId, db);

		await db.insert(assessments).values({
			classroomId: classroom.id,
			curriculumId: classroom.curriculumId,
			authorId: teacher.id,
			title: parsed.data.title,
			description: parsed.data.description,
			assessmentType: TYPE_MAP[parsed.data.type],
			sourceScope: 'teacher',
			status: 'draft',
			timeLimitMinutes: parsed.data.durationMinutes,
			maxAttempts: parsed.data.maxAttempts
		});

		return { success: true };
	},

	duplicate: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const assessmentId = String(fd.get('assessmentId') ?? '');
		const db = getDb();
		const source = await requireAssessmentOwner(teacher.id, assessmentId, db);

		const [copy] = await db
			.insert(assessments)
			.values({
				classroomId: source.classroomId,
				curriculumId: source.curriculumId,
				authorId: teacher.id,
				title: `${source.title} (Copy)`,
				description: source.description,
				assessmentType: source.assessmentType,
				sourceScope: 'teacher',
				status: 'draft',
				timeLimitMinutes: source.timeLimitMinutes,
				maxAttempts: source.maxAttempts
			})
			.returning();

		if (copy) {
			const sourceQuestions = await db
				.select()
				.from(assessmentQuestions)
				.where(eq(assessmentQuestions.assessmentId, source.id));

			for (const q of sourceQuestions) {
				const [qCopy] = await db
					.insert(assessmentQuestions)
					.values({
						assessmentId: copy.id,
						sourceScope: 'teacher',
						questionType: q.questionType,
						promptMarkdown: q.promptMarkdown,
						solutionMarkdown: q.solutionMarkdown,
						hintsJson: q.hintsJson,
						difficulty: q.difficulty,
						status: q.status,
						authorId: teacher.id,
						sortOrder: q.sortOrder
					})
					.returning({ id: assessmentQuestions.id });

				if (qCopy) {
					const opts = await db
						.select()
						.from(answerOptions)
						.where(eq(answerOptions.questionId, q.id));
					if (opts.length > 0) {
						await db.insert(answerOptions).values(
							opts.map((o) => ({
								questionId: qCopy.id,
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

		return { success: true };
	},

	archive: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const assessmentId = String(fd.get('assessmentId') ?? '');
		const db = getDb();
		const existing = await requireAssessmentOwner(teacher.id, assessmentId, db);

		await db
			.update(assessments)
			.set({ status: 'archived', updatedAt: new Date() })
			.where(eq(assessments.id, existing.id));

		return { success: true };
	}
};
