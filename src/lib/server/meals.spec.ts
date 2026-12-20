import { describe, expect, it } from 'vitest';
import { planEntry, quickMeal, recipe, recipeIngredient } from './db/schema.ts';
import {
	addStapleItem,
	demoteFromStaple,
	getWeekLists,
	promoteToStaple,
	toggleCheckMark
} from './meals.ts';
import { testDb } from './test-db.ts';

const WEEK = '2026-12-21';

describe('meals server helpers', () => {
	it('includes quick meals on Check/Shop unless marked skipShop', async () => {
		const db = await testDb();
		await db.insert(quickMeal).values([
			{ label: 'Pizza', sortOrder: 0, skipShop: false },
			{ label: 'Leftovers', sortOrder: 1, skipShop: true }
		]);
		await db.insert(planEntry).values([
			{ weekStart: WEEK, day: 0, slot: 'main', recipeId: null, label: 'Pizza' },
			{ weekStart: WEEK, day: 4, slot: 'main', recipeId: null, label: 'Pizza' },
			{ weekStart: WEEK, day: 1, slot: 'main', recipeId: null, label: 'Leftovers' },
			{ weekStart: WEEK, day: 2, slot: 'kids', recipeId: null, label: 'Fish fingers' }
		]);

		const lists = await getWeekLists(db, WEEK);
		const names = lists.items.map((i) => i.name);
		expect(names).toEqual(['Fish fingers', 'Pizza']);
		const pizza = lists.items.find((i) => i.name === 'Pizza')!;
		expect(pizza.group).toBe('quick');
		expect(pizza.have).toBe(false);
		expect(pizza.qtyLabel).toBe('2');
		expect(lists.needCount).toBe(2);
	});

	it('includes standing weekly staples and supports promoting and demoting staples', async () => {
		const db = await testDb();
		const [rec] = await db
			.insert(recipe)
			.values({
				name: 'Lemon Pasta',
				slug: 'lemon-pasta',
				sourceHash: 'h1',
				updatedAt: '2026-12-20T00:00:00Z'
			})
			.returning();

		await db.insert(recipeIngredient).values([
			{
				recipeId: rec.id,
				sortOrder: 0,
				rawLine: '2 tbsp lemon juice',
				itemKey: 'lemon juice',
				name: 'Lemon juice',
				qty: 2,
				unit: 'tbsp',
				group: 'staple',
				optional: false
			},
			{
				recipeId: rec.id,
				sortOrder: 1,
				rawLine: '1 tbsp olive oil',
				itemKey: 'olive oil',
				name: 'Olive oil',
				qty: 1,
				unit: 'tbsp',
				group: 'fresh',
				optional: false
			}
		]);
		await db.insert(planEntry).values({
			weekStart: WEEK,
			day: 0,
			slot: 'main',
			recipeId: rec.id,
			label: rec.name
		});

		// Add a standing weekly staple
		await addStapleItem(db, WEEK, 'Eggs');

		let lists = await getWeekLists(db, WEEK);
		const eggs = lists.items.find((i) => i.itemKey === 'eggs')!;
		expect(eggs.group).toBe('staple');
		expect(eggs.have).toBe(true);
		expect(eggs.fromRecipe).toBe(false);

		// Untick Eggs (running low) -> becomes needed
		await toggleCheckMark(db, WEEK, 'eggs', false);
		lists = await getWeekLists(db, WEEK);
		expect(lists.items.find((i) => i.itemKey === 'eggs')!.have).toBe(false);

		// Promote fresh Olive oil to staple -> moves to staple and defaults to have=true
		await promoteToStaple(db, WEEK, 'olive oil', 'Olive oil');
		lists = await getWeekLists(db, WEEK);
		const oil = lists.items.find((i) => i.itemKey === 'olive oil')!;
		expect(oil.group).toBe('staple');
		expect(oil.have).toBe(true);
		expect(oil.fromRecipe).toBe(true);

		// Demoting Olive oil back out of staple preserves its original fresh group
		await demoteFromStaple(db, WEEK, 'olive oil');
		lists = await getWeekLists(db, WEEK);
		const oilAfter = lists.items.find((i) => i.itemKey === 'olive oil')!;
		expect(oilAfter.group).toBe('fresh');
		expect(oilAfter.have).toBe(false);

		// Demote Lemon juice out of staple -> moves to cupboard and defaults to have=false
		await demoteFromStaple(db, WEEK, 'lemon juice');
		lists = await getWeekLists(db, WEEK);
		const lemon = lists.items.find((i) => i.itemKey === 'lemon juice')!;
		expect(lemon.group).toBe('cupboard');
		expect(lemon.have).toBe(false);

		// Demote standing-only staple Eggs -> removed completely
		await demoteFromStaple(db, WEEK, 'eggs');
		lists = await getWeekLists(db, WEEK);
		expect(lists.items.find((i) => i.itemKey === 'eggs')).toBeUndefined();
	});
});
