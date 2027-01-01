import { error, fail } from '@sveltejs/kit';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import {
	getTeacherClassroomIds,
	requireAssessmentOwner,
	requireClassroomOwner,
	requireTeacher
} from '#lib/server/auth/guards';
import {
	academicLevels,
	answerOptions,
	assessmentAssignments,
	assessmentQuestions,
	assessments,
	chapterAssessmentConfigs,
	chapters,
	classrooms,
	concepts,
	curricula,
	documentImports,
	getDb,
	importReviewItems,
	questionClassificationReports,
	reasoningModelProposals,
	sourceDocuments,
	sourceLocators,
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
		const classroomId = String(fd.get('classroomId') ?? '').trim();
		const pdfPage = Number(fd.get('pdfPage') ?? 4);
		const printedPage = String(fd.get('printedPage') ?? '143').trim();
		const sectionRef = String(fd.get('sectionRef') ?? 'Exercise 5.1, Question 1').trim();
		const excerpt = String(fd.get('excerpt') ?? '').trim();

		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { error: 'Please select a PDF, DOCX, or TXT lecture/source document.' });
		}

		const db = getDb();
		if (classroomId) {
			await requireClassroomOwner(teacher.id, classroomId, db);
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
			const sourceCode = `SRC-TEACHER-${validated.data.sha256Checksum.slice(0, 10).toUpperCase()}`;
			const [srcDoc] = await db
				.insert(sourceDocuments)
				.values({
					sourceCode,
					revision: 1,
					documentImportId: createdImport.id,
					storageReference: `private://imports/${createdImport.id}/${validated.data.fileName}`,
					sha256Checksum: validated.data.sha256Checksum,
					originalFilename: validated.data.fileName,
					title: validated.data.fileName,
					extractionState: excerpt ? 'extracted' : 'uploaded',
					reviewState: 'in_review',
					institutionId: teacher.institutionId || null,
					classroomId: classroomId || null,
					uploadedBy: teacher.id
				})
				.onConflictDoNothing()
				.returning({ id: sourceDocuments.id });

			if (srcDoc) {
				await db.insert(sourceLocators).values({
					sourceDocumentId: srcDoc.id,
					sourceRevision: 1,
					pdfPageIndex: Number.isFinite(pdfPage) && pdfPage > 0 ? pdfPage : 1,
					printedPageLabel: printedPage || null,
					sectionLabel: sectionRef,
					itemType: 'exercise',
					extractedExcerpt: excerpt || null,
					provenanceOrigin: excerpt ? 'human_verified' : 'extracted'
				});
			}

			await db.insert(importReviewItems).values({
				importId: createdImport.id,
				itemType: 'question',
				proposedPayloadJson: {
					sectionRef,
					pdfPage,
					printedPage,
					excerpt:
						excerpt ||
						'Manual verification required: inspect rendered page before approving extracted notation.'
				},
				sourceReference: `PDF p.${pdfPage} / Printed p.${printedPage || '?'} — ${sectionRef}`,
				confidenceScore: excerpt ? '0.850' : '0.400',
				reviewStatus: 'pending'
			});
		}

		return {
			successMessage: `Lecture/source uploaded (${validated.data.sha256Checksum.slice(0, 12)}…) into document_imports + source_documents as Awaiting Review. Nothing was auto-published.`
		};
	},

	createTopicAndConcept: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const topicTitle = String(fd.get('topicTitle') ?? '').trim();
		const conceptName = String(fd.get('conceptName') ?? '').trim();
		const description = String(fd.get('description') ?? '').trim();

		if (topicTitle.length < 2 || conceptName.length < 2) {
			return fail(400, { error: 'Provide both a topic title and a concept name.' });
		}

		const db = getDb();
		const ownedIds = await getTeacherClassroomIds(teacher.id, db);
		if (ownedIds.length === 0) {
			return fail(403, { error: 'You must be assigned to a class to organize chapter concepts.' });
		}

		const codeSuffix = Date.now().toString(36).slice(-4).toUpperCase();
		const [topic] = await db
			.insert(topics)
			.values({
				chapterId: params.chapterId,
				code: `TOP-${codeSuffix}`,
				title: topicTitle,
				status: 'published'
			})
			.returning({ id: topics.id });

		if (topic) {
			const slug = conceptName
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/(^-|-$)/g, '');
			await db.insert(concepts).values({
				topicId: topic.id,
				code: `CON-${codeSuffix}`,
				name: conceptName,
				slug: `${slug}-${codeSuffix.toLowerCase()}`,
				description,
				status: 'published'
			});
		}

		return { successMessage: `Topic "${topicTitle}" and concept "${conceptName}" added.` };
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

		if (!conceptId || !classroomId || title.length < 3 || bodyMarkdown.length < 10) {
			return fail(400, {
				error: 'Select an assigned classroom, concept, title (min 3 chars), and body (min 10 chars).'
			});
		}

		const db = getDb();
		await requireClassroomOwner(teacher.id, classroomId, db);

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
			classroomId,
			status,
			authorId: teacher.id
		});

		return { successMessage: `Chapter lecture material saved as "${status}".` };
	},

	updateLearningMaterial: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const materialId = String(fd.get('materialId') ?? '').trim();
		const title = String(fd.get('title') ?? '').trim();
		const bodyMarkdown = String(fd.get('bodyMarkdown') ?? '').trim();
		const conditionsNote = String(fd.get('conditionsNote') ?? '').trim();
		const sourceRef = String(fd.get('sourceRef') ?? '').trim();

		if (!materialId || title.length < 3 || bodyMarkdown.length < 10) {
			return fail(400, {
				error: 'Provide a valid title (min 3 chars) and body (min 10 chars) when updating lecture material.'
			});
		}

		const db = getDb();
		const [mat] = await db
			.select()
			.from(teachingMaterials)
			.where(eq(teachingMaterials.id, materialId))
			.limit(1);

		if (!mat || mat.sourceScope !== 'teacher' || mat.authorId !== teacher.id) {
			return fail(403, { error: 'You may only edit your own teacher-authored lecture materials.' });
		}
		if (mat.classroomId) {
			await requireClassroomOwner(teacher.id, mat.classroomId, db);
		}

		await db
			.update(teachingMaterials)
			.set({
				title,
				bodyMarkdown,
				structuredPayloadJson: {
					...((mat.structuredPayloadJson as Record<string, unknown> | null) ?? {}),
					conditionsAndLimitations: conditionsNote,
					sourceReference: sourceRef
				},
				updatedAt: new Date()
			})
			.where(eq(teachingMaterials.id, mat.id));

		return { successMessage: `Updated lecture material "${title}".` };
	},

	toggleMaterialPublish: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const materialId = String(fd.get('materialId') ?? '');
		const nextStatus = String(fd.get('nextStatus') ?? 'published') as 'published' | 'unpublished';

		const db = getDb();
		const [mat] = await db
			.select()
			.from(teachingMaterials)
			.where(eq(teachingMaterials.id, materialId))
			.limit(1);

		if (!mat || mat.sourceScope !== 'teacher' || mat.authorId !== teacher.id) {
			return fail(403, { error: 'You may only publish or unpublish your own lecture materials.' });
		}
		if (mat.classroomId) {
			await requireClassroomOwner(teacher.id, mat.classroomId, db);
		}

		await db
			.update(teachingMaterials)
			.set({ status: nextStatus, updatedAt: new Date() })
			.where(eq(teachingMaterials.id, mat.id));

		return { successMessage: `Lecture material marked "${nextStatus}".` };
	},

	deleteLearningMaterial: async ({ locals, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const materialId = String(fd.get('materialId') ?? '');
		const db = getDb();

		const [mat] = await db
			.select()
			.from(teachingMaterials)
			.where(eq(teachingMaterials.id, materialId))
			.limit(1);

		if (!mat || mat.sourceScope !== 'teacher' || mat.authorId !== teacher.id) {
			return fail(403, { error: 'You may only delete your own teacher-authored lecture materials.' });
		}
		if (mat.classroomId) {
			await requireClassroomOwner(teacher.id, mat.classroomId, db);
		}

		await db.delete(teachingMaterials).where(eq(teachingMaterials.id, mat.id));
		return { successMessage: 'Lecture material deleted.' };
	},

	saveChapterStageConfig: async ({ locals, params, request }) => {
		const teacher = requireTeacher(locals);
		const fd = await request.formData();
		const classroomId = String(fd.get('classroomId') ?? '').trim();
		const foundationAssessmentId = String(fd.get('foundationAssessmentId') ?? '').trim();
		const mazeAssessmentId = String(fd.get('mazeAssessmentId') ?? '').trim();
		const passThresholdPct = String(fd.get('passThresholdPct') ?? '70').trim();
		const maxFoundationAttempts = Number(fd.get('maxFoundationAttempts') ?? 3);
		const retryCooldownMinutes = Number(fd.get('retryCooldownMinutes') ?? 0);
		const feedbackReleasePolicy = String(fd.get('feedbackReleasePolicy') ?? 'after_submission') as
			| 'after_submission'
			| 'after_grading'
			| 'after_due_date'
			| 'never_keys';
		const publicationStatus = String(fd.get('publicationStatus') ?? 'draft') as
			| 'draft'
			| 'published';

		if (!classroomId || !foundationAssessmentId || !mazeAssessmentId) {
			return fail(400, {
				error: 'Select an assigned classroom, Foundation assessment, and Maze assessment.'
			});
		}
		if (foundationAssessmentId === mazeAssessmentId) {
			return fail(400, {
				error: 'Foundation and Maze assessments must be distinct assessments.'
			});
		}

		const db = getDb();
		const room = await requireClassroomOwner(teacher.id, classroomId, db);
		const [foundation, maze] = await Promise.all([
			requireAssessmentOwner(teacher.id, foundationAssessmentId, db),
			requireAssessmentOwner(teacher.id, mazeAssessmentId, db)
		]);

		const existing = await db
			.select()
			.from(chapterAssessmentConfigs)
			.where(
				and(
					eq(chapterAssessmentConfigs.chapterId, params.chapterId),
					eq(chapterAssessmentConfigs.classroomId, room.id)
				)
			)
			.limit(1);

		const now = new Date();
		if (existing[0]) {
			await db
				.update(chapterAssessmentConfigs)
				.set({
					foundationAssessmentId: foundation.id,
					foundationAssessmentVersion: foundation.version,
					mazeAssessmentId: maze.id,
					mazeAssessmentVersion: maze.version,
					passThresholdPct: Number(passThresholdPct).toFixed(2),
					maxFoundationAttempts:
						Number.isFinite(maxFoundationAttempts) && maxFoundationAttempts > 0
							? maxFoundationAttempts
							: null,
					retryCooldownMinutes:
						Number.isFinite(retryCooldownMinutes) && retryCooldownMinutes >= 0
							? retryCooldownMinutes
							: 0,
					feedbackReleasePolicy,
					publicationStatus,
					version: existing[0].version + 1,
					publishedAt: publicationStatus === 'published' ? now : existing[0].publishedAt,
					publishedBy: publicationStatus === 'published' ? teacher.id : existing[0].publishedBy,
					updatedAt: now
				})
				.where(eq(chapterAssessmentConfigs.id, existing[0].id));
		} else {
			await db.insert(chapterAssessmentConfigs).values({
				chapterId: params.chapterId,
				curriculumId: room.curriculumId,
				classroomId: room.id,
				foundationAssessmentId: foundation.id,
				foundationAssessmentVersion: foundation.version,
				mazeAssessmentId: maze.id,
				mazeAssessmentVersion: maze.version,
				passThresholdPct: Number(passThresholdPct).toFixed(2),
				maxFoundationAttempts:
					Number.isFinite(maxFoundationAttempts) && maxFoundationAttempts > 0
						? maxFoundationAttempts
						: null,
				retryCooldownMinutes:
					Number.isFinite(retryCooldownMinutes) && retryCooldownMinutes >= 0
						? retryCooldownMinutes
						: 0,
				feedbackReleasePolicy,
				publicationStatus,
				publishedAt: publicationStatus === 'published' ? now : null,
				publishedBy: publicationStatus === 'published' ? teacher.id : null,
				createdBy: teacher.id
			});
		}

		return {
			successMessage: `Chapter Foundation → Maze stage configuration saved as "${publicationStatus}".`
		};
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
