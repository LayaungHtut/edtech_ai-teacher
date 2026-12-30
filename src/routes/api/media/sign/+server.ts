import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { cloudinarySignRequestSchema } from '#lib/schemas';
import { requireTeacher } from '#lib/server/auth/guards';
import { createCloudinaryUploadSignature } from '#lib/server/media/cloudinary';
import { checkRateLimit } from '#lib/server/security/rate-limit';

export const POST: RequestHandler = async ({ locals, request }) => {
	const teacher = requireTeacher(locals, { isApi: true });

	const rate = checkRateLimit(`media-sign:${teacher.id}`, 30, 10 * 60 * 1000);
	if (!rate.allowed) {
		return json(
			{ error: `Upload signature rate limit exceeded. Retry in ${rate.retryAfterSeconds}s.` },
			{ status: 429 }
		);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const parsed = cloudinarySignRequestSchema.safeParse(body);
	if (!parsed.success) {
		return json({ error: 'Invalid media upload metadata.' }, { status: 400 });
	}

	try {
		const signed = createCloudinaryUploadSignature({
			teacherId: teacher.id,
			mimeType: parsed.data.mimeType,
			fileSizeBytes: parsed.data.fileSizeBytes
		});
		return json(signed);
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Unable to sign upload request.';
		return json({ error: message }, { status: 400 });
	}
};
