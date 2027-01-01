import { error, fail } from '@sveltejs/kit';
import { desc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { getTeacherClassroomIds, requireTeacher } from '#lib/server/auth/guards';
import {
	academicLevels,
	answerOptions,
	assessmentAssignments,
	assessmentQuestions,
	assessments,
	chapters,
	classrooms,
	concepts,
	curricula,
	documentImports,
	getDb,
	importReviewItems,
	questionClassificationReports,
	reasoningModelProposals,
	subjects,
	teachingMaterials,
	topics
} from '#lib/server/db';
import {
	loadDurableChapterWorkbench,
	reviewDurableProposal
} from '#lib/server/workbench/db-service';
import { validateSourceUpload } from '#lib/server/workbench/source-upload';

const STAGE_TO_MODE = {
	basic_concepts: 'visuals',
	derivation: 'derivation',
	first_principle: 'step_by_step',
	worked_examples: 'example_problems',
	real_life_examples: 'real_life_examples'
} as const;

export const load: PageServerLoad = async ({ locals, params }) => {
	const teacher = requireTeacher(locals);
	const db = getDb();

	const [chapterRow] = await db
		.select({
			id: chapters.id,
			code: chapters.code,
			title: chapters.title,
			description: chapters.description,
			status: chapters.status,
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
		.where(eq(chapters.id, params.chapterId))
		.limit(1);

	if (!chapterRow) {
		throw error(404, 'Chapter not found.');
	}

	const ownedClassroomIds = await getTeacherClassroomIds(teacher.id, db);
	const topicRows = await db
		.select({ id: topics.id, title: topics.title })
		.from(topics)
		.where(eq(topics.chapterId, chapterRow.id));
	const topicIds = topicRows.map((t) => t.id);

	const [chapterConcepts, teacherClassrooms, imports, chapterAssessments, workbench] =
		await Promise.all([
			topicIds.length > 0
				? db.select().from(concepts).where(inArray(concepts.topicId, topicIds))
				: Promise.resolve([]),
			ownedClassroomIds.length > 0
				? db
						.select({ id: classrooms.id, name: classrooms.name })
						.from(classrooms)
						.where(inArray(classrooms.id, ownedClassroomIds))
				: Promise.resolve([]),
			db
				.select()
				.from(documentImports)
				.where(eq(documentImports.uploadedBy, teacher.id))
				.orderBy(desc(documentImports.createdAt))
				.limit(15),
			ownedClassroomIds.length > 0
				? db
						.select()
						.from(assessments)
						.where(inArray(assessments.classroomId, ownedClassroomIds))
						.orderBy(desc(assessments.updatedAt))
						.limit(20)
				: Promise.resolve([]),
			loadDurableChapterWorkbench({
				chapterId: chapterRow.id,
				curriculumId: chapterRow.curriculumId,
				subjectId: chapterRow.subjectId,
				ownedClassroomIds,
				db
			})
		]);

	const conceptIds = chapterConcepts.map((c) => c.id);
	const importIds = imports.map((i) => i.id);
	const assessmentIds = chapterAssessments.map((a) => a.id);

	const [materials, reviewItems, assessmentQs, assignments] = await Promise.all([
		conceptIds.length > 0
			? db
					.select()
					.from(teachingMaterials)
					.where(inArray(teachingMaterials.conceptId, conceptIds))
					.orderBy(desc(teachingMaterials.updatedAt))
			: Promise.resolve([]),
		importIds.length > 0
			? db
					.select()
					.from(importReviewItems)
					.where(inArray(importReviewItems.importId, importIds))
					.orderBy(desc(importReviewItems.createdAt))
			: Promise.resolve([]),
		assessmentIds.length > 0
			? db
					.select()
					.from(assessmentQuestions)
					.where(inArray(assessmentQuestions.assessmentId, assessmentIds))
			: Promise.resolve([]),
		assessmentIds.length > 0
			? db
					.select()
					.from(assessmentAssignments)
					.where(inArray(assessmentAssignments.assessmentId, assessmentIds))
			: Promise.resolve([])
	]);

	const qIds = assessmentQs.map((q) => q.id);
	const optionRows =
		qIds.length > 0
			? await db.select().from(answerOptions).where(inArray(answerOptions.questionId, qIds))
			: [];

	const assessmentReadiness = chapterAssessments.map((a) => {
		const qs = assessmentQs.filter((q) => q.assessmentId === a.id);
		const issues: string[] = [];
		if (qs.length === 0) issues.push('No questions authored yet.');
		if (qs.length > 300) issues.push('Exceeds 300-question Student App limit.');
		const draftQs = qs.filter((q) => q.status !== 'published').length;
		if (draftQs > 0) issues.push(`${draftQs} question(s) still in draft/review.`);
		for (const q of qs) {
			const opts = optionRows.filter((o) => o.questionId === q.id);
			if (opts.length < 2 || opts.filter((o) => o.isCorrect).length !== 1) {
				issues.push('One or more questions lack >=2 options or exact single correct answer.');
				break;
			}
		}
		const openAssignments = assignments.filter(
			(asg) => asg.assessmentId === a.id && asg.status === 'open'
		).length;
		if (a.status === 'published' && openAssignments === 0) {
			issues.push('Published without an open classroom assignment.');
		}
		return {
			id: a.id,
			title: a.title,
			type: a.assessmentType,
			status: a.status,
			passThresholdPct: Number(a.passThresholdPct),
			timeLimitMinutes: a.timeLimitMinutes,
			maxAttempts: a.maxAttempts,
			questionCount: qs.length,
			openAssignments,
			readinessIssues: issues
		};
	});

	return {
		chapter: chapterRow,
		concepts: chapterConcepts,
		teacherClassrooms,
		materials,
		imports: imports.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() })),
		reviewItems: reviewItems.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
		assessmentReadiness,
		workbench
	};
};

export const actions: Actions = {
	uploadSource: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const file = fd.get('sourceFile');
		const pdfPage = Number(fd.get('pdfPage') ?? 4);
		const printedPage = Number(fd.get('printedPage') ?? 143);
		const sectionRef = String(fd.get('sectionRef') ?? 'Exercise 5.1, Question 1').trim();
		const excerpt = String(fd.get('excerpt') ?? '').trim();

		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { error: 'Please select a PDF or TXT source document.' });
		}

		const bytes = new Uint8Array(await file.arrayBuffer());
		const validated = validateSourceUpload({
			fileName: file.name,
			mimeType: file.type,
			bytes
		});

		if (!validated.valid) {
			return fail(400, { error: validated.error });
		}

		const db = getDb();
		const [createdImport] = await db
			.insert(documentImports)
			.values({
				uploadedBy: teacher.id,
				institutionId: teacher.institutionId || null,
				fileName: validated.data.fileName,
				mimeType: validated.data.mimeType,
				fileExtension: validated.data.fileExtension,
				sizeBytes: validated.data.sizeBytes,
				sha256Checksum: validated.data.sha256Checksum,
				extractedText: excerpt || null,
				status: 'awaiting_review'
			})
			.returning({ id: documentImports.id });

		if (createdImport) {
			await db.insert(importReviewItems).values({
				importId: createdImport.id,
				itemType: 'question',
				proposedPayloadJson: {
					sectionRef,
					pdfPage,
					printedPage,
					excerpt:
						excerpt ||
						'Manual verification required: inspect rendered PDF page before approving extracted notation.'
				},
				sourceReference: `PDF p.${pdfPage} / Printed p.${printedPage} — ${sectionRef}`,
				confidenceScore: excerpt ? '0.850' : '0.400',
				reviewStatus: 'pending'
			});
		}

		return {
			successMessage: `Source uploaded (${validated.data.sha256Checksum.slice(0, 12)}…) and queued in Awaiting Review. Nothing was auto-published.`
		};
	},

	saveLearningMaterial: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const conceptId = String(fd.get('conceptId') ?? '');
		const stage = String(fd.get('stage') ?? 'basic_concepts') as keyof typeof STAGE_TO_MODE;
		const title = String(fd.get('title') ?? '').trim();
		const bodyMarkdown = String(fd.get('bodyMarkdown') ?? '').trim();
		const conditionsNote = String(fd.get('conditionsNote') ?? '').trim();
		const sourceRef = String(fd.get('sourceRef') ?? '').trim();
		const classroomId = String(fd.get('classroomId') ?? '').trim();
		const status = String(fd.get('status') ?? 'draft') as 'draft' | 'in_review' | 'published';

		if (!conceptId || title.length < 3 || bodyMarkdown.length < 10) {
			return fail(400, {
				error: 'Select a concept and provide a title (min 3 chars) and body (min 10 chars).'
			});
		}

		const db = getDb();
		await db.insert(teachingMaterials).values({
			conceptId,
			teachingMode: STAGE_TO_MODE[stage] ?? 'visuals',
			title,
			bodyMarkdown,
			structuredPayloadJson: {
				conditionsAndLimitations: conditionsNote,
				sourceReference: sourceRef
			},
			sourceScope: 'teacher',
			classroomId: classroomId || null,
			status,
			authorId: teacher.id
		});

		return { successMessage: `Chapter learning material saved as "${status}".` };
	},

	verifyReport: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const reportId = String(fd.get('reportId') ?? '');
		const reviewState = String(fd.get('decision') ?? 'approved') as
			| 'draft'
			| 'proposed'
			| 'approved'
			| 'rejected'
			| 'superseded';
		const comment = String(fd.get('comment') ?? '').trim();

		const db = getDb();
		await db
			.update(questionClassificationReports)
			.set({
				reviewState,
				reviewedBy: teacher.id,
				reviewedAt: new Date(),
				reviewerComment: comment || null
			})
			.where(eq(questionClassificationReports.id, reportId));

		return { successMessage: `Classification report review state saved as "${reviewState}".` };
	},

	createProposal: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const modelId = String(fd.get('modelId') ?? '').trim();
		const baseModelVersionId = String(fd.get('baseModelVersionId') ?? '').trim();
		const targetStableNodeId = String(fd.get('targetNodeId') ?? '').trim();
		const title = String(fd.get('title') ?? '').trim();
		const rationale = String(fd.get('rationale') ?? '').trim();
		const scope = String(fd.get('scope') ?? 'global') as 'global' | 'classroom';
		const classroomId = String(fd.get('classroomId') ?? '').trim() || null;
		const changeType = String(fd.get('changeType') ?? 'revise_node') as
			| 'add_node'
			| 'revise_node'
			| 'link_nodes'
			| 'merge_nodes'
			| 'retire_node'
			| 'add_terminal_path';

		if (!modelId || !baseModelVersionId || !targetStableNodeId || rationale.length < 8) {
			return fail(400, {
				error: 'Select a target node and provide an evidence-backed mathematical rationale.'
			});
		}

		const db = getDb();
		await db.insert(reasoningModelProposals).values({
			modelId,
			baseModelVersionId,
			scope,
			classroomId: scope === 'classroom' ? classroomId : null,
			changeType,
			proposedChangesJson: {
				targetStableNodeId,
				title: title || undefined
			},
			mathematicalRationale: rationale,
			status: 'pending',
			proposedBy: teacher.id
		});

		return {
			successMessage:
				scope === 'global'
					? 'Global model proposal submitted as Pending for Admin approval.'
					: 'Classroom-scoped proposal saved as Pending for review.'
		};
	},

	reviewProposalAction: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const proposalId = String(fd.get('proposalId') ?? '');
		const decision = String(fd.get('decision') ?? '') as
			| 'approve'
			| 'reject'
			| 'request_revision';
		const comment = String(fd.get('comment') ?? '').trim();

		const result = await reviewDurableProposal({
			proposalId,
			decision,
			comment,
			actorId: teacher.id,
			actorRole: teacher.role
		});

		if (!result.ok) {
			return fail(result.code === 'UNAUTHORIZED' ? 403 : 409, { error: result.message });
		}

		return {
			successMessage: result.newVersionNumber
				? `Proposal approved. Published model v${result.newVersionNumber} (${result.recheckCount} item(s) added to recheck queue).`
				: `Proposal status updated to "${result.status}".`
		};
	}
};
