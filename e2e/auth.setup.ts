import { expect, test as setup } from '@playwright/test';

setup('sign in', async ({ page }) => {
	await page.goto('/login');
	await page.getByRole('button', { name: 'Sign in as Alex' }).click();
	await expect(page.getByRole('link', { name: /1 Plan/i })).toBeVisible({ timeout: 30_000 });
	await page.context().storageState({ path: 'e2e/.auth/user.json' });
});
