import { z } from 'zod';

export const uploadedMcqOptionSchema = z.object({
	key: z.string().trim().min(1).max(4),
	text: z.string().trim().min(1).max(1000),
	diagnosticNote: z.string().trim().max(400).nullable().optional()
});

export const uploadedMcqSchema = z
	.object({
		stem: z.string().trim().min(3, 'Question stem must be at least 3 characters.').max(3000),
		options: z.array(uploadedMcqOptionSchema).min(2, 'At least 2 options are required.').max(6),
		correctOptionKey: z.string().trim().min(1).max(4),
		explanation: z.string().trim().max(3000).optional().default(''),
		difficulty: z
			.enum(['EASY', 'MEDIUM', 'HARD', 'CHALLENGE', 'foundational', 'intermediate', 'advanced', 'mastery'])
			.optional()
			.default('MEDIUM'),
		points: z.coerce.number().positive().max(100).optional().default(1)
	})
	.superRefine((val, ctx) => {
		const normalizedCorrect = val.correctOptionKey.toUpperCase();
		const matching = val.options.filter((o) => o.key.toUpperCase() === normalizedCorrect);
		if (matching.length !== 1) {
			ctx.addIssue({
				code: z.ZodIssueCode.custom,
				message: `Question "${val.stem.slice(0, 40)}" must have exactly one option matching correctOptionKey "${val.correctOptionKey}".`
			});
		}
	});

export type UploadedMcq = z.infer<typeof uploadedMcqSchema>;

export function mapDifficultyToCanonical(
	diff: UploadedMcq['difficulty']
): 'foundational' | 'intermediate' | 'advanced' | 'mastery' {
	switch (diff) {
		case 'EASY':
		case 'foundational':
			return 'foundational';
		case 'HARD':
		case 'advanced':
			return 'advanced';
		case 'CHALLENGE':
		case 'mastery':
			return 'mastery';
		default:
			return 'intermediate';
	}
}

/**
 * RFC-4180 compatible CSV line parser (supports quoted fields and escaped "" quotes).
 */
function parseCsvRows(input: string): string[][] {
	const rows: string[][] = [];
	let currentRow: string[] = [];
	let currentField = '';
	let inQuotes = false;

	const text = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

	for (let i = 0; i < text.length; i++) {
		const ch = text[i]!;
		if (inQuotes) {
			if (ch === '"' && text[i + 1] === '"') {
				currentField += '"';
				i++;
			} else if (ch === '"') {
				inQuotes = false;
			} else {
				currentField += ch;
			}
		} else if (ch === '"') {
			inQuotes = true;
		} else if (ch === ',') {
			currentRow.push(currentField.trim());
			currentField = '';
		} else if (ch === '\n') {
			currentRow.push(currentField.trim());
			if (currentRow.some((cell) => cell.length > 0)) {
				rows.push(currentRow);
			}
			currentRow = [];
			currentField = '';
		} else {
			currentField += ch;
		}
	}

	if (currentField.length > 0 || currentRow.length > 0) {
		currentRow.push(currentField.trim());
		if (currentRow.some((cell) => cell.length > 0)) {
			rows.push(currentRow);
		}
	}

	return rows;
}

/**
 * Parses bulk MCQs from either JSON or CSV text and validates every question against
 * the Student Application's single-answer scoring contract (mcq_single, >=2 options,
 * exactly 1 correct option, positive points).
 */
export function parseBulkMcqs(
	rawText: string,
	format: 'auto' | 'csv' | 'json' = 'auto'
): { questions: UploadedMcq[]; errors: string[] } {
	const trimmed = rawText.trim();
	if (!trimmed) {
		return { questions: [], errors: ['Upload content is empty.'] };
	}

	const detected =
		format === 'auto'
			? trimmed.startsWith('[') || trimmed.startsWith('{')
				? 'json'
				: 'csv'
			: format;

	const rawItems: unknown[] = [];

	if (detected === 'json') {
		try {
			const parsed = JSON.parse(trimmed) as unknown;
			if (Array.isArray(parsed)) {
				rawItems.push(...parsed);
			} else if (
				parsed &&
				typeof parsed === 'object' &&
				'questions' in parsed &&
				Array.isArray((parsed as { questions: unknown[] }).questions)
			) {
				rawItems.push(...(parsed as { questions: unknown[] }).questions);
			} else {
				return {
					questions: [],
					errors: ['JSON must be an array of MCQs or an object with a "questions" array.']
				};
			}
		} catch {
			return { questions: [], errors: ['Invalid JSON syntax.'] };
		}
	} else {
		const rows = parseCsvRows(trimmed);
		if (rows.length < 2) {
			return {
				questions: [],
				errors: ['CSV must include a header row and at least one MCQ row.']
			};
		}

		const headers = rows[0]!.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
		const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));

		const stemIdx = idx(['stem', 'question', 'prompt', 'promptmarkdown']);
		const aIdx = idx(['optiona', 'a']);
		const bIdx = idx(['optionb', 'b']);
		const cIdx = idx(['optionc', 'c']);
		const dIdx = idx(['optiond', 'd']);
		const correctIdx = idx(['correctoptionkey', 'correct', 'answer', 'correctoption']);
		const expIdx = idx(['explanation', 'solution', 'solutionmarkdown']);
		const diffIdx = idx(['difficulty', 'level']);
		const ptsIdx = idx(['points', 'score']);
		const noteAIdx = idx(['notea', 'feedbacka']);
		const noteBIdx = idx(['noteb', 'feedbackb']);
		const noteCIdx = idx(['notec', 'feedbackc']);
		const noteDIdx = idx(['noted', 'feedbackd']);

		if (stemIdx === -1 || aIdx === -1 || bIdx === -1 || correctIdx === -1) {
			return {
				questions: [],
				errors: [
					'CSV header must include at least: stem, optionA, optionB, correctOptionKey (optional: optionC, optionD, explanation, difficulty, points).'
				]
			};
		}

		for (let r = 1; r < rows.length; r++) {
			const row = rows[r]!;
			const options = [
				{ key: 'A', text: row[aIdx] ?? '', diagnosticNote: noteAIdx >= 0 ? row[noteAIdx] || null : null },
				{ key: 'B', text: row[bIdx] ?? '', diagnosticNote: noteBIdx >= 0 ? row[noteBIdx] || null : null },
				{
					key: 'C',
					text: cIdx >= 0 ? (row[cIdx] ?? '') : '',
					diagnosticNote: noteCIdx >= 0 ? row[noteCIdx] || null : null
				},
				{
					key: 'D',
					text: dIdx >= 0 ? (row[dIdx] ?? '') : '',
					diagnosticNote: noteDIdx >= 0 ? row[noteDIdx] || null : null
				}
			].filter((o) => o.text.length > 0);

			rawItems.push({
				stem: row[stemIdx] ?? '',
				options,
				correctOptionKey: (row[correctIdx] ?? '').toUpperCase(),
				explanation: expIdx >= 0 ? (row[expIdx] ?? '') : '',
				difficulty: diffIdx >= 0 && row[diffIdx] ? row[diffIdx] : 'MEDIUM',
				points: ptsIdx >= 0 && row[ptsIdx] ? Number(row[ptsIdx]) : 1
			});
		}
	}

	if (rawItems.length > 300) {
		return {
			questions: [],
			errors: ['A single assessment cannot exceed 300 questions (student app limit).']
		};
	}

	const questions: UploadedMcq[] = [];
	const errors: string[] = [];

	rawItems.forEach((item, index) => {
		const validated = uploadedMcqSchema.safeParse(item);
		if (!validated.success) {
			const msg = validated.error.issues[0]?.message ?? 'Invalid MCQ format.';
			errors.push(`Row ${index + 1}: ${msg}`);
		} else {
			questions.push({
				...validated.data,
				correctOptionKey: validated.data.correctOptionKey.toUpperCase(),
				options: validated.data.options.map((o) => ({
					...o,
					key: o.key.toUpperCase()
				}))
			});
		}
	});

	return { questions, errors };
}

export const SAMPLE_MCQ_CSV = `stem,optionA,optionB,optionC,optionD,correctOptionKey,explanation,difficulty,points
"Solve 2x + 4 = 10",x = 3,x = 7,x = 5,x = 2,A,"Subtract 4 from both sides to get 2x = 6, then divide by 2.",EASY,1
"What is the slope of y = -3x + 5?",5,-3,3,-5,B,"In y = mx + b, m is the slope (-3).",MEDIUM,1`;
