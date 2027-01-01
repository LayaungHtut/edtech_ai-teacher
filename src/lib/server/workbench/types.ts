import { z } from 'zod';

// --- Canonical Common Node Template ---

export const reasoningNodeKindSchema = z.enum([
	'principle',
	'method',
	'condition',
	'constraint',
	'strategy'
]);
export type ReasoningNodeKind = z.infer<typeof reasoningNodeKindSchema>;

export const nodeReviewStateSchema = z.enum([
	'draft',
	'proposed',
	'approved',
	'rejected',
	'superseded'
]);
export type NodeReviewState = z.infer<typeof nodeReviewStateSchema>;

export const sourceEvidenceRoleSchema = z.enum([
	'textbook_definition',
	'application_example',
	'exercise_question',
	'worked_solution',
	'teacher_extension'
]);

export const sourceLocatorSchema = z.object({
	sourceDocumentId: z.string().min(1),
	sourceRevision: z.string().min(1),
	pdfPage: z.number().int().positive(),
	printedPage: z.number().int().positive().nullable().optional(),
	sectionRef: z.string().min(1),
	evidenceRole: sourceEvidenceRoleSchema
});
export type SourceLocator = z.infer<typeof sourceLocatorSchema>;

export const recognitionChoiceSchema = z.object({
	choiceId: z.string().min(1),
	label: z.string().min(1),
	requiredEvidence: z.string().min(1),
	targetNodeId: z.string().nullable(), // null for terminal outcome or insufficient information
	isTerminal: z.boolean().default(false)
});

export const nodeRelationshipSchema = z.object({
	type: z.enum(['derived_from', 'requires', 'tested_by', 'applies_with', 'contrasts_with']),
	targetNodeId: z.string().min(1),
	note: z.string().optional()
});

export const reasoningNodeSchema = z.object({
	id: z.string().min(1),
	revision: z.string().min(1),
	title: z.string().min(1),
	kind: reasoningNodeKindSchema,
	definition: z.string().min(1),
	appliesWhen: z.array(z.string().min(1)).min(1),
	doesNotApplyWhen: z.array(z.string().min(1)).min(1),
	recognitionPrompt: z.string().nullable(),
	choices: z.array(recognitionChoiceSchema).default([]),
	relationships: z.array(nodeRelationshipSchema).default([]),
	sourceRefs: z.array(sourceLocatorSchema).default([]),
	reviewState: nodeReviewStateSchema,
	reviewerId: z.string().nullable().optional(),
	reviewedAt: z.string().nullable().optional(),
	changeReason: z.string().min(1)
});
export type ReasoningNode = z.infer<typeof reasoningNodeSchema>;

export interface ReasoningModelVersion {
	version: string;
	scope: 'classroom_draft' | 'global_shared';
	status: 'draft' | 'approved' | 'superseded';
	publishedAt: string | null;
	publishedBy: string | null;
	nodes: ReasoningNode[];
}

// --- Reviewed Question Inventory ---

export interface ReviewedSourceQuestion {
	id: string;
	revision: string;
	chapterTitle: string;
	sectionRef: string;
	promptText: string;
	workedSolutionText: string;
	expectedNumericAnswer: string;
	sourceLocator: SourceLocator;
	reviewState: 'pending_review' | 'verified' | 'ambiguous';
	extractionNotes: string;
}

// --- Standardized 9-Section Classification Report ---

export const aiClassificationOutputSchema = z.object({
	extractedConditions: z.array(
		z.object({
			statement: z.string().min(1).max(400),
			kind: z.enum(['stated_fact', 'assumption', 'ambiguity']),
			sourceEvidence: z.string().min(1).max(400)
		})
	),
	appliedNodes: z.array(
		z.object({
			nodeId: z.string().min(1).max(120),
			kind: reasoningNodeKindSchema,
			justification: z.string().min(1).max(500)
		})
	),
	decisionPath: z.array(
		z.object({
			step: z.number().int().positive(),
			recognitionQuestion: z.string().min(1).max(300),
			chosenOption: z.string().min(1).max(200),
			supportingCondition: z.string().min(1).max(400)
		})
	),
	coverageStatus: z.enum(['represented', 'partly_represented', 'insufficient_information']),
	coverageExplanation: z.string().min(1).max(800),
	missingElements: z.array(z.string().min(1).max(300)).default([]),
	proposalAction: z.enum(['no_change', 'add', 'revise', 'link', 'merge', 'retire']),
	proposedChangesSummary: z.string().min(1).max(1000),
	proposedPlacement: z.string().max(500).nullable().optional()
});
export type AiClassificationOutput = z.infer<typeof aiClassificationOutputSchema>;

export interface ClassificationReport {
	id: string;
	questionId: string;
	questionRevision: string;
	sourceLocator: SourceLocator;
	modelVersion: string;
	provenance: {
		origin: 'ai_generated' | 'manually_verified';
		provider: string | null;
		modelId: string | null;
		generatedAt: string;
	};
	extractedConditions: AiClassificationOutput['extractedConditions'];
	appliedNodes: Array<{
		nodeId: string;
		nodeRevision: string | null;
		kind: ReasoningNodeKind;
		justification: string;
		isUnknownNodeId: boolean;
	}>;
	decisionPath: AiClassificationOutput['decisionPath'];
	coverageStatus: AiClassificationOutput['coverageStatus'];
	coverageExplanation: string;
	missingElements: string[];
	proposalAction: AiClassificationOutput['proposalAction'];
	proposedChangesSummary: string;
	proposedPlacement: string | null;
	unverifiableSourceFlags: string[];
	unknownNodeIds: string[];
	impactAndRecheck: {
		directlyAffectedQuestionIds: string[];
		dependentPathNodeIds: string[];
		requiresRegressionPass: boolean;
	};
	humanReview: {
		state: 'pending_review' | 'verified' | 'approved' | 'rejected' | 'revision_requested';
		reviewerId: string | null;
		reviewerComment: string;
		reviewedAt: string | null;
	};
	isOutOfDate: boolean;
}

// --- Proposals & Recheck Queue ---

export interface ModelChangeProposal {
	id: string;
	baseModelVersion: string;
	targetScope: 'classroom_draft' | 'global_shared';
	action: 'add' | 'revise' | 'link' | 'merge' | 'retire';
	targetNodeId: string;
	title: string;
	rationale: string;
	sourceLocator: SourceLocator;
	diffSummary: string;
	proposedNodePatch: Partial<ReasoningNode>;
	status:
		| 'pending_review'
		| 'submitted_to_admin'
		| 'approved'
		| 'rejected'
		| 'revision_requested'
		| 'stale_conflict';
	createdBy: string;
	createdAt: string;
	reviewedBy: string | null;
	reviewerComment: string;
	reviewedAt: string | null;
	publishedModelVersion: string | null;
}

export interface RecheckQueueItem {
	questionId: string;
	reason: 'direct_node_reference' | 'dependent_decision_path' | 'newly_covered_branch';
	triggerProposalId: string;
	modelVersion: string;
	status: 'pending_recheck' | 'rechecked';
}
