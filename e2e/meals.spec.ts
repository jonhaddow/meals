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

	// Add an app-defined simple meal (Burgers) to Wed as a kids meal and a free-text Takeaway note to Thu
	await page.getByRole('button', { name: 'Add meal for Wed' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('button', { name: 'Kids meal' }).click();
	await dialog.getByRole('button', { name: /Burgers/i }).click();
	await expect(page.getByText('Kids: Burgers')).toBeVisible();

	await page.getByRole('button', { name: 'Add meal for Thu' }).click();
	const thuDialog = page.getByRole('dialog');
	await thuDialog.getByPlaceholder('e.g. Takeaway, dinner out').fill('Takeaway');
	await thuDialog.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(page.getByText('Takeaway', { exact: true })).toBeVisible();

	// Move to Check — combined garlic should be 4 cloves, Burgers expands to Chips/Burger rolls/Beans, Takeaway skipped
	await page.getByRole('link', { name: /2 Check/i }).click();
	await expect(page.getByText('4 cloves')).toBeVisible();
	await expect(page.getByText('2 tins')).toBeVisible();
	await expect(page.getByRole('button', { name: /^Chips\b/i })).toBeVisible();
	await expect(page.getByRole('button', { name: /^Burger rolls\b/i })).toBeVisible();
	await expect(page.getByRole('button', { name: /^Beans\b/i })).toBeVisible();
	await expect(page.getByText('Takeaway')).toHaveCount(0);

	// Weekly staples start unticked (have=false); tick Olive oil and Salt & pepper as have, leave Eggs needed
	const eggsBtn = page.getByRole('button', { name: /^Eggs\b/i });
	await expect(eggsBtn).toHaveAttribute('aria-pressed', 'false');
	await page.getByRole('button', { name: /^Olive oil\b/i }).click();
	await expect(page.getByRole('button', { name: /^Olive oil\b/i })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await page.getByRole('button', { name: /^Salt & pepper\b/i }).click();
	await expect(page.getByRole('button', { name: /^Salt & pepper\b/i })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Add a new weekly staple (starts unticked)
	await page.getByPlaceholder('Add staple (e.g. milk, eggs)').fill('Bread');
	await page.getByRole('button', { name: 'Add staple' }).click();
	await expect(page.getByRole('button', { name: /^Bread\b/i })).toHaveAttribute(
		'aria-pressed',
		'false'
	);

	// Mark Garlic as have (optimistic!)
	await page.getByRole('button', { name: /^Garlic\b/i }).click();
	await expect(page.getByRole('button', { name: /^Garlic\b/i })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Add an extra item
	await page.getByPlaceholder('Add extra (e.g. milk, bread)').fill('Milk');
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(page.getByText('Milk', { exact: true })).toBeVisible();

	// Move to Shop — Garlic, Salt & pepper, and Olive oil (marked have) must be absent;
	// Aubergine, Chips, Burger rolls, Beans, Eggs, Bread (unticked staples), and Milk must be present.
	await page.getByRole('link', { name: /3 Shop/i }).click();
	await expect(page).toHaveURL(/\/shop/);
	await expect(page.getByText('Garlic')).toHaveCount(0);
	await expect(page.getByText('Salt & pepper')).toHaveCount(0);
	await expect(page.getByText('Olive oil')).toHaveCount(0);
	await expect(page.getByText('Takeaway')).toHaveCount(0);
	await expect(page.getByText('Aubergine')).toBeVisible();
	await expect(page.getByText('Chips')).toBeVisible();
	await expect(page.getByText('Burger rolls')).toBeVisible();
	await expect(page.getByText('Beans')).toBeVisible();
	await expect(page.getByText('Eggs')).toBeVisible();
	await expect(page.getByText('Bread')).toBeVisible();
	await expect(page.getByText('Milk', { exact: true })).toBeVisible();

	// Tick Aubergine off
	await page.getByRole('button', { name: /Aubergine/i }).click();
	await expect(page.getByRole('button', { name: /Aubergine/i })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
});
