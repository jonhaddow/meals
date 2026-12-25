import { expect, test } from '@playwright/test';
import { open } from './helpers.ts';

test('icons, manifest, and login screen load cleanly', async ({ request, browser }) => {
	for (const path of [
		'/favicon-32.png',
		'/favicon.ico',
		'/apple-touch-icon.png',
		'/icon-192.png',
		'/icon-512.png',
		'/manifest.webmanifest'
	]) {
		const res = await request.get(path);
		expect(res.status(), path).toBe(200);
	}

	const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
	const page = await ctx.newPage();
	await page.goto('/login');
	await expect(page.getByRole('heading', { name: 'Meals' })).toBeVisible();
	await expect(page.getByRole('link', { name: /Sign in with Google/i })).toBeVisible();
	await ctx.close();
});

test('HTML and JSON responses set Cache-Control: no-store', async ({ request }) => {
	const htmlRes = await request.get('/check');
	expect(htmlRes.status()).toBe(200);
	expect(htmlRes.headers()['cache-control']).toBe('no-store');

	const dataRes = await request.get('/check/__data.json');
	expect(dataRes.status()).toBe(200);
	expect(dataRes.headers()['cache-control']).toBe('no-store');

	const apiRes = await request.post('/api/import', {
		headers: { 'content-type': 'application/json' },
		data: {}
	});
	expect(apiRes.headers()['content-type']).toContain('application/json');
	expect(apiRes.headers()['cache-control']).toBe('no-store');
});

test('optimistic check toggle updates immediately and rolls back on failure', async ({ page }) => {
	await open(page, '/');
	await page.getByRole('button', { name: 'Add meal for Thu' }).click();
	await page
		.getByRole('dialog')
		.getByRole('button', { name: /Tomato Pasta/i })
		.click();

	await page.getByRole('link', { name: /2 Check/i }).click();
	await expect(page).toHaveURL(/\/check/);
	const pastaBtn = page.getByRole('button', { name: /^Pasta\b/i });
	await expect(pastaBtn).toBeVisible();

	// Hold the POST request, verify immediate optimistic update, then fail it and verify rollback
	let release!: () => void;
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route('**/check?/toggleHave*', async (route) => {
		await gate;
		await route.fulfill({ status: 500, body: 'boom' });
	});

	await pastaBtn.click();
	await expect(pastaBtn).toHaveAttribute('aria-pressed', 'true');

	release();
	await expect(pastaBtn).toHaveAttribute('aria-pressed', 'false');
	await expect(page.getByText('Could not save change.')).toBeVisible();
});

test('phone layout has no horizontal overflow and inputs prevent iOS zoom', async ({ page }) => {
	for (const path of ['/', '/check', '/shop', '/recipes']) {
		await open(page, path);
		const result = await page.evaluate(() => {
			const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
			const smallInputs = [...document.querySelectorAll('input[type="text"], input[type="search"]')]
				.map((el) => Number.parseFloat(getComputedStyle(el).fontSize))
				.filter((size) => size < 16);
			return { overflow, smallInputs };
		});
		expect(result.overflow, path).toBe(false);
		expect(result.smallInputs, `${path} input font sizes`).toEqual([]);
	}
});
