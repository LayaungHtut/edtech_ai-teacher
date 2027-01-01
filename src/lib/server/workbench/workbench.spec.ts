import { afterEach, describe, expect, it } from 'vitest';
import {
	ClassificationProviderError,
	classifyQuestionWithAi
} from './classifier';
import {
	computeRecheckQueue,
	createInitialReasoningModel,
	deriveProblemRefs,
	reviewProposal,
	VERIFIED_MILESTONE_QUESTIONS
} from './engine';
import {
	sanitizeActiveAssessmentForStudent,
	validateSourceUpload
} from './source-upload';
import type { ClassificationReport, ModelChangeProposal } from './types';

const q1 = VERIFIED_MILESTONE_QUESTIONS[0]!;

describe('Chapter Workbench & Mathematical Classification Engine', () => {
	const originalKey = process.env.OPENROUTER_API_KEY;

	afterEach(() => {
		if (originalKey === undefined) delete process.env.OPENROUTER_API_KEY;
		else process.env.OPENROUTER_API_KEY = originalKey;
	});

	it('validates PDF magic bytes, rejects spoofed PDFs, bad extensions, and oversized files', () => {
		const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
		const ok = validateSourceUpload({
			fileName: 'Grade_12_Chapter_5.pdf',
			mimeType: 'application/pdf',
			bytes: validPdf
		});
		expect(ok.valid).toBe(true);
		if (ok.valid) {
			expect(ok.data.sha256Checksum).toHaveLength(64);
		}

		const spoofedPdf = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03]);
		expect(
			validateSourceUpload({
				fileName: 'spoof.pdf',
				mimeType: 'application/pdf',
				bytes: spoofedPdf
			}).valid
		).toBe(false);

		expect(
			validateSourceUpload({
				fileName: 'malware.exe',
				mimeType: 'application/octet-stream',
				bytes: spoofedPdf
			}).valid
		).toBe(false);

		const validDocx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]);
		const okDocx = validateSourceUpload({
			fileName: 'Chapter_5_Lecture_Notes.docx',
			mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			bytes: validDocx
		});
		expect(okDocx.valid).toBe(true);

		expect(
			validateSourceUpload({
				fileName: 'spoof.docx',
				mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
				bytes: spoofedPdf
			}).valid
		).toBe(false);
	});

	it('strips answer keys, feedback, and worked solutions from Student-facing active assessment payloads', () => {
		const sanitized = sanitizeActiveAssessmentForStudent([
			{
				id: 'q-1',
				promptMarkdown: '6 × 4 × 3 = ?',
				solutionMarkdown: 'Multiply 6 × 4 × 3 = 72.',
				options: [
					{
						id: 'o-a',
						label: 'A',
						optionMarkdown: '72',
						isCorrect: true,
						feedbackMarkdown: 'Correct!'
					},
					{
						id: 'o-b',
						label: 'B',
						optionMarkdown: '13',
						isCorrect: false,
						feedbackMarkdown: 'You added instead of multiplying.'
					}
				]
			}
		]);

		expect(sanitized[0]).not.toHaveProperty('solutionMarkdown');
		expect(sanitized[0]?.options[0]).not.toHaveProperty('isCorrect');
		expect(sanitized[0]?.options[0]).not.toHaveProperty('feedbackMarkdown');
	});

	it('classifies Exercise 5.1 Q1 (6 × 4 × 3 = 72) as terminal multiplication with no_change needed', async () => {
		process.env.OPENROUTER_API_KEY = 'test-key';
		const model = createInitialReasoningModel();

		const mockFetch: typeof fetch = async () =>
			new Response(
				JSON.stringify({
					choices: [
						{
							message: {
								content: JSON.stringify({
									extractedConditions: [
										{
											statement: 'Three required selections: 6 shirts, 4 pants, 3 coats.',
											kind: 'stated_fact',
											sourceEvidence: 'Printed p.143 / PDF p.4, Exercise 5.1 Q1'
										},
										{
											statement: 'Any cross-category combination is permitted.',
											kind: 'stated_fact',
											sourceEvidence: 'Assume that any choice meets his requirement.'
										}
									],
									appliedNodes: [
										{
											nodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
											kind: 'principle',
											justification:
												'All three independent stage counts (6, 4, 3) apply directly: 6 × 4 × 3 = 72. No permutation or combination node is needed.'
										}
									],
									decisionPath: [
										{
											step: 1,
											recognitionQuestion:
												'Does one complete outcome require completing all these choices in succession?',
											chosenOption:
												'Yes — independent fixed stage counts apply directly (terminal multiplication)',
											supportingCondition: '6 shirts, 4 pants, 3 coats; any combination allowed.'
										}
									],
									coverageStatus: 'represented',
									coverageExplanation:
										'Direct terminal multiplication path represents Exercise 5.1 Q1 completely.',
									missingElements: [],
									proposalAction: 'no_change',
									proposedChangesSummary: 'No change needed.',
									proposedPlacement: null
								})
							}
						}
					]
				}),
				{ status: 200 }
			);

		const report = await classifyQuestionWithAi({
			question: q1,
			model,
			provider: 'openrouter',
			existingReports: [],
			fetchImpl: mockFetch
		});

		expect(report.questionId).toBe('MM-G12-CH05-EX5.1-Q1');
		expect(report.coverageStatus).toBe('represented');
		expect(report.proposalAction).toBe('no_change');
		expect(report.unknownNodeIds).toEqual([]);
		expect(report.appliedNodes).toHaveLength(1);
		expect(report.appliedNodes[0]?.nodeId).toBe('COUNT-PRINCIPLE-MULTIPLICATION');
		expect(report.humanReview.state).toBe('pending_review');

		const derivedRefs = deriveProblemRefs([report]);
		expect(derivedRefs['COUNT-PRINCIPLE-MULTIPLICATION']?.[0]?.questionId).toBe(
			'MM-G12-CH05-EX5.1-Q1'
		);
	});

	it('flags unknown node IDs returned by AI and never treats them as valid references', async () => {
		process.env.OPENROUTER_API_KEY = 'test-key';
		const model = createInitialReasoningModel();

		const mockFetch: typeof fetch = async () =>
			new Response(
				JSON.stringify({
					choices: [
						{
							message: {
								content: JSON.stringify({
									extractedConditions: [
										{
											statement: 'Test condition',
											kind: 'stated_fact',
											sourceEvidence: 'p.143'
										}
									],
									appliedNodes: [
										{
											nodeId: 'INVENTED-HALLUCINATED-NODE',
											kind: 'method',
											justification: 'Hallucinated node'
										}
									],
									decisionPath: [
										{
											step: 1,
											recognitionQuestion: 'Q',
											chosenOption: 'A',
											supportingCondition: 'S'
										}
									],
									coverageStatus: 'partly_represented',
									coverageExplanation: 'Partial',
									missingElements: ['Missing node'],
									proposalAction: 'add',
									proposedChangesSummary: 'Propose new node',
									proposedPlacement: 'Under principle'
								})
							}
						}
					]
				}),
				{ status: 200 }
			);

		const report = await classifyQuestionWithAi({
			question: q1,
			model,
			provider: 'openrouter',
			existingReports: [],
			fetchImpl: mockFetch
		});

		expect(report.unknownNodeIds).toEqual(['INVENTED-HALLUCINATED-NODE']);
		expect(report.appliedNodes[0]?.isUnknownNodeId).toBe(true);
		expect(deriveProblemRefs([report])['INVENTED-HALLUCINATED-NODE']).toBeUndefined();
	});

	it('throws ClassificationProviderError on provider HTTP 429 or malformed JSON', async () => {
		process.env.OPENROUTER_API_KEY = 'test-key';
		const model = createInitialReasoningModel();

		const rateLimited: typeof fetch = async () => new Response('Too many requests', { status: 429 });
		await expect(
			classifyQuestionWithAi({
				question: q1,
				model,
				provider: 'openrouter',
				existingReports: [],
				fetchImpl: rateLimited
			})
		).rejects.toBeInstanceOf(ClassificationProviderError);

		const malformed: typeof fetch = async () =>
			new Response(JSON.stringify({ choices: [{ message: { content: 'not valid json' } }] }), {
				status: 200
			});
		await expect(
			classifyQuestionWithAi({
				question: q1,
				model,
				provider: 'openrouter',
				existingReports: [],
				fetchImpl: malformed
			})
		).rejects.toMatchObject({ code: 'INVALID_RESPONSE_SCHEMA' });
	});

	it('blocks unauthorized global approval by a teacher and rejects stale base-version proposals', () => {
		const model = createInitialReasoningModel();
		const globalProposal: ModelChangeProposal = {
			id: 'prop-global',
			baseModelVersion: '1.0.0',
			targetScope: 'global_shared',
			action: 'revise',
			targetNodeId: 'COUNT-PRINCIPLE-MULTIPLICATION',
			title: 'Global edit',
			rationale: 'Evidence-backed global update',
			sourceLocator: q1.sourceLocator,
			diffSummary: 'Edit global node',
			proposedNodePatch: {},
			status: 'pending_review',
			createdBy: 'teacher-1',
			createdAt: new Date().toISOString(),
			reviewedBy: null,
			reviewerComment: '',
			reviewedAt: null,
			publishedModelVersion: null
		};

		const unauthorized = reviewProposal({
			proposal: globalProposal,
			currentModel: model,
			reports: [],
			actorId: 'teacher-1',
			actorRole: 'teacher',
			decision: 'approve',
			comment: 'Trying to approve globally'
		});
		expect(unauthorized.ok).toBe(false);
		if (!unauthorized.ok) expect(unauthorized.code).toBe('UNAUTHORIZED');

		const staleProposal: ModelChangeProposal = {
			...globalProposal,
			id: 'prop-stale',
			targetScope: 'classroom_draft',
			baseModelVersion: '0.9.0'
		};
		const stale = reviewProposal({
			proposal: staleProposal,
			currentModel: model,
			reports: [],
			actorId: 'teacher-1',
			actorRole: 'teacher',
			decision: 'approve',
			comment: 'Approving stale version'
		});
		expect(stale.ok).toBe(false);
		if (!stale.ok) expect(stale.code).toBe('STALE_VERSION');
	});

	it('queues rechecks for direct references, dependent decision paths, and newly covered branches', () => {
		const model = createInitialReasoningModel();
		const directReport: ClassificationReport = {
			id: 'rep-1',
			questionId: 'Q-DIRECT',
			questionRevision: 'r1',
			sourceLocator: q1.sourceLocator,
			modelVersion: '1.0.0',
			provenance: {
				origin: 'manually_verified',
				provider: null,
				modelId: null,
				generatedAt: new Date().toISOString()
			},
			extractedConditions: [],
			appliedNodes: [
				{
					nodeId: 'COUNT-CONDITION-ORDER',
					nodeRevision: 'r1',
					kind: 'condition',
					justification: 'Uses order check',
					isUnknownNodeId: false
				}
			],
			decisionPath: [],
			coverageStatus: 'represented',
			coverageExplanation: 'Covered',
			missingElements: [],
			proposalAction: 'no_change',
			proposedChangesSummary: 'No change needed.',
			proposedPlacement: null,
			unverifiableSourceFlags: [],
			unknownNodeIds: [],
			impactAndRecheck: {
				directlyAffectedQuestionIds: [],
				dependentPathNodeIds: [],
				requiresRegressionPass: false
			},
			humanReview: { state: 'verified', reviewerId: 't1', reviewerComment: '', reviewedAt: null },
			isOutOfDate: false
		};

		const dependentReport: ClassificationReport = {
			...directReport,
			id: 'rep-2',
			questionId: 'Q-DEPENDENT',
			appliedNodes: [
				{
					nodeId: 'COUNT-PRINCIPLE-MULTIPLICATION', // points to COUNT-CONDITION-ORDER
					nodeRevision: 'r1',
					kind: 'principle',
					justification: 'Dependent path',
					isUnknownNodeId: false
				}
			]
		};

		const partialReport: ClassificationReport = {
			...directReport,
			id: 'rep-3',
			questionId: 'Q-NEW-BRANCH',
			appliedNodes: [],
			coverageStatus: 'partly_represented'
		};

		const addProposal: ModelChangeProposal = {
			id: 'prop-add',
			baseModelVersion: '1.0.0',
			targetScope: 'classroom_draft',
			action: 'add',
			targetNodeId: 'COUNT-CONDITION-ORDER',
			title: 'Add branch',
			rationale: 'Test recheck',
			sourceLocator: q1.sourceLocator,
			diffSummary: 'Add branch',
			proposedNodePatch: {},
			status: 'pending_review',
			createdBy: 't1',
			createdAt: new Date().toISOString(),
			reviewedBy: null,
			reviewerComment: '',
			reviewedAt: null,
			publishedModelVersion: null
		};

		const queue = computeRecheckQueue({
			proposal: addProposal,
			newModel: model,
			reports: [directReport, dependentReport, partialReport]
		});

		expect(queue.find((q) => q.questionId === 'Q-DIRECT')?.reason).toBe('direct_node_reference');
		expect(queue.find((q) => q.questionId === 'Q-DEPENDENT')?.reason).toBe(
			'dependent_decision_path'
		);
		expect(queue.find((q) => q.questionId === 'Q-NEW-BRANCH')?.reason).toBe(
			'newly_covered_branch'
		);
	});
});
