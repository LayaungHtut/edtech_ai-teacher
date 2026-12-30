import { fail } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { createAssessmentSchema } from '#lib/schemas';
import {
	requireAssessmentOwner,
	requireClassroomOwner,
	requireTeacher
} from '#lib/server/auth/guards';
import { assessmentQuestions, assessments, classrooms, getDb } from '#lib/server/db';

export const load: PageServerLoad = async ({ locals }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const [rows, teacherClassrooms] = await Promise.all([
		db
			.select({
				id: assessments.id,
				title: assessments.title,
				type: assessments.type,
				status: assessments.status,
				durationMinutes: assessments.durationMinutes,
				dueAt: assessments.dueAt,
				classroomName: classrooms.name
			})
			.from(assessments)
			.innerJoin(classrooms, eq(assessments.classroomId, classrooms.id))
			.where(eq(assessments.teacherId, teacher.id))
			.orderBy(desc(assessments.updatedAt)),
		db
			.select({ id: classrooms.id, name: classrooms.name })
			.from(classrooms)
			.where(eq(classrooms.teacherId, teacher.id))
	]);

	return {
		assessments: rows.map((r) => ({ ...r, dueAt: r.dueAt?.toISOString() ?? null })),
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
			maxAttempts: fd.get('maxAttempts') ?? 1,
			availableFrom: String(fd.get('availableFrom') ?? ''),
			dueAt: String(fd.get('dueAt') ?? '')
		});

		if (!parsed.success) {
			return fail(400, { error: 'Please complete all required assessment fields.' });
		}

		const db = getDb();
		await requireClassroomOwner(teacher.id, parsed.data.classroomId, db);

		await db.insert(assessments).values({
			classroomId: parsed.data.classroomId,
			teacherId: teacher.id,
			title: parsed.data.title,
			description: parsed.data.description,
			type: parsed.data.type,
			status: 'DRAFT',
			durationMinutes: parsed.data.durationMinutes,
			maxAttempts: parsed.data.maxAttempts,
			availableFrom: parsed.data.availableFrom ? new Date(parsed.data.availableFrom) : null,
			dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null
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
				teacherId: teacher.id,
				title: `${source.title} (Copy)`,
				description: source.description,
				type: source.type,
				status: 'DRAFT',
				durationMinutes: source.durationMinutes,
				maxAttempts: source.maxAttempts
			})
			.returning();

		const sourceQuestions = await db
			.select()
			.from(assessmentQuestions)
			.where(eq(assessmentQuestions.assessmentId, source.id));

		if (copy && sourceQuestions.length > 0) {
			await db.insert(assessmentQuestions).values(
				sourceQuestions.map((q) => ({
					assessmentId: copy.id,
					conceptId: q.conceptId,
					stem: q.stem,
					options: q.options,
					correctOptionKey: q.correctOptionKey,
					explanation: q.explanation,
					difficulty: q.difficulty,
					learningObjective: q.learningObjective,
					aiGenerated: q.aiGenerated,
					aiProvider: q.aiProvider,
					teacherApproved: q.teacherApproved,
					sortOrder: q.sortOrder
				}))
			);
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
			.set({ status: 'ARCHIVED', updatedAt: new Date() })
			.where(eq(assessments.id, existing.id));

		return { success: true };
	}
};
