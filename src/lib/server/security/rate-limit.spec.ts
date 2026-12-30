import { beforeEach, describe, expect, it } from 'vitest';
import { checkRateLimit, resetRateLimiterForTests } from './rate-limit';

describe('Rate Limiter', () => {
	beforeEach(() => {
		resetRateLimiterForTests();
	});

	it('blocks requests once the window limit is exceeded and resets after window expires', () => {
		const t0 = 1_000_000;
		expect(checkRateLimit('login:ip', 2, 60_000, t0).allowed).toBe(true);
		expect(checkRateLimit('login:ip', 2, 60_000, t0 + 1000).allowed).toBe(true);

		const blocked = checkRateLimit('login:ip', 2, 60_000, t0 + 2000);
		expect(blocked.allowed).toBe(false);
		expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

		const afterReset = checkRateLimit('login:ip', 2, 60_000, t0 + 61_000);
		expect(afterReset.allowed).toBe(true);
	});
});
