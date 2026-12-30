import { afterEach, describe, expect, it } from 'vitest';
import { createCloudinaryUploadSignature } from './cloudinary';

describe('Cloudinary Signed Upload Security', () => {
	const envBackup = {
		cloud: process.env.CLOUDINARY_CLOUD_NAME,
		key: process.env.CLOUDINARY_API_KEY,
		secret: process.env.CLOUDINARY_API_SECRET
	};

	afterEach(() => {
		process.env.CLOUDINARY_CLOUD_NAME = envBackup.cloud;
		process.env.CLOUDINARY_API_KEY = envBackup.key;
		process.env.CLOUDINARY_API_SECRET = envBackup.secret;
	});

	it('signs valid image uploads scoped to teacher folder', () => {
		process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
		process.env.CLOUDINARY_API_KEY = 'demo-key';
		process.env.CLOUDINARY_API_SECRET = 'super-secret';

		const signed = createCloudinaryUploadSignature({
			teacherId: 'teacher-123',
			mimeType: 'image/png',
			fileSizeBytes: 1024 * 500
		});

		expect(signed.cloudName).toBe('demo-cloud');
		expect(signed.folder).toContain('teacher-123');
		expect(signed.signature).toHaveLength(40);
	});

	it('rejects disallowed MIME types and oversized files', () => {
		process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
		process.env.CLOUDINARY_API_KEY = 'demo-key';
		process.env.CLOUDINARY_API_SECRET = 'super-secret';

		expect(() =>
			createCloudinaryUploadSignature({
				teacherId: 'teacher-123',
				mimeType: 'application/x-msdownload',
				fileSizeBytes: 1024
			})
		).toThrowError(/Unsupported file type/);

		expect(() =>
			createCloudinaryUploadSignature({
				teacherId: 'teacher-123',
				mimeType: 'image/png',
				fileSizeBytes: 30 * 1024 * 1024
			})
		).toThrowError(/File size/);
	});
});
