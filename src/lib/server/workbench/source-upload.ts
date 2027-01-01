import { createHash } from 'node:crypto';

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
const MAX_SOURCE_BYTES = 25 * 1024 * 1024; // 25 MB

export interface ValidatedSourceUpload {
	fileName: string;
	fileExtension: 'pdf' | 'txt';
	mimeType: string;
	sizeBytes: number;
	sha256Checksum: string;
}

/**
 * Server-side validation of uploaded chapter source documents.
 * Validates extension, MIME type, size limit, and magic bytes (%PDF- for PDFs).
 * Treats uploaded bytes strictly as untrusted data.
 */
export function validateSourceUpload(params: {
	fileName: string;
	mimeType: string;
	bytes: Uint8Array;
}): { valid: true; data: ValidatedSourceUpload } | { valid: false; error: string } {
	const cleanName = params.fileName.trim();
	if (!cleanName || cleanName.length > 255 || /[<>:"/\\|?*]/.test(cleanName)) {
		return { valid: false, error: 'Invalid file name.' };
	}

	const sizeBytes = params.bytes.byteLength;
	if (sizeBytes <= 0 || sizeBytes > MAX_SOURCE_BYTES) {
		return { valid: false, error: 'File size must be between 1 byte and 25 MB.' };
	}

	const lower = cleanName.toLowerCase();
	const isPdf = lower.endsWith('.pdf');
	const isTxt = lower.endsWith('.txt');

	if (!isPdf && !isTxt) {
		return { valid: false, error: 'Only PDF (.pdf) or plain text (.txt) source files are permitted.' };
	}

	if (isPdf) {
		if (params.mimeType && params.mimeType !== 'application/pdf') {
			return { valid: false, error: 'MIME type does not match PDF file extension.' };
		}
		const header = Buffer.from(params.bytes.subarray(0, 5));
		if (header.length < 5 || !header.equals(PDF_MAGIC)) {
			return { valid: false, error: 'File failed PDF magic-byte verification (%PDF- header missing).' };
		}
	}

	const sha256Checksum = createHash('sha256').update(params.bytes).digest('hex');

	return {
		valid: true,
		data: {
			fileName: cleanName,
			fileExtension: isPdf ? 'pdf' : 'txt',
			mimeType: isPdf ? 'application/pdf' : 'text/plain',
			sizeBytes,
			sha256Checksum
		}
	};
}

/**
 * Strips answer keys and worked solutions from Student-facing active assessment payloads.
 */
export function sanitizeActiveAssessmentForStudent<
	T extends {
		id: string;
		promptMarkdown: string;
		solutionMarkdown?: string | null;
		options: Array<{
			id: string;
			label: string;
			optionMarkdown: string;
			isCorrect?: boolean;
			feedbackMarkdown?: string | null;
		}>;
	}
>(questions: T[]) {
	return questions.map((q) => ({
		id: q.id,
		promptMarkdown: q.promptMarkdown,
		options: q.options.map((o) => ({
			id: o.id,
			label: o.label,
			optionMarkdown: o.optionMarkdown
		}))
	}));
}
