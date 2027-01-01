import { randomUUID } from 'node:crypto';
import type {
	ClassificationReport,
	ModelChangeProposal,
	ReasoningModelVersion,
	ReasoningNode,
	RecheckQueueItem,
	ReviewedSourceQuestion
} from './types';

export const MILESTONE_SOURCE_ID = 'SRC-MM-G12-MATH-CH05-LOCAL-01';
export const MILESTONE_SOURCE_SHA256 =
	'9bfe3de23dec7a2c87351506680e7fc240e4cc1e6bf20b5f0a1c57cbdeb219c9';

/**
 * Verified first-milestone textbook question from:
 * Grade_12_Math_Chapter_5_Permutations_and_Combinations.pdf
 * Printed page 143 / PDF page 4 — Exercise 5.1 Question 1.
 */
export const VERIFIED_MILESTONE_QUESTIONS: ReviewedSourceQuestion[] = [
	{
		id: 'MM-G12-CH05-EX5.1-Q1',
		revision: 'rev-1',
		chapterTitle: 'Chapter 5: Permutations and Combinations',
		sectionRef: 'Exercise 5.1, Question 1',
		promptText:
			"A store sells men's wear. It has 6 kinds of shirts, 4 kinds of pants and 3 kinds of coats. If a man wants to buy a shirt, a pant and a coat, in how many ways can this be done? (Assume that any choice meets his requirement.)",
		workedSolutionText:
			'There are 6 choices for a shirt, 4 choices for a pant and 3 choices for a coat. Therefore, the number of ways to choose = 6 × 4 × 3 = 72.',
		expectedNumericAnswer: '72',
		sourceLocator: {
			sourceDocumentId: MILESTONE_SOURCE_ID,
			sourceRevision: MILESTONE_SOURCE_SHA256.slice(0, 12),
			pdfPage: 4,
			printedPage: 143,
			sectionRef: 'Exercise 5.1, Question 1',
			evidenceRole: 'exercise_question'
		},
		reviewState: 'verified',
		extractionNotes:
			'Verified directly against PDF page 4 (printed page 143) screenshot and OCR text. Only Q1 is verified for Milestone 1; remaining chapter exercises are not claimed extracted.'
	}
];

/**
 * Smallest reusable counting reasoning network (v1.0.0) that cleanly separates
 * Principles, Methods, Conditions, Constraints, and Strategies without forcing
 * every problem into permutation/combination.
 */
export function createInitialReasoningModel(): ReasoningModelVersion {
	const srcDef = (pdfPage: number, printedPage: number, sectionRef: string) => ({
		sourceDocumentId: MILESTONE_SOURCE_ID,
		sourceRevision: MILESTONE_SOURCE_SHA256.slice(0, 12),
		pdfPage,
		printedPage,
		sectionRef,
		evidenceRole: 'textbook_definition' as const
	});

	const nodes: ReasoningNode[] = [
		{
			id: 'COUNT-PRINCIPLE-MULTIPLICATION',
			revision: 'r1',
			title: 'The Multiplication Principle',
			kind: 'principle',
			definition:
				'Count a complete task by multiplying the number of choices at successive stages when the stated stage counts apply to every preceding partial outcome and complete outcomes correspond uniquely to stage-choice paths.',
			appliesWhen: [
				'One complete outcome requires completing all successive selections/stages.',
				'The number of valid choices at each stage is fixed and justified regardless of earlier choices.',
				'Each sequence of stage choices corresponds uniquely to one distinct outcome.'
			],
			doesNotApplyWhen: [
				'Branch counts vary depending on earlier choices without first partitioning into disjoint cases.',
				'The task asks to choose exactly one alternative from disjoint cases (use Addition Principle).',
				'Multiple stage-choice paths produce the same unlabelled outcome without dividing or using combinations.'
			],
			recognitionPrompt: 'Does one complete outcome require completing all these choices in succession?',
			choices: [
				{
					choiceId: 'c-direct-terminal',
					label: 'Yes — independent fixed stage counts apply directly (terminal multiplication)',
					requiredEvidence:
						'Every stage is required, choice counts are stated and constant, and each tuple is one unique outcome.',
					targetNodeId: null,
					isTerminal: true
				},
				{
					choiceId: 'c-check-order',
					label: 'Yes — selecting from a shared pool (check order & replacement conditions)',
					requiredEvidence: 'Selections draw from a single pool where availability or order may matter.',
					targetNodeId: 'COUNT-CONDITION-ORDER',
					isTerminal: false
				},
				{
					choiceId: 'c-disjoint-cases',
					label: 'No — choose exactly one alternative from pairwise disjoint cases',
					requiredEvidence: 'Outcomes split into mutually exclusive, exhaustive cases.',
					targetNodeId: 'COUNT-PRINCIPLE-ADDITION',
					isTerminal: false
				},
				{
					choiceId: 'c-insufficient',
					label: 'Insufficient information to determine stage structure',
					requiredEvidence: 'Problem omits whether choices are required, disjoint, or constrained.',
					targetNodeId: null,
					isTerminal: true
				}
			],
			relationships: [
				{
					type: 'applies_with',
					targetNodeId: 'COUNT-PRINCIPLE-ADDITION',
					note: 'Combine when disjoint cases each use multi-stage counting.'
				}
			],
			sourceRefs: [srcDef(1, 140, 'Section 5.1, The Multiplication Principle')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Core counting principle verified from Section 5.1 (printed p.140 / PDF p.1).'
		},
		{
			id: 'COUNT-PRINCIPLE-ADDITION',
			revision: 'r1',
			title: 'The Addition Principle',
			kind: 'principle',
			definition:
				'If all outcomes fall into k pairwise disjoint exhaustive cases with n1, n2, ..., nk outcomes respectively, the total count is n1 + n2 + ... + nk.',
			appliesWhen: [
				'Cases are pairwise disjoint (no outcome belongs to more than one case).',
				'Cases are exhaustive (every valid outcome falls into some case).'
			],
			doesNotApplyWhen: [
				'Cases overlap (double counting occurs unless overlap is accounted for).',
				'Stages must all be completed together for one outcome (use Multiplication Principle).'
			],
			recognitionPrompt: 'Are the cases pairwise disjoint and exhaustive?',
			choices: [
				{
					choiceId: 'add-yes',
					label: 'Yes — sum the verified counts of each disjoint case',
					requiredEvidence: 'Explicit disjointness check between every pair of cases.',
					targetNodeId: null,
					isTerminal: true
				},
				{
					choiceId: 'add-insufficient',
					label: 'Insufficient information / overlap not ruled out',
					requiredEvidence: 'Disjointness cannot be verified from stated facts.',
					targetNodeId: null,
					isTerminal: true
				}
			],
			relationships: [],
			sourceRefs: [srcDef(3, 142, 'Section 5.1, The Addition Principle')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Core counting principle verified from Section 5.1 (printed p.142 / PDF p.3).'
		},
		{
			id: 'COUNT-CONDITION-ORDER',
			revision: 'r1',
			title: 'Order Matters Condition',
			kind: 'condition',
			definition:
				'Determines whether changing the arrangement/order of selected objects produces a distinct outcome.',
			appliesWhen: ['Selecting r objects from a pool and deciding between ordered vs unordered constructions.'],
			doesNotApplyWhen: [
				'Selecting one item from separate independent categories where each category already has a fixed role (direct multiplication suffices).'
			],
			recognitionPrompt: 'Does rearranging the chosen objects create a different outcome?',
			choices: [
				{
					choiceId: 'ord-yes',
					label: 'Yes — order matters (check replacement & distinguishability)',
					requiredEvidence: 'Distinct ranks, positions, or sequences yield different outcomes.',
					targetNodeId: 'COUNT-CONDITION-REPLACEMENT',
					isTerminal: false
				},
				{
					choiceId: 'ord-no',
					label: 'No — order does not matter (unordered selection)',
					requiredEvidence: 'Only membership in the chosen subset matters.',
					targetNodeId: 'COUNT-METHOD-COMB-NO-REP',
					isTerminal: false
				},
				{
					choiceId: 'ord-insufficient',
					label: 'Insufficient information about whether order matters',
					requiredEvidence: 'Problem statement does not specify whether order distinguishes outcomes.',
					targetNodeId: null,
					isTerminal: true
				}
			],
			relationships: [{ type: 'tested_by', targetNodeId: 'COUNT-METHOD-PERM-NO-REP' }],
			sourceRefs: [srcDef(8, 147, 'Section 5.2, Permutations'), srcDef(12, 151, 'Section 5.3, Combinations')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Condition separating ordered arrangements from unordered selections.'
		},
		{
			id: 'COUNT-CONDITION-REPLACEMENT',
			revision: 'r1',
			title: 'Replacement vs. Indistinguishable Objects Condition',
			kind: 'condition',
			definition:
				'Distinguishes whether an item may be chosen repeatedly (replacement allowed) from whether the pool contains identical/indistinguishable copies.',
			appliesWhen: ['Counting ordered selections or arrangements where repetition or identical items may appear.'],
			doesNotApplyWhen: ['All objects are distinct and each may be used at most once without ambiguity.'],
			recognitionPrompt: 'Is repetition allowed (replacement), or are some pool objects indistinguishable?',
			choices: [
				{
					choiceId: 'rep-none',
					label: 'Distinct objects, no replacement',
					requiredEvidence: 'Each distinct object can be used at most once.',
					targetNodeId: 'COUNT-METHOD-PERM-NO-REP',
					isTerminal: false
				},
				{
					choiceId: 'rep-allowed',
					label: 'Replacement allowed (same symbol reusable at each stage)',
					requiredEvidence: 'Stage count stays constant across stages.',
					targetNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
					isTerminal: false
				},
				{
					choiceId: 'rep-indistinguishable',
					label: 'Indistinguishable objects in the pool (multiset arrangement)',
					requiredEvidence: 'Fixed multiplicity of identical items (e.g., repeated letters).',
					targetNodeId: 'COUNT-METHOD-PERM-REPEATED-OBJECTS',
					isTerminal: false
				}
			],
			relationships: [],
			sourceRefs: [srcDef(16, 155, 'Section 5.4, Permutations with Repetitions')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Explicitly separates replacement from indistinguishable objects.'
		},
		{
			id: 'COUNT-METHOD-PERM-NO-REP',
			revision: 'r1',
			title: 'Ordered Selection Without Replacement (nPr)',
			kind: 'method',
			definition:
				'Number of ordered arrangements of r distinct objects chosen from n distinct objects without repetition: nPr = n! / (n - r)!.',
			appliesWhen: ['Order matters', 'Objects are distinct', 'No replacement is allowed', '0 <= r <= n'],
			doesNotApplyWhen: ['Order does not matter', 'Replacement is allowed', 'Objects include identical copies'],
			recognitionPrompt: null,
			choices: [],
			relationships: [{ type: 'derived_from', targetNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION' }],
			sourceRefs: [srcDef(8, 147, 'Section 5.2, Permutations')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Verified from Section 5.2 (printed p.147 / PDF p.8).'
		},
		{
			id: 'COUNT-METHOD-COMB-NO-REP',
			revision: 'r1',
			title: 'Unordered Selection Without Replacement (nCr)',
			kind: 'method',
			definition:
				'Number of unordered subsets of r distinct objects chosen from n distinct objects without repetition: nCr = n! / (r!(n - r)!).',
			appliesWhen: ['Order does not matter', 'Objects are distinct', 'No replacement is allowed', '0 <= r <= n'],
			doesNotApplyWhen: ['Order matters', 'Objects are indistinguishable without careful re-encoding'],
			recognitionPrompt: null,
			choices: [],
			relationships: [{ type: 'derived_from', targetNodeId: 'COUNT-METHOD-PERM-NO-REP' }],
			sourceRefs: [srcDef(12, 151, 'Section 5.3, Combinations')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Verified from Section 5.3 (printed p.151 / PDF p.12).'
		},
		{
			id: 'COUNT-METHOD-PERM-REPEATED-OBJECTS',
			revision: 'r1',
			title: 'Permutations of Indistinguishable Objects',
			kind: 'method',
			definition:
				'Number of distinct linear arrangements of n objects where n1, n2, ..., nr are identical of each kind: n! / (n1! n2! ... nr!).',
			appliesWhen: ['All n objects are arranged in order', 'Objects partition into groups of indistinguishable items'],
			doesNotApplyWhen: ['Items can be reused freely with replacement', 'Only a subset r < n is chosen without case-splitting'],
			recognitionPrompt: null,
			choices: [],
			relationships: [{ type: 'derived_from', targetNodeId: 'COUNT-METHOD-COMB-NO-REP' }],
			sourceRefs: [srcDef(16, 155, 'Section 5.4, Permutations with Repetitions')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Verified from Section 5.4 (printed p.155 / PDF p.16).'
		},
		{
			id: 'COUNT-CONSTRAINT-ADJACENCY',
			revision: 'r1',
			title: 'Required Adjacency Constraint',
			kind: 'constraint',
			definition: 'A problem restriction requiring specified items to occupy consecutive positions.',
			appliesWhen: ['Problem explicitly requires certain elements to stay together.'],
			doesNotApplyWhen: ['Items must be separated or alternating (different constraints).'],
			recognitionPrompt: null,
			choices: [],
			relationships: [{ type: 'applies_with', targetNodeId: 'COUNT-STRATEGY-BLOCK' }],
			sourceRefs: [srcDef(19, 158, 'Section 5.4, Example 24')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Separates adjacency constraint from the block strategy used to solve it.'
		},
		{
			id: 'COUNT-STRATEGY-BLOCK',
			revision: 'r1',
			title: 'Block / Bundling Strategy',
			kind: 'strategy',
			definition:
				'Treat a required-adjacent group as one super-element, arrange all units, then multiply by the internal arrangements of each block.',
			appliesWhen: ['Combined with a required adjacency constraint where internal ordering is independent of external placement.'],
			doesNotApplyWhen: ['No adjacency constraint exists', 'Internal block order is fixed (multiply by 1 instead of k!).'],
			recognitionPrompt: null,
			choices: [],
			relationships: [{ type: 'requires', targetNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION' }],
			sourceRefs: [srcDef(20, 159, 'Section 5.4, Example 25')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Strategy distinct from the adjacency constraint itself.'
		},
		{
			id: 'COUNT-STRATEGY-COMPLEMENT',
			revision: 'r1',
			title: 'Complement Counting (Exclusion Principle)',
			kind: 'strategy',
			definition:
				'Count desired outcomes by subtracting the count of prohibited outcomes from the total unrestricted count.',
			appliesWhen: ['The prohibited complement is simpler to count than the allowed set, and every prohibited outcome is inside the total universe.'],
			doesNotApplyWhen: [
				'Prohibited conditions overlap across multiple sets without general inclusion-exclusion.',
				'Total universe is not cleanly defined.'
			],
			recognitionPrompt: null,
			choices: [],
			relationships: [{ type: 'contrasts_with', targetNodeId: 'COUNT-PRINCIPLE-ADDITION' }],
			sourceRefs: [srcDef(16, 155, 'Section 5.4, The Exclusion Principle')],
			reviewState: 'approved',
			reviewerId: null,
			reviewedAt: null,
			changeReason: 'Explicitly separated from general inclusion-exclusion.'
		}
	];

	return {
		version: '1.0.0',
		scope: 'global_shared',
		status: 'approved',
		publishedAt: '2027-01-01T00:00:00.000Z',
		publishedBy: 'canonical-seed',
		nodes
	};
}

/**
 * Computes derived reverse-index problemRefs for every node revision from preserved reports.
 * Never manually duplicated.
 */
export function deriveProblemRefs(
	reports: ClassificationReport[]
): Record<string, Array<{ questionId: string; reportId: string; modelVersion: string }>> {
	const map: Record<string, Array<{ questionId: string; reportId: string; modelVersion: string }>> = {};
	for (const r of reports) {
		for (const applied of r.appliedNodes) {
			if (applied.isUnknownNodeId) continue;
			const list = (map[applied.nodeId] ??= []);
			if (!list.some((item) => item.reportId === r.id)) {
				list.push({
					questionId: r.questionId,
					reportId: r.id,
					modelVersion: r.modelVersion
				});
			}
		}
	}
	return map;
}

/**
 * Computes recheck queue accounting for:
 * 1) Direct node references
 * 2) Dependent decision paths (nodes pointing to or referencing targetNodeId)
 * 3) Questions previously marked partly_represented / insufficient_information that may now be covered by an added branch.
 */
export function computeRecheckQueue(params: {
	proposal: ModelChangeProposal;
	newModel: ReasoningModelVersion;
	reports: ClassificationReport[];
}): RecheckQueueItem[] {
	const { proposal, newModel, reports } = params;
	const dependentNodeIds = new Set<string>([proposal.targetNodeId]);

	for (const node of newModel.nodes) {
		const linksTarget =
			node.choices.some((c) => c.targetNodeId === proposal.targetNodeId) ||
			node.relationships.some((rel) => rel.targetNodeId === proposal.targetNodeId);
		if (linksTarget) {
			dependentNodeIds.add(node.id);
		}
	}

	const queue: RecheckQueueItem[] = [];
	const seen = new Set<string>();

	for (const report of reports) {
		if (seen.has(report.questionId)) continue;

		const usesTargetDirectly = report.appliedNodes.some((n) => n.nodeId === proposal.targetNodeId);
		if (usesTargetDirectly) {
			seen.add(report.questionId);
			queue.push({
				questionId: report.questionId,
				reason: 'direct_node_reference',
				triggerProposalId: proposal.id,
				modelVersion: newModel.version,
				status: 'pending_recheck'
			});
			continue;
		}

		const usesDependentPath = report.appliedNodes.some((n) => dependentNodeIds.has(n.nodeId));
		if (usesDependentPath) {
			seen.add(report.questionId);
			queue.push({
				questionId: report.questionId,
				reason: 'dependent_decision_path',
				triggerProposalId: proposal.id,
				modelVersion: newModel.version,
				status: 'pending_recheck'
			});
			continue;
		}

		if (
			proposal.action === 'add' &&
			(report.coverageStatus === 'partly_represented' ||
				report.coverageStatus === 'insufficient_information')
		) {
			seen.add(report.questionId);
			queue.push({
				questionId: report.questionId,
				reason: 'newly_covered_branch',
				triggerProposalId: proposal.id,
				modelVersion: newModel.version,
				status: 'pending_recheck'
			});
		}
	}

	return queue;
}

export function bumpMinorVersion(version: string): string {
	const parts = version.split('.').map(Number);
	if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
		return `${version}.1`;
	}
	return `${parts[0]}.${parts[1]! + 1}.0`;
}

/**
 * Evaluates a human approval/rejection/revision action on a proposal with strict
 * permission enforcement, stale-version conflict detection, and immutable history preservation.
 */
export function reviewProposal(params: {
	proposal: ModelChangeProposal;
	currentModel: ReasoningModelVersion;
	reports: ClassificationReport[];
	actorId: string;
	actorRole: 'teacher' | 'lead_teacher' | 'admin';
	decision: 'approve' | 'reject' | 'request_revision';
	comment: string;
}):
	| {
			ok: true;
			updatedProposal: ModelChangeProposal;
			newModel: ReasoningModelVersion | null;
			updatedReports: ClassificationReport[];
			recheckItems: RecheckQueueItem[];
	  }
	| { ok: false; code: 'UNAUTHORIZED' | 'STALE_VERSION' | 'INVALID_STATE'; message: string } {
	const { proposal, currentModel, reports, actorId, actorRole, decision, comment } = params;

	if (proposal.status !== 'pending_review' && proposal.status !== 'revision_requested') {
		return {
			ok: false,
			code: 'INVALID_STATE',
			message: `Proposal is already "${proposal.status}" and cannot be reviewed again.`
		};
	}

	// Permission enforcement: global/shared model changes require Admin approval
	if (decision === 'approve' && proposal.targetScope === 'global_shared' && actorRole !== 'admin') {
		return {
			ok: false,
			code: 'UNAUTHORIZED',
			message:
				'Global/shared reasoning model changes require Admin approval. Submit this proposal to Admin review instead.'
		};
	}

	// Stale base-version conflict protection
	if (decision === 'approve' && proposal.baseModelVersion !== currentModel.version) {
		return {
			ok: false,
			code: 'STALE_VERSION',
			message: `Version conflict: proposal targets model v${proposal.baseModelVersion}, but current approved model is v${currentModel.version}. Rebase and review against the latest version.`
		};
	}

	const now = new Date().toISOString();

	if (decision === 'reject' || decision === 'request_revision') {
		return {
			ok: true,
			updatedProposal: {
				...proposal,
				status: decision === 'reject' ? 'rejected' : 'revision_requested',
				reviewedBy: actorId,
				reviewerComment: comment,
				reviewedAt: now
			},
			newModel: null,
			updatedReports: reports,
			recheckItems: []
		};
	}

	// Atomic publication of new model version (preserving previous model immutably)
	const nextVersion = bumpMinorVersion(currentModel.version);
	const nextNodes = currentModel.nodes.map((n) => ({ ...n }));
	const existingIdx = nextNodes.findIndex((n) => n.id === proposal.targetNodeId);

	if (proposal.action === 'add' && existingIdx === -1) {
		const patch = proposal.proposedNodePatch;
		nextNodes.push({
			id: proposal.targetNodeId,
			revision: `r-${nextVersion}`,
			title: patch.title ?? proposal.title,
			kind: patch.kind ?? 'strategy',
			definition: patch.definition ?? proposal.rationale,
			appliesWhen: patch.appliesWhen?.length ? patch.appliesWhen : ['Verified by source evidence'],
			doesNotApplyWhen: patch.doesNotApplyWhen?.length
				? patch.doesNotApplyWhen
				: ['Does not apply outside stated conditions'],
			recognitionPrompt: patch.recognitionPrompt ?? null,
			choices: patch.choices ?? [],
			relationships: patch.relationships ?? [],
			sourceRefs: [proposal.sourceLocator],
			reviewState: 'approved',
			reviewerId: actorId,
			reviewedAt: now,
			changeReason: proposal.rationale
		});
	} else if (existingIdx >= 0) {
		const prev = nextNodes[existingIdx]!;
		nextNodes[existingIdx] = {
			...prev,
			...proposal.proposedNodePatch,
			id: prev.id,
			revision: `r-${nextVersion}`,
			reviewState: proposal.action === 'retire' ? 'superseded' : 'approved',
			reviewerId: actorId,
			reviewedAt: now,
			changeReason: proposal.rationale
		};
	}

	const newModel: ReasoningModelVersion = {
		version: nextVersion,
		scope: proposal.targetScope,
		status: 'approved',
		publishedAt: now,
		publishedBy: actorId,
		nodes: nextNodes
	};

	const recheckItems = computeRecheckQueue({ proposal, newModel, reports });
	const recheckQuestionIds = new Set(recheckItems.map((r) => r.questionId));

	const updatedReports = reports.map((r) =>
		recheckQuestionIds.has(r.questionId) ? { ...r, isOutOfDate: true } : r
	);

	return {
		ok: true,
		updatedProposal: {
			...proposal,
			status: 'approved',
			reviewedBy: actorId,
			reviewerComment: comment,
			reviewedAt: now,
			publishedModelVersion: nextVersion
		},
		newModel,
		updatedReports,
		recheckItems
	};
}

// --- Process-local Milestone 1 Workbench Store (Explicitly marked pending Admin canonical persistence) ---

export interface WorkbenchState {
	modelHistory: ReasoningModelVersion[];
	questions: ReviewedSourceQuestion[];
	reports: ClassificationReport[];
	proposals: ModelChangeProposal[];
	recheckQueue: RecheckQueueItem[];
}

const workbenchByTeacher = new Map<string, WorkbenchState>();

export function getWorkbenchState(teacherId: string): WorkbenchState {
	let state = workbenchByTeacher.get(teacherId);
	if (!state) {
		const initialModel = createInitialReasoningModel();
		state = {
			modelHistory: [initialModel],
			questions: VERIFIED_MILESTONE_QUESTIONS.map((q) => ({ ...q })),
			reports: [],
			proposals: [
				{
					id: randomUUID(),
					baseModelVersion: initialModel.version,
					targetScope: 'classroom_draft',
					action: 'revise',
					targetNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
					title: 'Clarify stage-count justification wording for Grade 12 Exercise 5.1',
					rationale:
						'Classroom fixture proposal to demonstrate diff inspection, teacher-scoped approval, version bump, and recheck queue without manufacturing a false gap on Q1.',
					sourceLocator: VERIFIED_MILESTONE_QUESTIONS[0]!.sourceLocator,
					diffSummary:
						'Appends worked example note referencing Exercise 5.1 Q1 (6 × 4 × 3 = 72) to COUNT-PRINCIPLE-MULTIPLICATION without adding any unnecessary permutation/combination node.',
					proposedNodePatch: {
						changeReason:
							'Added Exercise 5.1 Q1 classroom clarity note while preserving terminal multiplication path.'
					},
					status: 'pending_review',
					createdBy: teacherId,
					createdAt: new Date().toISOString(),
					reviewedBy: null,
					reviewerComment: '',
					reviewedAt: null,
					publishedModelVersion: null
				}
			],
			recheckQueue: []
		};
		workbenchByTeacher.set(teacherId, state);
	}
	return state;
}
