import { describe, expect, it } from 'vitest';
import { safeEqual } from './crypto.ts';

describe('safeEqual', () => {
	it('returns true for identical strings', async () => {
		expect(await safeEqual('super-secret-token', 'super-secret-token')).toBe(true);
		expect(await safeEqual('', '')).toBe(true);
	});

	it('returns false for different strings of equal or different lengths', async () => {
		expect(await safeEqual('super-secret-token', 'super-secret-tokeX')).toBe(false);
		expect(await safeEqual('short', 'much-longer-secret')).toBe(false);
		expect(await safeEqual('secret', '')).toBe(false);
		expect(await safeEqual('café', 'cafe')).toBe(false);
	});
});
