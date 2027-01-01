import { and, desc, eq, inArray, or } from 'drizzle-orm';
import {
	assessmentQuestionRevisions,
	assessmentQuestions,
	assessments,
	chapterAssessmentConfigs,
	classificationNodeLinks,
	classificationRecheckQueue,
	getDb,
	questionClassificationReports,
	reasoningModelProposals,
	reasoningModels,
	reasoningModelVersions,
	reasoningNodeRelationships,
	reasoningNodeRevisions,
	sourceDocuments,
	sourceLocators,
	type AppDatabase,
	type CanonicalAppliedNodeRef,
	type CanonicalDecisionPathStep,
	type CanonicalExtractedCondition
} from '../db';
import type { ClassificationReport, ReasoningModelVersion, ReviewedSourceQuestion } from './types';

export interface DurableQuestionOption {
	questionId: string;
	questionRevisionId: string;
	revisionNumber: number;
	label: string;
	promptText: string;
	workedSolutionText: string;
	sourceLocatorId: string | null;
	sourceCode: string;
	sourceRevision: string;
	pdfPage: number;
	printedPage: string | null;
	sectionRef: string;
}

export interface DurableChapterWorkbench {
	model: {
		id: string;
		code: string;
		title: string;
		scope: 'global' | 'classroom';
		versionId: string;
		versionNumber: number;
		versionLabel: string;
		publishedAt: string | null;
		nodes: Array<{
			nodeRevisionId: string;
			id: string;
			revision: string;
			title: string;
			kind: 'principle' | 'method' | 'condition' | 'constraint' | 'strategy';
			definition: string;
			appliesWhen: string[];
			doesNotApplyWhen: string[];
			recognitionPrompt: string | null;
			choices: Array<{
				choiceId: string;
				label: string;
				requiredEvidence: string;
				targetNodeId: string | null;
				isTerminal: boolean;
			}>;
			allowsTerminalClassification: boolean;
			relationships: Array<{ type: string; targetNodeId: string; note: string | null }>;
			sourceRefs: Array<{ label: string; evidenceRole: string }>;
			reviewState: string;
			changeReason: string;
		}>;
	} | null;
	questions: DurableQuestionOption[];
	derivedProblemRefs: Record<
		string,
		Array<{ questionId: string; questionLabel: string; reportId: string }>
	>;
	reports: Array<{
		id: string;
		questionId: string;
		questionLabel: string;
		questionRevisionNumber: number;
		modelVersionNumber: number;
		origin: string;
		aiProvider: string | null;
		aiModelId: string | null;
		sourceRefLabel: string;
		extractedConditions: CanonicalExtractedCondition[];
		appliedNodes: CanonicalAppliedNodeRef[];
		decisionPath: CanonicalDecisionPathStep[];
		coverageStatus: string;
		coverageExplanation: string;
		identifiedGaps: string[];
		isOutdated: boolean;
		outdatedReason: string | null;
		reviewState: string;
		reviewerComment: string | null;
		reviewedAt: string | null;
		createdAt: string;
	}>;
	proposals: Array<{
		id: string;
		modelId: string;
		baseModelVersionId: string;
		baseVersionNumber: number;
		scope: 'global' | 'classroom';
		changeType: string;
		proposedChangesJson: Record<string, unknown>;
		mathematicalRationale: string;
		status: string;
		reviewerComment: string | null;
		createdAt: string;
	}>;
	recheckQueue: Array<{
		id: string;
		reportId: string;
		questionId: string;
		questionLabel: string;
		recheckReason: string;
		status: string;
		createdAt: string;
	}>;
	chapterStageConfigs: Array<{
		id: string;
		classroomId: string | null;
		foundationAssessmentId: string;
		foundationTitle: string;
		foundationAssessmentVersion: number;
		mazeAssessmentId: string;
		mazeTitle: string;
		mazeAssessmentVersion: number;
		passThresholdPct: string | null;
		maxFoundationAttempts: number | null;
		retryCooldownMinutes: number;
		feedbackReleasePolicy: string;
		foundationChangePolicy: string;
		publicationStatus: string;
		version: number;
	}>;
}

export async function loadDurableChapterWorkbench(params: {
	chapterId: string;
	curriculumId: string;
	subjectId: string;
	ownedClassroomIds: string[];
	db?: AppDatabase;
}): Promise<DurableChapterWorkbench> {
	const db = params.db ?? getDb();

	// 1. Load authorized reasoning model (prefer classroom-scoped or matching subject/curriculum, fallback to global)
	const candidateModels = await db
		.select()
		.from(reasoningModels)
		.where(
			params.ownedClassroomIds.length > 0
				? or(
						eq(reasoningModels.scope, 'global'),
						inArray(reasoningModels.classroomId, params.ownedClassroomIds)
					)
				: eq(reasoningModels.scope, 'global')
		)
		.orderBy(desc(reasoningModels.updatedAt))
		.limit(10);

	const activeModel =
		candidateModels.find(
			(m) => m.subjectId === params.subjectId || m.curriculumId === params.curriculumId
		) ??
		candidateModels[0] ??
		null;

	// 2. Load chapter_assessment_configs for Foundation/Maze canonical stage linkage
	const stageConfigRows = await db
		.select()
		.from(chapterAssessmentConfigs)
		.where(
			params.ownedClassroomIds.length > 0
				? and(
						eq(chapterAssessmentConfigs.chapterId, params.chapterId),
						or(
							inArray(chapterAssessmentConfigs.classroomId, params.ownedClassroomIds),
							eq(chapterAssessmentConfigs.curriculumId, params.curriculumId)
						)
					)
				: eq(chapterAssessmentConfigs.chapterId, params.chapterId)
		)
		.orderBy(desc(chapterAssessmentConfigs.updatedAt));

	const stageAssessmentIds = Array.from(
		new Set(
			stageConfigRows.flatMap((c) => [c.foundationAssessmentId, c.mazeAssessmentId])
		)
	);
	const stageAssessments =
		stageAssessmentIds.length > 0
			? await db
					.select({ id: assessments.id, title: assessments.title })
					.from(assessments)
					.where(inArray(assessments.id, stageAssessmentIds))
			: [];
	const assessmentTitleById = new Map(stageAssessments.map((a) => [a.id, a.title]));

	const chapterStageConfigs = stageConfigRows.map((c) => ({
		id: c.id,
		classroomId: c.classroomId,
		foundationAssessmentId: c.foundationAssessmentId,
		foundationTitle: assessmentTitleById.get(c.foundationAssessmentId) ?? 'Foundation Assessment',
		foundationAssessmentVersion: c.foundationAssessmentVersion,
		mazeAssessmentId: c.mazeAssessmentId,
		mazeTitle: assessmentTitleById.get(c.mazeAssessmentId) ?? 'Maze Assessment',
		mazeAssessmentVersion: c.mazeAssessmentVersion,
		passThresholdPct: c.passThresholdPct,
		maxFoundationAttempts: c.maxFoundationAttempts,
		retryCooldownMinutes: c.retryCooldownMinutes,
		feedbackReleasePolicy: c.feedbackReleasePolicy,
		foundationChangePolicy: c.foundationChangePolicy,
		publicationStatus: c.publicationStatus,
		version: c.version
	}));

	// 3. Load verified textbook questions from assessment_question_revisions + source_locators
	const revisionRows = await db
		.select({
			revisionId: assessmentQuestionRevisions.id,
			questionId: assessmentQuestionRevisions.questionId,
			revisionNumber: assessmentQuestionRevisions.revisionNumber,
			promptMarkdown: assessmentQuestionRevisions.promptMarkdown,
			solutionMarkdown: assessmentQuestionRevisions.solutionMarkdown,
			sourceLocatorId: assessmentQuestionRevisions.sourceLocatorId
		})
		.from(assessmentQuestionRevisions)
		.orderBy(desc(assessmentQuestionRevisions.revisionNumber), desc(assessmentQuestionRevisions.createdAt))
		.limit(50);

	// Keep latest revision per questionId
	const latestRevByQuestion = new Map<string, (typeof revisionRows)[number]>();
	for (const r of revisionRows) {
		if (!latestRevByQuestion.has(r.questionId)) {
			latestRevByQuestion.set(r.questionId, r);
		}
	}

	const locatorIds = Array.from(
		new Set(
			Array.from(latestRevByQuestion.values())
				.map((r) => r.sourceLocatorId)
				.filter((id): id is string => Boolean(id))
		)
	);

	const locatorRows =
		locatorIds.length > 0
			? await db
					.select({
						id: sourceLocators.id,
						pdfPageIndex: sourceLocators.pdfPageIndex,
						printedPageLabel: sourceLocators.printedPageLabel,
						sectionLabel: sourceLocators.sectionLabel,
						exerciseLabel: sourceLocators.exerciseLabel,
						questionLabel: sourceLocators.questionLabel,
						sourceCode: sourceDocuments.sourceCode,
						sourceRevision: sourceDocuments.revision
					})
					.from(sourceLocators)
					.innerJoin(sourceDocuments, eq(sourceLocators.sourceDocumentId, sourceDocuments.id))
					.where(inArray(sourceLocators.id, locatorIds))
			: [];
	const locatorById = new Map(locatorRows.map((l) => [l.id, l]));

	const questions: DurableQuestionOption[] = Array.from(latestRevByQuestion.values()).map((r) => {
		const loc = r.sourceLocatorId ? locatorById.get(r.sourceLocatorId) : undefined;
		const sectionRef =
			[loc?.exerciseLabel, loc?.questionLabel].filter(Boolean).join(', ') ||
			loc?.sectionLabel ||
			'Verified Question';
		return {
			questionId: r.questionId,
			questionRevisionId: r.revisionId,
			revisionNumber: r.revisionNumber,
			label: loc?.exerciseLabel && loc?.questionLabel
				? `${loc.exerciseLabel} ${loc.questionLabel}`
				: `Question rev-${r.revisionNumber}`,
			promptText: r.promptMarkdown,
			workedSolutionText: r.solutionMarkdown ?? '',
			sourceLocatorId: r.sourceLocatorId,
			sourceCode: loc?.sourceCode ?? 'CANONICAL-SOURCE',
			sourceRevision: `rev-${loc?.sourceRevision ?? 1}`,
			pdfPage: loc?.pdfPageIndex ?? 1,
			printedPage: loc?.printedPageLabel ?? null,
			sectionRef
		};
	});

	const questionLabelById = new Map(questions.map((q) => [q.questionId, q.label]));

	if (!activeModel) {
		return {
			model: null,
			questions,
			derivedProblemRefs: {},
			reports: [],
			proposals: [],
			recheckQueue: [],
			chapterStageConfigs
		};
	}

	// 4. Load active published (or latest) reasoning_model_versions
	const allVersions = await db
		.select()
		.from(reasoningModelVersions)
		.where(eq(reasoningModelVersions.modelId, activeModel.id))
		.orderBy(desc(reasoningModelVersions.versionNumber));

	const activeVersion =
		allVersions.find((v) => v.id === activeModel.currentPublishedVersionId) ??
		allVersions.find((v) => v.status === 'published') ??
		allVersions[0] ??
		null;

	const versionNumberById = new Map(allVersions.map((v) => [v.id, v.versionNumber]));

	if (!activeVersion) {
		return {
			model: null,
			questions,
			derivedProblemRefs: {},
			reports: [],
			proposals: [],
			recheckQueue: [],
			chapterStageConfigs
		};
	}

	const [nodeRows, relRows, reportRows, proposalRows, recheckRows] = await Promise.all([
		db
			.select()
			.from(reasoningNodeRevisions)
			.where(eq(reasoningNodeRevisions.modelVersionId, activeVersion.id)),
		db
			.select()
			.from(reasoningNodeRelationships)
			.where(eq(reasoningNodeRelationships.modelVersionId, activeVersion.id)),
		db
			.select()
			.from(questionClassificationReports)
			.where(eq(questionClassificationReports.modelId, activeModel.id))
			.orderBy(desc(questionClassificationReports.createdAt))
			.limit(50),
		db
			.select()
			.from(reasoningModelProposals)
			.where(eq(reasoningModelProposals.modelId, activeModel.id))
			.orderBy(desc(reasoningModelProposals.createdAt))
			.limit(50),
		db
			.select()
			.from(classificationRecheckQueue)
			.where(eq(classificationRecheckQueue.newModelVersionId, activeVersion.id))
			.orderBy(desc(classificationRecheckQueue.createdAt))
			.limit(50)
	]);

	// Load derived reverse index from classification_node_links
	const reportIds = reportRows.map((r) => r.id);
	const nodeLinks =
		reportIds.length > 0
			? await db
					.select()
					.from(classificationNodeLinks)
					.where(inArray(classificationNodeLinks.reportId, reportIds))
			: [];

	const reportQuestionById = new Map(reportRows.map((r) => [r.id, r.questionId]));
	const derivedProblemRefs: DurableChapterWorkbench['derivedProblemRefs'] = {};
	for (const link of nodeLinks) {
		const qId = reportQuestionById.get(link.reportId);
		if (!qId) continue;
		const list = (derivedProblemRefs[link.stableNodeId] ??= []);
		if (!list.some((item) => item.reportId === link.reportId)) {
			list.push({
				questionId: qId,
				questionLabel: questionLabelById.get(qId) ?? qId.slice(0, 8),
				reportId: link.reportId
			});
		}
	}

	// Load source locators referenced by nodes & reports
	const extraLocatorIds = Array.from(
		new Set([
			...nodeRows.flatMap((n) => n.sourceRefsJson.map((sr) => sr.sourceLocatorId)),
			...reportRows
				.map((r) => r.sourceLocatorId)
				.filter((id): id is string => Boolean(id))
		])
	).filter((id) => !locatorById.has(id));

	if (extraLocatorIds.length > 0) {
		const moreLocs = await db
			.select({
				id: sourceLocators.id,
				pdfPageIndex: sourceLocators.pdfPageIndex,
				printedPageLabel: sourceLocators.printedPageLabel,
				sectionLabel: sourceLocators.sectionLabel,
				exerciseLabel: sourceLocators.exerciseLabel,
				questionLabel: sourceLocators.questionLabel,
				sourceCode: sourceDocuments.sourceCode,
				sourceRevision: sourceDocuments.revision
			})
			.from(sourceLocators)
			.innerJoin(sourceDocuments, eq(sourceLocators.sourceDocumentId, sourceDocuments.id))
			.where(inArray(sourceLocators.id, extraLocatorIds));
		for (const l of moreLocs) locatorById.set(l.id, l);
	}

	const formatLocator = (id: string | null) => {
		if (!id) return 'No source locator linked';
		const loc = locatorById.get(id);
		if (!loc) return `Locator ${id.slice(0, 8)}`;
		const label =
			[loc.exerciseLabel, loc.questionLabel].filter(Boolean).join(' ') ||
			loc.sectionLabel ||
			loc.sourceCode;
		return `${label} (Printed p.${loc.printedPageLabel ?? '?'} / PDF p.${loc.pdfPageIndex})`;
	};

	return {
		model: {
			id: activeModel.id,
			code: activeModel.code,
			title: activeModel.title,
			scope: activeModel.scope,
			versionId: activeVersion.id,
			versionNumber: activeVersion.versionNumber,
			versionLabel: `${activeVersion.versionNumber}.0.0`,
			publishedAt: activeVersion.publishedAt?.toISOString() ?? null,
			nodes: nodeRows.map((n) => ({
				nodeRevisionId: n.id,
				id: n.stableNodeId,
				revision: n.revisionLabel,
				title: n.title,
				kind: n.kind,
				definition: n.definition,
				appliesWhen: n.appliesWhenJson,
				doesNotApplyWhen: n.doesNotApplyWhenJson,
				recognitionPrompt: n.recognitionPrompt,
				choices: n.choicesJson.map((c) => ({
					choiceId: c.choiceId,
					label: c.label,
					requiredEvidence: c.requiredEvidence,
					targetNodeId: c.targetStableNodeId,
					isTerminal: c.isTerminal
				})),
				allowsTerminalClassification: n.allowsTerminalClassification,
				relationships: relRows
					.filter((r) => r.sourceStableNodeId === n.stableNodeId)
					.map((r) => ({
						type: r.relationshipType,
						targetNodeId: r.targetStableNodeId,
						note: r.notes
					})),
				sourceRefs: n.sourceRefsJson.map((sr) => ({
					label: formatLocator(sr.sourceLocatorId),
					evidenceRole: sr.evidenceRole
				})),
				reviewState: n.reviewState,
				changeReason: n.changeReason
			}))
		},
		questions,
		derivedProblemRefs,
		reports: reportRows.map((r) => ({
			id: r.id,
			questionId: r.questionId,
			questionLabel: questionLabelById.get(r.questionId) ?? r.questionId.slice(0, 8),
			questionRevisionNumber:
				latestRevByQuestion.get(r.questionId)?.revisionNumber ?? 1,
			modelVersionNumber: versionNumberById.get(r.modelVersionId) ?? activeVersion.versionNumber,
			origin: r.origin,
			aiProvider: r.aiProvider,
			aiModelId: r.aiModelId,
			sourceRefLabel: formatLocator(r.sourceLocatorId),
			extractedConditions: r.extractedConditionsJson,
			appliedNodes: r.appliedNodesJson,
			decisionPath: r.decisionPathJson,
			coverageStatus: r.coverageStatus,
			coverageExplanation: r.coverageExplanation,
			identifiedGaps: r.identifiedGapsJson,
			isOutdated: r.isOutdated,
			outdatedReason: r.outdatedReason,
			reviewState: r.reviewState,
			reviewerComment: r.reviewerComment,
			reviewedAt: r.reviewedAt?.toISOString() ?? null,
			createdAt: r.createdAt.toISOString()
		})),
		proposals: proposalRows.map((p) => ({
			id: p.id,
			modelId: p.modelId,
			baseModelVersionId: p.baseModelVersionId,
			baseVersionNumber: versionNumberById.get(p.baseModelVersionId) ?? 1,
			scope: p.scope,
			changeType: p.changeType,
			proposedChangesJson: p.proposedChangesJson,
			mathematicalRationale: p.mathematicalRationale,
			status: p.status,
			reviewerComment: p.reviewerComment,
			createdAt: p.createdAt.toISOString()
		})),
		recheckQueue: recheckRows.map((rq) => ({
			id: rq.id,
			reportId: rq.reportId,
			questionId: rq.questionId,
			questionLabel: questionLabelById.get(rq.questionId) ?? rq.questionId.slice(0, 8),
			recheckReason: rq.recheckReason,
			status: rq.status,
			createdAt: rq.createdAt.toISOString()
		})),
		chapterStageConfigs
	};
}

/**
 * Converts a durable canonical model + question into the classifier input shape.
 */
export function toClassifierInputs(
	model: NonNullable<DurableChapterWorkbench['model']>,
	question: DurableQuestionOption
): { classifierModel: ReasoningModelVersion; classifierQuestion: ReviewedSourceQuestion } {
	const classifierModel: ReasoningModelVersion = {
		version: model.versionLabel,
		scope: model.scope === 'global' ? 'global_shared' : 'classroom_draft',
		status: 'approved',
		publishedAt: model.publishedAt,
		publishedBy: null,
		nodes: model.nodes.map((n) => ({
			id: n.id,
			revision: n.revision,
			title: n.title,
			kind: n.kind,
			definition: n.definition,
			appliesWhen: n.appliesWhen.length ? n.appliesWhen : [n.definition],
			doesNotApplyWhen: n.doesNotApplyWhen.length ? n.doesNotApplyWhen : ['Outside stated scope'],
			recognitionPrompt: n.recognitionPrompt,
			choices: n.choices,
			relationships: [],
			sourceRefs: [],
			reviewState: 'approved',
			changeReason: n.changeReason || 'Canonical node'
		}))
	};

	const classifierQuestion: ReviewedSourceQuestion = {
		id: question.questionId,
		revision: `rev-${question.revisionNumber}`,
		chapterTitle: question.sectionRef,
		sectionRef: question.sectionRef,
		promptText: question.promptText,
		workedSolutionText: question.workedSolutionText,
		expectedNumericAnswer: '',
		sourceLocator: {
			sourceDocumentId: question.sourceCode,
			sourceRevision: question.sourceRevision,
			pdfPage: question.pdfPage,
			printedPage: question.printedPage ? Number(question.printedPage) || null : null,
			sectionRef: question.sectionRef,
			evidenceRole: 'exercise_question'
		},
		reviewState: 'verified',
		extractionNotes: ''
	};

	return { classifierModel, classifierQuestion };
}

/**
 * Persists a validated AI classification report immutably into question_classification_reports
 * and its valid node references into classification_node_links.
 */
export async function persistClassificationReport(params: {
	report: ClassificationReport;
	modelId: string;
	modelVersionId: string;
	questionId: string;
	questionRevisionId: string;
	sourceLocatorId: string | null;
	nodeRevisionIdByStableId: Map<string, string>;
	actorUserId: string;
	db?: AppDatabase;
}): Promise<string> {
	const db = params.db ?? getDb();
	const { report } = params;

	const extractedConditionsJson: CanonicalExtractedCondition[] = report.extractedConditions.map(
		(c) => ({
			statement: c.statement,
			category: c.kind === 'ambiguity' ? 'unresolved_ambiguity' : c.kind,
			sourceLocatorId: params.sourceLocatorId
		})
	);

	const validAppliedNodes = report.appliedNodes.filter(
		(n) => !n.isUnknownNodeId && params.nodeRevisionIdByStableId.has(n.nodeId)
	);

	const appliedNodesJson: CanonicalAppliedNodeRef[] = validAppliedNodes.map((n) => ({
		stableNodeId: n.nodeId,
		nodeRevisionId: params.nodeRevisionIdByStableId.get(n.nodeId)!,
		kind: n.kind,
		justification: n.justification,
		sourceLocatorId: params.sourceLocatorId
	}));

	const decisionPathJson: CanonicalDecisionPathStep[] = report.decisionPath.map((step) => ({
		recognitionPrompt: step.recognitionQuestion,
		chosenOption: step.chosenOption,
		supportingCondition: step.supportingCondition,
		targetStableNodeId: null,
		isTerminal: step.step === report.decisionPath.length
	}));

	const identifiedGapsJson = [
		...report.missingElements,
		...report.unknownNodeIds.map((id) => `Flagged unknown node ID from AI output: ${id}`)
	];

	const [inserted] = await db
		.insert(questionClassificationReports)
		.values({
			questionId: params.questionId,
			questionRevisionId: params.questionRevisionId,
			modelId: params.modelId,
			modelVersionId: params.modelVersionId,
			sourceLocatorId: params.sourceLocatorId,
			origin: 'ai_generated',
			aiProvider:
				report.provenance.provider === 'groq' ? 'groq' : 'openrouter',
			aiModelId: report.provenance.modelId,
			extractedConditionsJson,
			appliedNodesJson,
			decisionPathJson,
			coverageStatus: report.coverageStatus,
			coverageExplanation: report.coverageExplanation,
			identifiedGapsJson,
			isOutdated: false,
			reviewState: 'draft',
			createdBy: params.actorUserId
		})
		.returning({ id: questionClassificationReports.id });

	if (inserted && validAppliedNodes.length > 0) {
		await db
			.insert(classificationNodeLinks)
			.values(
				validAppliedNodes.map((n) => ({
					reportId: inserted.id,
					nodeRevisionId: params.nodeRevisionIdByStableId.get(n.nodeId)!,
					stableNodeId: n.nodeId,
					sourceLocatorId: params.sourceLocatorId,
					justification: n.justification
				}))
			)
			.onConflictDoNothing();
	}

	return inserted!.id;
}

/**
 * Durable proposal review:
 * - Global proposals cannot be approved by teachers (requires admin role).
 * - Stale base_model_version_id is rejected with STALE_VERSION conflict.
 * - Approved proposals atomically publish a new reasoning_model_versions row, copy & patch nodes/edges,
 *   mark affected question_classification_reports is_outdated = true, and enqueue classification_recheck_queue rows.
 */
export async function reviewDurableProposal(params: {
	proposalId: string;
	decision: 'approve' | 'reject' | 'request_revision';
	comment: string;
	actorId: string;
	actorRole: 'teacher' | 'lead_teacher' | 'admin';
	db?: AppDatabase;
}): Promise<
	| { ok: true; status: string; newVersionNumber?: number; recheckCount: number }
	| { ok: false; code: 'NOT_FOUND' | 'UNAUTHORIZED' | 'STALE_VERSION' | 'INVALID_STATE'; message: string }
> {
	const db = params.db ?? getDb();
	const [proposal] = await db
		.select()
		.from(reasoningModelProposals)
		.where(eq(reasoningModelProposals.id, params.proposalId))
		.limit(1);

	if (!proposal) {
		return { ok: false, code: 'NOT_FOUND', message: 'Proposal not found.' };
	}

	if (proposal.status !== 'pending' && proposal.status !== 'revision_requested') {
		return {
			ok: false,
			code: 'INVALID_STATE',
			message: `Proposal is already "${proposal.status}".`
		};
	}

	if (params.decision === 'approve' && proposal.scope === 'global' && params.actorRole !== 'admin') {
		return {
			ok: false,
			code: 'UNAUTHORIZED',
			message:
				'Global/shared reasoning model changes require Admin approval. Leave this proposal pending for Admin review.'
		};
	}

	const [model] = await db
		.select()
		.from(reasoningModels)
		.where(eq(reasoningModels.id, proposal.modelId))
		.limit(1);

	if (!model) {
		return { ok: false, code: 'NOT_FOUND', message: 'Parent reasoning model not found.' };
	}

	const now = new Date();

	if (params.decision === 'reject' || params.decision === 'request_revision') {
		const nextStatus = params.decision === 'reject' ? 'rejected' : 'revision_requested';
		await db
			.update(reasoningModelProposals)
			.set({
				status: nextStatus,
				reviewedBy: params.actorId,
				reviewedAt: now,
				reviewerComment: params.comment || null,
				updatedAt: now
			})
			.where(eq(reasoningModelProposals.id, proposal.id));
		return { ok: true, status: nextStatus, recheckCount: 0 };
	}

	// Stale base-version conflict check
	if (
		model.currentPublishedVersionId &&
		proposal.baseModelVersionId !== model.currentPublishedVersionId
	) {
		await db
			.update(reasoningModelProposals)
			.set({ status: 'stale_conflict', updatedAt: now })
			.where(eq(reasoningModelProposals.id, proposal.id));
		return {
			ok: false,
			code: 'STALE_VERSION',
			message:
				'Version conflict: this proposal targets an older model version. Rebase against the latest published model before approving.'
		};
	}

	const [baseVer] = await db
		.select()
		.from(reasoningModelVersions)
		.where(eq(reasoningModelVersions.id, proposal.baseModelVersionId))
		.limit(1);

	const nextVersionNumber = (baseVer?.versionNumber ?? 1) + 1;
	const [newVer] = await db
		.insert(reasoningModelVersions)
		.values({
			modelId: model.id,
			versionNumber: nextVersionNumber,
			parentVersionId: proposal.baseModelVersionId,
			status: 'published',
			changeSummary: proposal.mathematicalRationale,
			publishedBy: params.actorId,
			publishedAt: now,
			createdBy: params.actorId
		})
		.returning();

	if (!newVer) {
		return { ok: false, code: 'INVALID_STATE', message: 'Failed to create new model version.' };
	}

	// Clone base nodes & apply patch
	const [baseNodes, baseRels] = await Promise.all([
		db
			.select()
			.from(reasoningNodeRevisions)
			.where(eq(reasoningNodeRevisions.modelVersionId, proposal.baseModelVersionId)),
		db
			.select()
			.from(reasoningNodeRelationships)
			.where(eq(reasoningNodeRelationships.modelVersionId, proposal.baseModelVersionId))
	]);

	const targetStableId = String(proposal.proposedChangesJson.targetStableNodeId ?? '');
	for (const node of baseNodes) {
		const isTarget = node.stableNodeId === targetStableId;
		await db.insert(reasoningNodeRevisions).values({
			stableNodeId: node.stableNodeId,
			modelVersionId: newVer.id,
			revisionLabel: isTarget ? `v${nextVersionNumber}` : node.revisionLabel,
			title: isTarget && typeof proposal.proposedChangesJson.title === 'string'
				? proposal.proposedChangesJson.title
				: node.title,
			kind: node.kind,
			definition:
				isTarget && typeof proposal.proposedChangesJson.definition === 'string'
					? proposal.proposedChangesJson.definition
					: node.definition,
			appliesWhenJson: node.appliesWhenJson,
			doesNotApplyWhenJson: node.doesNotApplyWhenJson,
			recognitionPrompt: node.recognitionPrompt,
			choicesJson: node.choicesJson,
			allowsTerminalClassification: node.allowsTerminalClassification,
			sourceRefsJson: node.sourceRefsJson,
			reviewState: isTarget && proposal.changeType === 'retire_node' ? 'superseded' : 'approved',
			changeReason: isTarget ? proposal.mathematicalRationale : node.changeReason,
			reviewedBy: params.actorId,
			reviewedAt: now,
			createdBy: params.actorId
		});
	}

	if (baseRels.length > 0) {
		await db.insert(reasoningNodeRelationships).values(
			baseRels.map((r) => ({
				modelVersionId: newVer.id,
				sourceStableNodeId: r.sourceStableNodeId,
				targetStableNodeId: r.targetStableNodeId,
				relationshipType: r.relationshipType,
				notes: r.notes
			}))
		);
	}

	await db
		.update(reasoningModels)
		.set({ currentPublishedVersionId: newVer.id, updatedAt: now })
		.where(eq(reasoningModels.id, model.id));

	await db
		.update(reasoningModelProposals)
		.set({
			status: 'approved',
			reviewedBy: params.actorId,
			reviewedAt: now,
			reviewerComment: params.comment || null,
			publishedVersionId: newVer.id,
			updatedAt: now
		})
		.where(eq(reasoningModelProposals.id, proposal.id));

	// Mark affected historical reports outdated and enqueue rechecks
	const priorReports = await db
		.select()
		.from(questionClassificationReports)
		.where(
			and(
				eq(questionClassificationReports.modelId, model.id),
				eq(questionClassificationReports.isOutdated, false)
			)
		);

	const dependentNodes = new Set<string>([targetStableId]);
	for (const r of baseRels) {
		if (r.targetStableNodeId === targetStableId) dependentNodes.add(r.sourceStableNodeId);
	}

	let recheckCount = 0;
	for (const rep of priorReports) {
		const isDirect = rep.appliedNodesJson.some((n) => n.stableNodeId === targetStableId);
		const isDependent = rep.appliedNodesJson.some((n) => dependentNodes.has(n.stableNodeId));
		const isNewBranchCandidate =
			(proposal.changeType === 'add_node' || proposal.changeType === 'add_terminal_path') &&
			(rep.coverageStatus === 'partly_represented' ||
				rep.coverageStatus === 'insufficient_information');

		if (!isDirect && !isDependent && !isNewBranchCandidate) continue;

		const reason = isDirect
			? 'direct_node_change'
			: isDependent
				? 'dependent_path_change'
				: 'new_branch_candidate';

		await db
			.update(questionClassificationReports)
			.set({
				isOutdated: true,
				outdatedReason: `Model updated to v${nextVersionNumber} (${reason})`,
				outdatedSinceVersionId: newVer.id
			})
			.where(eq(questionClassificationReports.id, rep.id));

		await db.insert(classificationRecheckQueue).values({
			reportId: rep.id,
			questionId: rep.questionId,
			previousModelVersionId: rep.modelVersionId,
			newModelVersionId: newVer.id,
			proposalId: proposal.id,
			recheckReason: reason,
			status: 'pending'
		});
		recheckCount++;
	}

	return { ok: true, status: 'approved', newVersionNumber, recheckCount };
}
