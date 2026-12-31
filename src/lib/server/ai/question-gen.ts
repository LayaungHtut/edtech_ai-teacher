import * as privateEnv from '$app/env/private';
import {
	aiGeneratedBatchSchema,
	type aiGenerateQuestionsRequestSchema
} from '#lib/schemas';
import type { z } from 'zod';

const env = privateEnv as Record<string, string | undefined>;

export type AiGenerateRequest = z.infer<typeof aiGenerateQuestionsRequestSchema>;

export interface GeneratedQuestionDraft {
	stem: string;
	options: { key: string; text: string; diagnosticNote?: string | null }[];
	correctOptionKey: string;
	explanation: string;
	learningObjective: string;
	aiGenerated: true;
	aiProvider: 'openrouter' | 'groq';
	teacherApproved: false;
}

export class AiProviderError extends Error {
	constructor(
		message: string,
		public readonly code:
			| 'MISSING_API_KEY'
			| 'UNSUPPORTED_PROVIDER'
			| 'PROVIDER_HTTP_ERROR'
			| 'PROVIDER_TIMEOUT'
			| 'INVALID_RESPONSE_SCHEMA',
		public readonly status: number = 502
	) {
		super(message);
		this.name = 'AiProviderError';
	}
}

function buildPrompt(req: AiGenerateRequest): string {
	return [
		'You are an educational assessment authoring assistant helping a teacher draft curriculum-aligned questions.',
		'Return ONLY valid JSON matching: {"questions":[{"stem":"...","options":[{"key":"A","text":"...","diagnosticNote":"possible misconception evidence or null"}],"correctOptionKey":"A","explanation":"...","learningObjective":"..."}]}',
		'Rules:',
		'- Do not assert a distractor is proof of a misconception; frame diagnosticNote as possible evidence.',
		'- Ensure exactly one option matches correctOptionKey.',
		`- Generate exactly ${req.count} ${req.questionType} question(s) at ${req.difficulty} difficulty.`,
		`- Curriculum: ${req.curriculumName} | Subject: ${req.subjectName}`,
		`- Chapter: ${req.chapterTitle} | Topic: ${req.topicTitle} | Concept: ${req.conceptTitle}`,
		`- Learning Objective: ${req.learningObjective}`,
		req.misconceptionFocus ? `- Misconception Focus: ${req.misconceptionFocus}` : ''
	]
		.filter(Boolean)
		.join('\n');
}

function getProviderConfig(provider: string): {
	url: string;
	apiKey: string;
	model: string;
	extraHeaders: Record<string, string>;
} {
	if (provider === 'openrouter') {
		const apiKey = process.env.OPENROUTER_API_KEY || env.OPENROUTER_API_KEY;
		if (!apiKey) {
			throw new AiProviderError(
				'OpenRouter API key is not configured on the server.',
				'MISSING_API_KEY',
				503
			);
		}
		const baseUrl = (
			process.env.OPENROUTER_BASE_URL ||
			env.OPENROUTER_BASE_URL ||
			'https://openrouter.ai/api/v1'
		).replace(/\/$/, '');
		return {
			url: `${baseUrl}/chat/completions`,
			apiKey,
			model:
				process.env.OPENROUTER_GENERATE_MODEL ||
				env.OPENROUTER_GENERATE_MODEL ||
				process.env.OPENROUTER_MODEL ||
				env.OPENROUTER_MODEL ||
				process.env.OPENROUTER_DEFAULT_MODEL ||
				env.OPENROUTER_DEFAULT_MODEL ||
				'openai/gpt-4o-mini',
			extraHeaders: {
				'X-Title': 'EdTech AI Teacher Application'
			}
		};
	}

	if (provider === 'groq') {
		const apiKey = process.env.GROQ_API_KEY || env.GROQ_API_KEY;
		if (!apiKey) {
			throw new AiProviderError(
				'Groq API key is not configured on the server.',
				'MISSING_API_KEY',
				503
			);
		}
		const baseUrl = (
			process.env.GROQ_BASE_URL ||
			env.GROQ_BASE_URL ||
			'https://api.groq.com/openai/v1'
		).replace(/\/$/, '');
		return {
			url: `${baseUrl}/chat/completions`,
			apiKey,
			model:
				process.env.GROQ_GENERATE_MODEL ||
				env.GROQ_GENERATE_MODEL ||
				process.env.GROQ_MODEL ||
				env.GROQ_MODEL ||
				process.env.GROQ_DEFAULT_MODEL ||
				env.GROQ_DEFAULT_MODEL ||
				'llama-3.3-70b-versatile',
			extraHeaders: {}
		};
	}

	throw new AiProviderError(
		`Provider "${provider}" is not enabled. Only verified OpenRouter and Groq providers are supported.`,
		'UNSUPPORTED_PROVIDER',
		400
	);
}

/**
 * Generates UNAPPROVED AI draft questions.
 * Teachers MUST preview, verify, edit, and explicitly approve before publishing/assigning.
 */
export async function generateDraftQuestions(
	req: AiGenerateRequest,
	fetchImpl: typeof fetch = fetch
): Promise<GeneratedQuestionDraft[]> {
	const config = getProviderConfig(req.provider);
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), 30_000);

	let response: Response;
	try {
		response = await fetchImpl(config.url, {
			method: 'POST',
			signal: controller.signal,
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${config.apiKey}`,
				...config.extraHeaders
			},
			body: JSON.stringify({
				model: config.model,
				temperature: 0.4,
				response_format: { type: 'json_object' },
				messages: [
					{
						role: 'system',
						content: 'Output strictly valid JSON without markdown fences.'
					},
					{
						role: 'user',
						content: buildPrompt(req)
					}
				]
			})
		});
	} catch (err) {
		clearTimeout(timeout);
		if (err instanceof Error && err.name === 'AbortError') {
			throw new AiProviderError('AI provider request timed out.', 'PROVIDER_TIMEOUT', 504);
		}
		throw new AiProviderError('Failed to reach AI provider.', 'PROVIDER_HTTP_ERROR', 502);
	} finally {
		clearTimeout(timeout);
	}

	if (!response.ok) {
		throw new AiProviderError(
			`AI provider returned HTTP ${response.status}.`,
			'PROVIDER_HTTP_ERROR',
			response.status === 429 ? 429 : 502
		);
	}

	let content: string | undefined;
	try {
		const payload = (await response.json()) as {
			choices?: Array<{ message?: { content?: string } }>;
		};
		content = payload.choices?.[0]?.message?.content;
	} catch {
		throw new AiProviderError('AI provider returned non-JSON payload.', 'INVALID_RESPONSE_SCHEMA');
	}

	if (!content) {
		throw new AiProviderError('AI provider returned an empty completion.', 'INVALID_RESPONSE_SCHEMA');
	}

	let parsedJson: unknown;
	try {
		parsedJson = JSON.parse(content);
	} catch {
		throw new AiProviderError(
			'AI provider completion was not valid JSON.',
			'INVALID_RESPONSE_SCHEMA'
		);
	}

	const validated = aiGeneratedBatchSchema.safeParse(parsedJson);
	if (!validated.success) {
		throw new AiProviderError(
			'AI generated questions failed strict schema validation.',
			'INVALID_RESPONSE_SCHEMA'
		);
	}

	// Enforce mandatory human-in-the-loop draft flags
	return validated.data.questions.map((q) => ({
		...q,
		aiGenerated: true,
		aiProvider: req.provider,
		teacherApproved: false
	}));
}
