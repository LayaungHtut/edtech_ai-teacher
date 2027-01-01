import { createHash } from 'node:crypto';

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // PK\x03\x04 (DOCX)
const MAX_SOURCE_BYTES = 25 * 1024 * 1024; // 25 MB

export interface ValidatedSourceUpload {
	fileName: string;
	fileExtension: 'pdf' | 'docx' | 'txt';
	mimeType: string;
	sizeBytes: number;
	sha256Checksum: string;
}

/**
 * Server-side validation of uploaded chapter source/lecture documents.
 * Validates extension, MIME type, size limit (<= 25 MB), and magic bytes (%PDF- for PDFs, PK for DOCX).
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
	const isDocx = lower.endsWith('.docx');
	const isTxt = lower.endsWith('.txt');

	if (!isPdf && !isDocx && !isTxt) {
		return {
			valid: false,
			error: 'Only PDF (.pdf), Word (.docx), or plain text (.txt) lecture files are permitted.'
		};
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

	if (isDocx) {
		const header = Buffer.from(params.bytes.subarray(0, 4));
		if (header.length < 4 || !header.equals(ZIP_MAGIC)) {
			return { valid: false, error: 'File failed DOCX magic-byte verification (ZIP header missing).' };
		}
	}

	const sha256Checksum = createHash('sha256').update(params.bytes).digest('hex');

	return {
		valid: true,
		data: {
			fileName: cleanName,
			fileExtension: isPdf ? 'pdf' : isDocx ? 'docx' : 'txt',
			mimeType: isPdf
				? 'application/pdf'
				: isDocx
					? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
					: 'text/plain',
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
