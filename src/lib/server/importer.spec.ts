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
});
