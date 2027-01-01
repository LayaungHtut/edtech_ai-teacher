import { randomUUID } from 'node:crypto';
import { error, fail } from '@sveltejs/kit';
import { and, desc, eq, inArray } from 'drizzle-orm';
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
	subjects,
	teachingMaterials,
	topics
} from '#lib/server/db';
import {
	deriveProblemRefs,
	getWorkbenchState,
	reviewProposal
} from '#lib/server/workbench/engine';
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

	const [chapterConcepts, teacherClassrooms, imports, chapterAssessments] = await Promise.all([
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
			: Promise.resolve([])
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

	// Compute Student-contract readiness for each classroom assessment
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

	const workbench = getWorkbenchState(teacher.id);
	const currentModel = workbench.modelHistory[workbench.modelHistory.length - 1]!;
	const derivedProblemRefs = deriveProblemRefs(workbench.reports);

	return {
		chapter: chapterRow,
		concepts: chapterConcepts,
		teacherClassrooms,
		materials,
		imports: imports.map((i) => ({
			...i,
			createdAt: i.createdAt.toISOString()
		})),
		reviewItems: reviewItems.map((r) => ({
			...r,
			createdAt: r.createdAt.toISOString()
		})),
		assessmentReadiness,
		workbench: {
			currentModel,
			modelVersionCount: workbench.modelHistory.length,
			questions: workbench.questions,
			reports: workbench.reports,
			proposals: workbench.proposals,
			recheckQueue: workbench.recheckQueue,
			derivedProblemRefs
		}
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

		return {
			successMessage: `Chapter learning material saved as "${status}".`
		};
	},

	verifyReport: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const reportId = String(fd.get('reportId') ?? '');
		const decision = String(fd.get('decision') ?? 'verified') as
			| 'verified'
			| 'approved'
			| 'rejected'
			| 'revision_requested';
		const comment = String(fd.get('comment') ?? '').trim();

		const state = getWorkbenchState(teacher.id);
		const target = state.reports.find((r) => r.id === reportId);
		if (!target) {
			return fail(404, { error: 'Classification report not found.' });
		}

		target.humanReview = {
			state: decision,
			reviewerId: teacher.id,
			reviewerComment: comment,
			reviewedAt: new Date().toISOString()
		};

		return { successMessage: `Report marked as "${decision}".` };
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

		const state = getWorkbenchState(teacher.id);
		const idx = state.proposals.findIndex((p) => p.id === proposalId);
		if (idx === -1) {
			return fail(404, { error: 'Proposal not found.' });
		}

		const currentModel = state.modelHistory[state.modelHistory.length - 1]!;
		const result = reviewProposal({
			proposal: state.proposals[idx]!,
			currentModel,
			reports: state.reports,
			actorId: teacher.id,
			actorRole: teacher.role,
			decision,
			comment
		});

		if (!result.ok) {
			return fail(result.code === 'UNAUTHORIZED' ? 403 : 409, { error: result.message });
		}

		state.proposals[idx] = result.updatedProposal;
		state.reports = result.updatedReports;
		if (result.newModel) {
			state.modelHistory.push(result.newModel);
		}
		if (result.recheckItems.length > 0) {
			state.recheckQueue = [...result.recheckItems, ...state.recheckQueue];
		}

		return {
			successMessage: result.newModel
				? `Proposal approved. Published model v${result.newModel.version} (${result.recheckItems.length} item(s) queued for recheck).`
				: `Proposal status updated to "${result.updatedProposal.status}".`
		};
	},

	createProposal: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const targetNodeId = String(fd.get('targetNodeId') ?? '').trim();
		const title = String(fd.get('title') ?? '').trim();
		const rationale = String(fd.get('rationale') ?? '').trim();
		const targetScope = String(fd.get('targetScope') ?? 'classroom_draft') as
			| 'classroom_draft'
			| 'global_shared';
		const action = String(fd.get('action') ?? 'revise') as
			| 'add'
			| 'revise'
			| 'link'
			| 'merge'
			| 'retire';

		if (!targetNodeId || title.length < 4 || rationale.length < 8) {
			return fail(400, { error: 'Provide node ID, proposal title, and evidence-backed rationale.' });
		}

		const state = getWorkbenchState(teacher.id);
		const currentModel = state.modelHistory[state.modelHistory.length - 1]!;

		state.proposals = [
			{
				id: randomUUID(),
				baseModelVersion: currentModel.version,
				targetScope,
				action,
				targetNodeId,
				title,
				rationale,
				sourceLocator: state.questions[0]!.sourceLocator,
				diffSummary: `${action.toUpperCase()} on ${targetNodeId}: ${title}`,
				proposedNodePatch: { changeReason: rationale },
				status: targetScope === 'global_shared' ? 'submitted_to_admin' : 'pending_review',
				createdBy: teacher.id,
				createdAt: new Date().toISOString(),
				reviewedBy: null,
				reviewerComment: '',
				reviewedAt: null,
				publishedModelVersion: null
			},
			...state.proposals
		];

		return {
			successMessage:
				targetScope === 'global_shared'
					? 'Global model proposal submitted for Admin review.'
					: 'Classroom draft proposal created for review.'
		};
	}
};
