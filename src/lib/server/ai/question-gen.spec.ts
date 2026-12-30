import { afterEach, describe, expect, it } from 'vitest';
import { AiProviderError, generateDraftQuestions, type AiGenerateRequest } from './question-gen';

const sampleRequest: AiGenerateRequest = {
	assessmentId: '11111111-1111-4111-8111-111111111111',
	curriculumName: 'National Math',
	subjectName: 'Algebra',
	chapterTitle: 'Quadratics',
	topicTitle: 'Factoring',
	conceptId: '22222222-2222-4222-8222-222222222222',
	conceptTitle: 'Solving Quadratic Equations',
	difficulty: 'MEDIUM',
	questionType: 'DIAGNOSTIC',
	count: 1,
	learningObjective: 'Factor monic quadratics accurately',
	misconceptionFocus: 'Sign errors when factoring',
	provider: 'openrouter'
};

describe('AI-Assisted Question Generation', () => {
	const originalKey = process.env.OPENROUTER_API_KEY;

	afterEach(() => {
		if (originalKey === undefined) {
			delete process.env.OPENROUTER_API_KEY;
		} else {
			process.env.OPENROUTER_API_KEY = originalKey;
		}
	});

	it('fails cleanly when provider API key is missing', async () => {
		delete process.env.OPENROUTER_API_KEY;
		await expect(generateDraftQuestions(sampleRequest)).rejects.toMatchObject({
			code: 'MISSING_API_KEY'
		});
	});

	it('rejects unverified providers such as UnoRouter', async () => {
		await expect(
			generateDraftQuestions({ ...sampleRequest, provider: 'unorouter' as never })
		).rejects.toMatchObject({
			code: 'UNSUPPORTED_PROVIDER'
		});
	});

	it('always marks AI-generated questions as UNAPPROVED drafts requiring teacher approval', async () => {
		process.env.OPENROUTER_API_KEY = 'test-key';
		const mockFetch: typeof fetch = async () =>
			new Response(
				JSON.stringify({
					choices: [
						{
							message: {
								content: JSON.stringify({
									questions: [
										{
											stem: 'Solve x^2 - 5x + 6 = 0.',
											options: [
												{ key: 'A', text: 'x = 2 or x = 3', diagnosticNote: null },
												{
													key: 'B',
													text: 'x = -2 or x = -3',
													diagnosticNote: 'Possible evidence of sign inversion when factoring.'
												}
											],
											correctOptionKey: 'A',
											explanation: '(x - 2)(x - 3) = 0 gives x = 2 or x = 3.',
											learningObjective: 'Factor monic quadratics accurately'
										}
									]
								})
							}
						}
					]
				}),
				{ status: 200 }
			);

		const drafts = await generateDraftQuestions(sampleRequest, mockFetch);
		expect(drafts.length).toBe(1);
		expect(drafts[0]?.aiGenerated).toBe(true);
		expect(drafts[0]?.teacherApproved).toBe(false);
	});

	it('handles provider 429 rate limits and malformed JSON gracefully', async () => {
		process.env.OPENROUTER_API_KEY = 'test-key';

		const rateLimitFetch: typeof fetch = async () => new Response('Rate limited', { status: 429 });
		await expect(generateDraftQuestions(sampleRequest, rateLimitFetch)).rejects.toBeInstanceOf(
			AiProviderError
		);

		const badJsonFetch: typeof fetch = async () =>
			new Response(JSON.stringify({ choices: [{ message: { content: 'not-json' } }] }), {
				status: 200
			});
		await expect(generateDraftQuestions(sampleRequest, badJsonFetch)).rejects.toMatchObject({
			code: 'INVALID_RESPONSE_SCHEMA'
		});
	});
});
