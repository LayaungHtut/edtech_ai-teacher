import { describe, expect, it } from 'vitest';
import { parseBulkMcqs, SAMPLE_MCQ_CSV } from './mcq-upload';

describe('Bulk MCQ Upload & Student Alignment Validator', () => {
	it('parses valid CSV MCQs including quoted commas and enforces single correct answer', () => {
		const result = parseBulkMcqs(SAMPLE_MCQ_CSV, 'csv');
		expect(result.errors).toEqual([]);
		expect(result.questions).toHaveLength(2);
		expect(result.questions[0]?.correctOptionKey).toBe('A');
		expect(result.questions[0]?.options).toHaveLength(4);
		expect(result.questions[1]?.correctOptionKey).toBe('B');
	});

	it('parses valid JSON MCQ arrays', () => {
		const json = JSON.stringify([
			{
				stem: 'Which operation is the inverse of addition?',
				options: [
					{ key: 'A', text: 'Subtraction' },
					{ key: 'B', text: 'Multiplication' }
				],
				correctOptionKey: 'A',
				explanation: 'Subtraction undoes addition.',
				difficulty: 'EASY',
				points: 2
			}
		]);
		const result = parseBulkMcqs(json, 'json');
		expect(result.errors).toEqual([]);
		expect(result.questions).toHaveLength(1);
		expect(result.questions[0]?.points).toBe(2);
	});

	it('rejects MCQs whose correctOptionKey does not match any provided option', () => {
		const badCsv = `stem,optionA,optionB,correctOptionKey\n"2 + 2 = ?",3,4,D`;
		const result = parseBulkMcqs(badCsv, 'csv');
		expect(result.questions).toHaveLength(0);
		expect(result.errors[0]).toContain('exactly one option matching correctOptionKey');
	});
});
