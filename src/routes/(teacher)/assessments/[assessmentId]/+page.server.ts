import { fail } from '@sveltejs/kit';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { assessmentQuestionSchema } from '#lib/schemas';
import {
	mapDifficultyToCanonical,
	parseBulkMcqs,
	SAMPLE_MCQ_CSV
} from '#lib/server/assessments/mcq-upload';
import { requireAssessmentOwner, requireTeacher } from '#lib/server/auth/guards';
import {
	answerOptions,
	assessmentAssignments,
	assessmentAttempts,
	assessmentQuestions,
	assessments,
	chapters,
	classroomMemberships,
	concepts,
	curricula,
	getDb,
	misconceptionTags,
	profiles,
	questionConceptMappings,
	subjects,
	topics,
	users
} from '#lib/server/db';

const DIFF_MAP = {
	EASY: 'foundational',
	MEDIUM: 'intermediate',
	HARD: 'advanced',
	CHALLENGE: 'mastery'
} as const;

export const load: PageServerLoad = async ({ locals, params }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();
	const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

	const [questionRows, attempts, conceptRows, tags, enrolledStudents, assignmentRows] =
		await Promise.all([
			db
				.select()
				.from(assessmentQuestions)
				.where(eq(assessmentQuestions.assessmentId, assessment.id))
				.orderBy(assessmentQuestions.sortOrder),
			db
				.select({
					attemptId: assessmentAttempts.id,
					studentId: users.id,
					studentName: profiles.displayName,
					studentEmail: users.email,
					scorePercent: assessmentAttempts.scorePct,
					submittedAt: assessmentAttempts.submittedAt
				})
				.from(assessmentAttempts)
				.innerJoin(users, eq(assessmentAttempts.studentId, users.id))
				.leftJoin(profiles, eq(profiles.userId, users.id))
				.where(eq(assessmentAttempts.assessmentId, assessment.id))
				.orderBy(desc(assessmentAttempts.submittedAt)),
			db
				.select({
					id: concepts.id,
					title: concepts.name,
					topicTitle: topics.title,
					chapterTitle: chapters.title,
					subjectName: subjects.name,
					curriculumName: curricula.name
				})
				.from(concepts)
				.innerJoin(topics, eq(concepts.topicId, topics.id))
				.innerJoin(chapters, eq(topics.chapterId, chapters.id))
				.innerJoin(subjects, eq(chapters.subjectId, subjects.id))
				.innerJoin(curricula, eq(subjects.curriculumId, curricula.id))
				.limit(150),
			db
				.select({
					id: misconceptionTags.id,
					code: misconceptionTags.code,
					label: misconceptionTags.name
				})
				.from(misconceptionTags),
			assessment.classroomId
				? db
						.select({
							studentId: users.id,
							fullName: profiles.displayName,
							email: users.email
						})
						.from(classroomMemberships)
						.innerJoin(users, eq(classroomMemberships.userId, users.id))
						.leftJoin(profiles, eq(profiles.userId, users.id))
						.where(
							and(
								eq(classroomMemberships.classroomId, assessment.classroomId),
								eq(classroomMemberships.role, 'student'),
								eq(classroomMemberships.status, 'active')
							)
						)
				: Promise.resolve([]),
			db
				.select()
				.from(assessmentAssignments)
				.where(eq(assessmentAssignments.assessmentId, assessment.id))
		]);

	const questionIds = questionRows.map((q) => q.id);
	const optionRows =
		questionIds.length > 0
			? await db
					.select()
					.from(answerOptions)
					.where(inArray(answerOptions.questionId, questionIds))
					.orderBy(answerOptions.sortOrder)
			: [];

	const questions = questionRows.map((q) => {
		const opts = optionRows.filter((o) => o.questionId === q.id);
		const correct = opts.find((o) => o.isCorrect);
		return {
			id: q.id,
			stem: q.promptMarkdown,
			explanation: q.solutionMarkdown ?? '',
			difficulty: q.difficulty.toUpperCase(),
			learningObjective: '',
			aiGenerated: q.status === 'draft',
			teacherApproved: q.status === 'published',
			correctOptionKey: correct?.label ?? 'A',
			options: opts.map((o) => ({
				key: o.label,
				text: o.optionMarkdown,
				diagnosticNote: o.feedbackMarkdown
			}))
		};
	});

	const firstAssignment = assignmentRows[0];

	return {
		assessment: {
			id: assessment.id,
			title: assessment.title,
			type: assessment.assessmentType.toUpperCase(),
			status: assessment.status.toUpperCase(),
			availableFrom: firstAssignment?.availableFrom?.toISOString() ?? null,
			dueAt: firstAssignment?.dueAt?.toISOString() ?? null,
			assignedStudentIds: assignmentRows
				.map((a) => a.studentId)
				.filter((id): id is string => Boolean(id))
		},
		questions,
		unapprovedAiCount: questions.filter((q) => !q.teacherApproved).length,
		attempts: attempts.map((a) => ({
			attemptId: a.attemptId,
			studentId: a.studentId,
			studentName: a.studentName ?? a.studentEmail,
			scorePercent: a.scorePercent != null ? Number(a.scorePercent) : null,
			submittedAt: a.submittedAt?.toISOString() ?? null
		})),
		concepts: conceptRows,
		misconceptionTags: tags,
		sampleCsv: SAMPLE_MCQ_CSV,
		enrolledStudents: enrolledStudents.map((s) => ({
			studentId: s.studentId,
			fullName: s.fullName ?? s.email
		}))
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

		const matchingCorrect = parsed.data.options.filter(
			(o) => o.key.toUpperCase() === parsed.data.correctOptionKey.toUpperCase()
		);
		if (matchingCorrect.length !== 1) {
			return fail(400, {
				error: `Correct option "${parsed.data.correctOptionKey}" must match one of the filled-in options.`
			});
		}

		const [created] = await db
			.insert(assessmentQuestions)
			.values({
				assessmentId: assessment.id,
				sourceScope: 'teacher',
				questionType: 'mcq_single',
				promptMarkdown: parsed.data.stem,
				solutionMarkdown: parsed.data.explanation,
				difficulty: DIFF_MAP[parsed.data.difficulty],
				status: 'published',
				authorId: teacher.id
			})
			.returning({ id: assessmentQuestions.id });

		if (created) {
			await db.insert(questionConceptMappings).values({
				questionId: created.id,
				conceptId: parsed.data.conceptId,
				isPrimary: true
			});

			await db.insert(answerOptions).values(
				parsed.data.options.map((opt, idx) => ({
					questionId: created.id,
					label: opt.key,
					optionMarkdown: opt.text,
					isCorrect: opt.key === parsed.data.correctOptionKey,
					misconceptionTagId: opt.possibleMisconceptionTagId ?? null,
					feedbackMarkdown: opt.diagnosticNote ?? null,
					sortOrder: idx
				}))
			);
		}

		return { successMessage: 'Question added to assessment.' };
	},

	uploadMcqs: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		const fd = await request.formData();
		const file = fd.get('mcqFile');
		const pastedText = String(fd.get('mcqText') ?? '').trim();
		const conceptId = String(fd.get('conceptId') ?? '').trim();

		let rawText = pastedText;
		let format: 'auto' | 'csv' | 'json' = 'auto';

		if (file instanceof File && file.size > 0) {
			if (file.size > 2 * 1024 * 1024) {
				return fail(400, { error: 'MCQ upload file must be under 2 MB.' });
			}
			rawText = await file.text();
			if (file.name.toLowerCase().endsWith('.json')) format = 'json';
			else if (file.name.toLowerCase().endsWith('.csv')) format = 'csv';
		}

		const { questions, errors } = parseBulkMcqs(rawText, format);
		if (errors.length > 0) {
			return fail(400, { error: errors.slice(0, 3).join(' ') });
		}
		if (questions.length === 0) {
			return fail(400, { error: 'No valid MCQs found in upload.' });
		}

		const existing = await db
			.select({ id: assessmentQuestions.id })
			.from(assessmentQuestions)
			.where(eq(assessmentQuestions.assessmentId, assessment.id));

		if (existing.length + questions.length > 300) {
			return fail(400, {
				error: 'Total questions in an assessment cannot exceed 300 (Student App limit).'
			});
		}

		for (let i = 0; i < questions.length; i++) {
			const q = questions[i]!;
			const [created] = await db
				.insert(assessmentQuestions)
				.values({
					assessmentId: assessment.id,
					sourceScope: 'teacher',
					questionType: 'mcq_single',
					promptMarkdown: q.stem,
					solutionMarkdown: q.explanation || null,
					difficulty: mapDifficultyToCanonical(q.difficulty),
					points: q.points.toFixed(2),
					sortOrder: existing.length + i,
					status: 'published',
					authorId: teacher.id
				})
				.returning({ id: assessmentQuestions.id });

			if (created) {
				if (conceptId) {
					await db
						.insert(questionConceptMappings)
						.values({ questionId: created.id, conceptId, isPrimary: true })
						.onConflictDoNothing();
				}

				await db.insert(answerOptions).values(
					q.options.map((opt, idx) => ({
						questionId: created.id,
						label: opt.key,
						optionMarkdown: opt.text,
						isCorrect: opt.key === q.correctOptionKey,
						feedbackMarkdown: opt.diagnosticNote ?? null,
						sortOrder: idx
					}))
				);
			}
		}

		return {
			successMessage: `Uploaded ${questions.length} student-ready MCQ(s) successfully.`
		};
	},

	updateQuestion: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		const fd = await request.formData();
		const questionId = String(fd.get('questionId') ?? '');
		const stem = String(fd.get('stem') ?? '').trim();
		const explanation = String(fd.get('explanation') ?? '').trim();
		const correctOptionKey = String(fd.get('correctOptionKey') ?? '').trim().toUpperCase();

		if (stem.length < 5 || explanation.length < 5) {
			return fail(400, { error: 'Question stem and explanation must be at least 5 characters.' });
		}

		await db
			.update(assessmentQuestions)
			.set({
				promptMarkdown: stem,
				solutionMarkdown: explanation,
				updatedAt: new Date()
			})
			.where(
				and(
					eq(assessmentQuestions.id, questionId),
					eq(assessmentQuestions.assessmentId, assessment.id)
				)
			);

		if (correctOptionKey) {
			const opts = await db
				.select()
				.from(answerOptions)
				.where(eq(answerOptions.questionId, questionId));
			if (opts.some((o) => o.label.toUpperCase() === correctOptionKey)) {
				for (const o of opts) {
					await db
						.update(answerOptions)
						.set({ isCorrect: o.label.toUpperCase() === correctOptionKey })
						.where(eq(answerOptions.id, o.id));
				}
			}
		}

		return { successMessage: 'Question edits and answer key saved.' };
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
			.set({ status: 'published', updatedAt: new Date() })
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
			.delete(assessmentAssignments)
			.where(eq(assessmentAssignments.assessmentId, assessment.id));

		if (assignedStudentIds.length > 0) {
			await db.insert(assessmentAssignments).values(
				assignedStudentIds.map((studentId) => ({
					assessmentId: assessment.id,
					classroomId: assessment.classroomId,
					studentId,
					assignedBy: teacher.id,
					availableFrom,
					dueAt,
					status: 'open' as const
				}))
			);
		} else {
			await db.insert(assessmentAssignments).values({
				assessmentId: assessment.id,
				classroomId: assessment.classroomId,
				assignedBy: teacher.id,
				availableFrom,
				dueAt,
				status: 'open'
			});
		}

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
			return fail(400, { error: 'Add or upload at least one approved MCQ before publishing.' });
		}

		if (questions.length > 300) {
			return fail(400, { error: 'Assessments cannot exceed 300 questions (Student App limit).' });
		}

		const unapproved = questions.filter((q) => q.status !== 'published');
		if (unapproved.length > 0) {
			return fail(400, {
				error: `Cannot publish: ${unapproved.length} draft question(s) still require teacher verification and explicit approval.`
			});
		}

		// Verify every question matches edtech_ai_student's exact answer-key scoring contract
		const optionRows = await db
			.select()
			.from(answerOptions)
			.where(
				inArray(
					answerOptions.questionId,
					questions.map((q) => q.id)
				)
			);

		for (let i = 0; i < questions.length; i++) {
			const q = questions[i]!;
			const qOpts = optionRows.filter((o) => o.questionId === q.id);
			const correctCount = qOpts.filter((o) => o.isCorrect).length;
			if (qOpts.length < 2 || correctCount !== 1) {
				return fail(400, {
					error: `Question #${i + 1} must have at least 2 options and exactly 1 correct answer before students can take it.`
				});
			}
		}

		await db
			.update(assessments)
			.set({ status: 'published', updatedAt: new Date() })
			.where(eq(assessments.id, assessment.id));

		// Ensure at least one OPEN assignment exists so enrolled students in edtech_ai_student immediately see it
		const existingAssignments = await db
			.select()
			.from(assessmentAssignments)
			.where(eq(assessmentAssignments.assessmentId, assessment.id));

		if (existingAssignments.length === 0) {
			await db.insert(assessmentAssignments).values({
				assessmentId: assessment.id,
				classroomId: assessment.classroomId,
				assignedBy: teacher.id,
				status: 'open'
			});
		} else {
			await db
				.update(assessmentAssignments)
				.set({ status: 'open' })
				.where(eq(assessmentAssignments.assessmentId, assessment.id));
		}

		return {
			successMessage:
				'Assessment published and opened for assigned students in the Student Application.'
		};
	},

	close: async ({ locals, params }) => {
		const teacher = requireTeacher(locals);
		const db = getDb();
		const assessment = await requireAssessmentOwner(teacher.id, params.assessmentId, db);

		await Promise.all([
			db
				.update(assessments)
				.set({ status: 'unpublished', updatedAt: new Date() })
				.where(eq(assessments.id, assessment.id)),
			db
				.update(assessmentAssignments)
				.set({ status: 'closed' })
				.where(eq(assessmentAssignments.assessmentId, assessment.id))
		]);

		return { successMessage: 'Assessment and student assignments closed.' };
	}
};
