import { describe, expect, it } from 'vitest';
import { validateImportBundle } from './import-schema.ts';

describe('validateImportBundle', () => {
	it('accepts valid recipes and strips disallowed image URLs', () => {
		const res = validateImportBundle({
			recipes: [
				{
					name: 'Bean Chilli',
					imageUrl: 'https://evil.example/a.jpg',
					ingredients: [
						{
							rawLine: '1 tin beans',
							itemKey: 'beans',
							name: 'Beans',
							qty: 1,
							unit: 'tin',
							group: 'cupboard'
						}
					]
				},
				{
					name: 'Good Image Soup',
					imageUrl: 'https://media.cookbookmanager.com/abc/123.jpg',
					ingredients: []
				}
			]
		});
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		expect(res.bundle.recipes[0].imageUrl).toBeNull();
		expect(res.bundle.recipes[1].imageUrl).toBe('https://media.cookbookmanager.com/abc/123.jpg');
	});

	it('rejects missing recipes array', () => {
		const res = validateImportBundle({});
		expect(res.ok).toBe(false);
	});
});
