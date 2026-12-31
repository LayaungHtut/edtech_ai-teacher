import { createHash } from 'node:crypto';
import * as privateEnv from '$app/env/private';

const env = privateEnv as Record<string, string | undefined>;

const ALLOWED_MIME_TYPES = new Set([
	'image/png',
	'image/jpeg',
	'image/webp',
	'image/svg+xml',
	'video/mp4',
	'application/pdf'
]);

export interface SignedUploadPayload {
	cloudName: string;
	apiKey: string;
	timestamp: number;
	folder: string;
	signature: string;
}

export function createCloudinaryUploadSignature(params: {
	teacherId: string;
	mimeType: string;
	fileSizeBytes: number;
}): SignedUploadPayload {
	if (!ALLOWED_MIME_TYPES.has(params.mimeType)) {
		throw new Error(`Unsupported file type: ${params.mimeType}`);
	}
	if (params.fileSizeBytes <= 0 || params.fileSizeBytes > 25 * 1024 * 1024) {
		throw new Error('File size must be between 1 byte and 25 MB.');
	}

	const cloudName = process.env.CLOUDINARY_CLOUD_NAME || env.CLOUDINARY_CLOUD_NAME;
	const apiKey = process.env.CLOUDINARY_API_KEY || env.CLOUDINARY_API_KEY;
	const apiSecret = process.env.CLOUDINARY_API_SECRET || env.CLOUDINARY_API_SECRET;
	const baseFolder =
		process.env.CLOUDINARY_UPLOAD_FOLDER ||
		env.CLOUDINARY_UPLOAD_FOLDER ||
		'edtech/teacher-materials';

	if (!cloudName || !apiKey || !apiSecret) {
		throw new Error('Cloudinary server credentials are not configured.');
	}

	const timestamp = Math.floor(Date.now() / 1000);
	const folder = `${baseFolder}/${params.teacherId}`;

	// Cloudinary SHA-1 signature string (alphabetically sorted params + apiSecret)
	const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
	const signature = createHash('sha1').update(toSign).digest('hex');

	return {
		cloudName,
		apiKey,
		timestamp,
		folder,
		signature
	};
}
