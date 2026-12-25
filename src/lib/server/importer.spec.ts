import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { testDb } from './test-db.ts';
import { importRecipes } from './importer.ts';
import { recipe, recipeIngredient } from './db/schema.ts';

describe('importRecipes', () => {
	it('creates, skips unchanged, and preserves hidden flag on update', async () => {
		const db = await testDb();

		const first = await importRecipes(db, {
			recipes: [
				{
					name: 'Quick Soup',
					servings: '2',
					ingredients: [
						{
							rawLine: '2 carrots',
							itemKey: 'carrot',
							name: 'Carrot',
							qty: 2,
							unit: null,
							group: 'fresh'
						}
					]
				}
			]
		});
		expect(first).toEqual({ created: 1, updated: 0, unchanged: 0, total: 1 });

		const [row] = await db.select().from(recipe);
		await db.update(recipe).set({ hidden: true }).where(eq(recipe.id, row.id));

		const second = await importRecipes(db, {
			recipes: [
				{
					name: 'Quick Soup',
					servings: '2',
					ingredients: [
						{
							rawLine: '2 carrots',
							itemKey: 'carrot',
							name: 'Carrot',
							qty: 2,
							unit: null,
							group: 'fresh'
						}
					]
				}
			]
		});
		expect(second).toEqual({ created: 0, updated: 0, unchanged: 1, total: 1 });

		const third = await importRecipes(db, {
			recipes: [
				{
					name: 'Quick Soup',
					servings: '4',
					hidden: false,
					ingredients: [
						{
							rawLine: '4 carrots',
							itemKey: 'carrot',
							name: 'Carrot',
							qty: 4,
							unit: null,
							group: 'fresh'
						}
					]
				}
			]
		});
		expect(third).toEqual({ created: 0, updated: 1, unchanged: 0, total: 1 });

		const [after] = await db.select().from(recipe);
		expect(after.hidden).toBe(true);
		expect(after.servings).toBe('4');

		const ings = await db.select().from(recipeIngredient);
		expect(ings).toHaveLength(1);
		expect(ings[0].qty).toBe(4);
	});

	it('does not overwrite app-defined meals with the same slug', async () => {
		const db = await testDb();
		await db.insert(recipe).values({
			name: 'Burgers',
			slug: 'burgers',
			source: 'app',
			sourceHash: 'app',
			updatedAt: '2026-12-20T00:00:00Z'
		});

		const summary = await importRecipes(db, {
			recipes: [
				{
					name: 'Burgers',
					ingredients: [
						{
							rawLine: '500g beef mince',
							itemKey: 'beef mince',
							name: 'Beef mince',
							qty: 500,
							unit: 'g',
							group: 'fresh'
						}
					]
				}
			]
		});

		expect(summary).toEqual({ created: 0, updated: 0, unchanged: 1, total: 1 });
		const ings = await db.select().from(recipeIngredient);
		expect(ings).toHaveLength(0);
	});

	it('batches multi-recipe imports across recipe and ingredient chunk boundaries', async () => {
		const db = await testDb();

		const makeIngredients = (count: number, prefix: string) =>
			Array.from({ length: count }, (_, i) => ({
				rawLine: `${i + 1} ${prefix}-${i}`,
				itemKey: `${prefix}-${i}`,
				name: `${prefix} ${i}`,
				qty: i + 1,
				unit: null,
				group: 'fresh' as const
			}));

		// 12 recipes (> 8-row recipe chunk) with 12 ingredients each (> 10-row ingredient chunk)
		const initial = Array.from({ length: 12 }, (_, i) => ({
			name: `Recipe ${i + 1}`,
			servings: '2',
			ingredients: makeIngredients(12, `r${i + 1}`)
		}));

		const first = await importRecipes(db, { recipes: initial });
		expect(first).toEqual({ created: 12, updated: 0, unchanged: 0, total: 12 });
		expect(await db.select().from(recipe)).toHaveLength(12);
		expect(await db.select().from(recipeIngredient)).toHaveLength(144);

		// Update first 3, keep 9 unchanged, add 2 new (including a duplicate slug within the bundle)
		const second = await importRecipes(db, {
			recipes: [
				...initial.slice(0, 3).map((r) => ({
					...r,
					servings: '4',
					ingredients: makeIngredients(2, `updated-${r.name}`)
				})),
				...initial.slice(3),
				{
					name: 'Fresh Dish',
					servings: '2',
					hidden: true,
					ingredients: makeIngredients(1, 'v1')
				},
				{
					name: 'Fresh Dish',
					servings: '6',
					hidden: false,
					ingredients: makeIngredients(2, 'v2')
				}
			]
		});

		expect(second).toEqual({ created: 1, updated: 4, unchanged: 9, total: 14 });
		const allRecipes = await db.select().from(recipe);
		expect(allRecipes).toHaveLength(13);
		const freshDish = allRecipes.find((r) => r.slug === 'fresh-dish');
		expect(freshDish?.servings).toBe('6');
		expect(freshDish?.hidden).toBe(true);

		// 3 updated * 2 + 9 unchanged * 12 + 1 new * 2 = 6 + 108 + 2 = 116
		expect(await db.select().from(recipeIngredient)).toHaveLength(116);
	});
});
