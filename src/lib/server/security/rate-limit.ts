interface Bucket {
	count: number;
	resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
	allowed: boolean;
	remaining: number;
	retryAfterSeconds: number;
}

export function checkRateLimit(
	key: string,
	limit: number,
	windowMs: number,
	now: number = Date.now()
): RateLimitResult {
	const current = buckets.get(key);
	if (!current || now >= current.resetAt) {
		buckets.set(key, { count: 1, resetAt: now + windowMs });
		return {
			allowed: true,
			remaining: Math.max(0, limit - 1),
			retryAfterSeconds: 0
		};
	}

	if (current.count >= limit) {
		return {
			allowed: false,
			remaining: 0,
			retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000))
		};
	}

	current.count += 1;
	return {
		allowed: true,
		remaining: Math.max(0, limit - current.count),
		retryAfterSeconds: 0
	};
}

export function resetRateLimiterForTests(): void {
	buckets.clear();
}
