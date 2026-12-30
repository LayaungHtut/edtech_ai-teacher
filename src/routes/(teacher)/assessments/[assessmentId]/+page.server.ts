import { fail } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { assessmentQuestionSchema } from '#lib/schemas';
import { requireAssessmentOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	academicLevels,
	assessmentAttempts,
	assessmentQuestions,
	assessments,
	chapters,
	classroomEnrollments,
	concepts,
	curricula,
	getDb,
	misconceptionTags,
	subjects,
	topics,
	users
} from '#lib/server/db';

export const load: PageServerLoad = async ({ locals, params }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

	const [questions, attempts, conceptRows, tags, enrolledStudents] = await Promise.all([
		db
			.select()
			.from(assessmentQuestions)
			.where(eq(assessmentQuestions.assessmentId, assessment.id))
			.orderBy(assessmentQuestions.sortOrder),
		db
			.select({
				attemptId: assessmentAttempts.id,
				studentId: users.id,
				studentName: users.fullName,
				scorePercent: assessmentAttempts.scorePercent,
				submittedAt: assessmentAttempts.submittedAt
			})
			.from(assessmentAttempts)
			.innerJoin(users, eq(assessmentAttempts.studentId, users.id))
			.where(eq(assessmentAttempts.assessmentId, assessment.id))
			.orderBy(desc(assessmentAttempts.submittedAt)),
		db
			.select({
				id: concepts.id,
				title: concepts.title,
				topicTitle: topics.title,
				chapterTitle: chapters.title,
				subjectName: subjects.name,
				curriculumName: curricula.name
			})
			.from(concepts)
			.innerJoin(topics, eq(concepts.topicId, topics.id))
			.innerJoin(chapters, eq(topics.chapterId, chapters.id))
			.innerJoin(academicLevels, eq(chapters.academicLevelId, academicLevels.id))
			.innerJoin(subjects, eq(academicLevels.subjectId, subjects.id))
			.innerJoin(curricula, eq(subjects.curriculumId, curricula.id))
			.limit(150),
		db
			.select({
				id: misconceptionTags.id,
				conceptId: misconceptionTags.conceptId,
				code: misconceptionTags.code,
				label: misconceptionTags.label
			})
			.from(misconceptionTags),
		db
			.select({
				studentId: users.id,
				fullName: users.fullName
			})
			.from(classroomEnrollments)
			.innerJoin(users, eq(classroomEnrollments.studentId, users.id))
			.where(
				and(
					eq(classroomEnrollments.classroomId, assessment.classroomId),
					eq(classroomEnrollments.isActive, true)
				)
			)
	]);

	return {
		assessment: {
			...assessment,
			availableFrom: assessment.availableFrom?.toISOString() ?? null,
			dueAt: assessment.dueAt?.toISOString() ?? null
		},
		questions,
		unapprovedAiCount: questions.filter((q) => q.aiGenerated && !q.teacherApproved).length,
		attempts: attempts.map((a) => ({
			...a,
			submittedAt: a.submittedAt?.toISOString() ?? null
		})),
		concepts: conceptRows,
		misconceptionTags: tags,
		enrolledStudents
	};
};

export const actions: Actions = {
	addQuestion: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		const fd = await request.formData();
		const options = [
			{
				key: 'A',
				text: String(fd.get('optionA') ?? ''),
				possibleMisconceptionTagId: String(fd.get('tagA') ?? '') || null,
				diagnosticNote: String(fd.get('noteA') ?? '') || null
			},
			{
				key: 'B',
				text: String(fd.get('optionB') ?? ''),
				possibleMisconceptionTagId: String(fd.get('tagB') ?? '') || null,
				diagnosticNote: String(fd.get('noteB') ?? '') || null
			},
			{
				key: 'C',
				text: String(fd.get('optionC') ?? ''),
				possibleMisconceptionTagId: String(fd.get('tagC') ?? '') || null,
				diagnosticNote: String(fd.get('noteC') ?? '') || null
			},
			{
				key: 'D',
				text: String(fd.get('optionD') ?? ''),
				possibleMisconceptionTagId: String(fd.get('tagD') ?? '') || null,
				diagnosticNote: String(fd.get('noteD') ?? '') || null
			}
		].filter((o) => o.text.trim().length > 0);

		const parsed = assessmentQuestionSchema.safeParse({
			conceptId: String(fd.get('conceptId') ?? ''),
			stem: String(fd.get('stem') ?? ''),
			options,
			correctOptionKey: String(fd.get('correctOptionKey') ?? 'A'),
			explanation: String(fd.get('explanation') ?? ''),
			difficulty: String(fd.get('difficulty') ?? 'MEDIUM'),
			learningObjective: String(fd.get('learningObjective') ?? '')
		});

		if (!parsed.success) {
			return fail(400, {
				error: 'Invalid question payload. Ensure concept, stem, at least 2 options, objective, and explanation.'
			});
		}

		await db.insert(assessmentQuestions).values({
			assessmentId: assessment.id,
			...parsed.data,
			aiGenerated: false,
			teacherApproved: true,
			approvedByTeacherId: teacher.id,
			approvedAt: new Date()
		});

		return { successMessage: 'Question added to assessment.' };
	},

	updateQuestion: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		const fd = await request.formData();
		const questionId = String(fd.get('questionId') ?? '');
		const stem = String(fd.get('stem') ?? '').trim();
		const explanation = String(fd.get('explanation') ?? '').trim();
		const learningObjective = String(fd.get('learningObjective') ?? '').trim();
		const correctOptionKey = String(fd.get('correctOptionKey') ?? 'A').trim();

		if (stem.length < 5 || explanation.length < 5) {
			return fail(400, { error: 'Question stem and explanation must be at least 5 characters.' });
		}

		await db
			.update(assessmentQuestions)
			.set({
				stem,
				explanation,
				learningObjective,
				correctOptionKey
			})
			.where(
				and(
					eq(assessmentQuestions.id, questionId),
					eq(assessmentQuestions.assessmentId, assessment.id)
				)
			);

		return { successMessage: 'Question edits saved.' };
	},

	deleteQuestion: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		const fd = await request.formData();
		const questionId = String(fd.get('questionId') ?? '');

		await db
			.delete(assessmentQuestions)
			.where(
				and(
					eq(assessmentQuestions.id, questionId),
					eq(assessmentQuestions.assessmentId, assessment.id)
				)
			);

		return { successMessage: 'Question deleted.' };
	},

	approveQuestion: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		const fd = await request.formData();
		const questionId = String(fd.get('questionId') ?? '');

		await db
			.update(assessmentQuestions)
			.set({
				teacherApproved: true,
				approvedByTeacherId: teacher.id,
				approvedAt: new Date()
			})
			.where(
				and(
					eq(assessmentQuestions.id, questionId),
					eq(assessmentQuestions.assessmentId, assessment.id)
				)
			);

		return { successMessage: 'Question verified and approved by teacher.' };
	},

	scheduleAndAssign: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		const fd = await request.formData();
		const availableFromRaw = String(fd.get('availableFrom') ?? '');
		const dueAtRaw = String(fd.get('dueAt') ?? '');
		const assignedStudentIds = fd.getAll('assignedStudentIds').map(String).filter(Boolean);

		const availableFrom = availableFromRaw ? new Date(availableFromRaw) : null;
		const dueAt = dueAtRaw ? new Date(dueAtRaw) : null;

		if (availableFrom && dueAt && dueAt <= availableFrom) {
			return fail(400, { error: 'Deadline must be after the availability start time.' });
		}

		await db
			.update(assessments)
			.set({
				availableFrom,
				dueAt,
				assignedStudentIds,
				status:
					availableFrom && assessment.status === 'DRAFT' ? 'SCHEDULED' : assessment.status,
				updatedAt: new Date()
			})
			.where(eq(assessments.id, assessment.id));

		return { successMessage: 'Schedule and student assignment updated.' };
	},

	publish: async ({ locals, params }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		const questions = await db
			.select()
			.from(assessmentQuestions)
			.where(eq(assessmentQuestions.assessmentId, assessment.id));

		if (questions.length === 0) {
			return fail(400, { error: 'Add at least one approved question before publishing.' });
		}

		const unapproved = questions.filter((q) => !q.teacherApproved);
		if (unapproved.length > 0) {
			return fail(400, {
				error: `Cannot publish: ${unapproved.length} AI-generated draft question(s) still require teacher verification and explicit approval.`
			});
		}

		await db
			.update(assessments)
			.set({ status: 'PUBLISHED', updatedAt: new Date() })
			.where(eq(assessments.id, assessment.id));

		return { successMessage: 'Assessment published to assigned learners.' };
	},

	close: async ({ locals, params }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		await db
			.update(assessments)
			.set({ status: 'CLOSED', updatedAt: new Date() })
			.where(eq(assessments.id, assessment.id));

		return { successMessage: 'Assessment closed.' };
	}
};
