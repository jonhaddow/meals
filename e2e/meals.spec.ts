import { expect, test } from '@playwright/test';
import { open } from './helpers.ts';

test('plan → check → shop flow works end to end', async ({ page }) => {
	await open(page, '/');

	// Add Tomato Pasta to Mon and Veg Curry to Tue
	await page.getByRole('button', { name: 'Add meal for Mon' }).click();
	await page.getByRole('button', { name: /Tomato Pasta/i }).click();
	await expect(page.getByText('Tomato Pasta')).toBeVisible();

	await page.getByRole('button', { name: 'Add meal for Tue' }).click();
	await page.getByRole('button', { name: /Veg Curry/i }).click();
	await expect(page.getByText('Veg Curry')).toBeVisible();

	// Add a quick kids meal to Wed
	await page.getByRole('button', { name: 'Add meal for Wed' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: 'Kids meal' }).click();
	await dialog.getByRole('button', { name: 'Fish fingers' }).click();
	await expect(page.getByText('Kids: Fish fingers')).toBeVisible();

	// Move to Check — combined garlic should be 4 cloves
	await page.getByRole('link', { name: /2 Check/i }).click();
	await expect(page.getByText('4 cloves')).toBeVisible();
	await expect(page.getByText('2 tins')).toBeVisible();

	// Mark Garlic as have (optimistic!)
	await page.getByRole('button', { name: /Garlic/i }).click();
	await expect(page.getByRole('button', { name: /Garlic/i })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Add an extra item
	await page.getByPlaceholder('Add extra (e.g. milk, bread)').fill('Milk');
	await page.getByRole('button', { name: 'Add' }).click();
	await expect(page.getByText('Milk', { exact: true })).toBeVisible();

	// Move to Shop — Garlic (marked have) and Salt & pepper (staple default) must be absent
	await page.getByRole('link', { name: /3 Shop/i }).click();
	await expect(page).toHaveURL(/\/shop/);
	await expect(page.getByText('Garlic')).toHaveCount(0);
	await expect(page.getByText('Salt & pepper')).toHaveCount(0);
	await expect(page.getByText('Aubergine')).toBeVisible();
	await expect(page.getByText('Milk', { exact: true })).toBeVisible();

	// Tick Aubergine off
	await page.getByRole('button', { name: /Aubergine/i }).click();
	await expect(page.getByRole('button', { name: /Aubergine/i })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
});
