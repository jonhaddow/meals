import { describe, expect, it, vi } from 'vitest';
import { planEntry, recipe, recipeIngredient } from './db/schema.ts';
import {
	addStapleItem,
	createAppMeal,
	createWeekListsLoader,
	demoteFromStaple,
	getWeekLists,
	promoteToStaple,
	toggleCheckMark
} from './meals.ts';
import { testDb } from './test-db.ts';

const WEEK = '2026-12-21';

describe('meals server helpers', () => {
	it('adds app-defined meal ingredients to Check/Shop and skips free-text takeaway notes', async () => {
		const db = await testDb();
		const burgersId = await createAppMeal(db, 'Burgers', [
			{ name: 'Chips', group: 'fresh' },
			{ name: 'Burgers', group: 'fresh' },
			{ name: 'Rolls', group: 'fresh' },
			{ name: 'Beans', group: 'cupboard' }
		]);
		const soupId = await createAppMeal(db, 'Soup', [{ name: 'Rolls', group: 'fresh' }]);

		await db.insert(planEntry).values([
			{ weekStart: WEEK, day: 0, slot: 'main', recipeId: burgersId, label: 'Burgers' },
			{ weekStart: WEEK, day: 1, slot: 'main', recipeId: soupId, label: 'Soup' },
			{ weekStart: WEEK, day: 2, slot: 'main', recipeId: null, label: 'Takeaway' }
		]);

		const lists = await getWeekLists(db, WEEK);
		const names = lists.items.map((i) => i.name);
		expect(names).toEqual(['Burgers', 'Chips', 'Rolls', 'Beans']);
		const rolls = lists.items.find((i) => i.name === 'Rolls')!;
		expect(rolls.sources).toEqual(['Burgers', 'Soup']);
		expect(rolls.group).toBe('fresh');
		expect(rolls.have).toBe(false);
		expect(lists.needCount).toBe(4);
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
		await addStapleItem(db, 'Eggs');

		let lists = await getWeekLists(db, WEEK);
		const eggs = lists.items.find((i) => i.itemKey === 'eggs')!;
		expect(eggs.group).toBe('staple');
		expect(eggs.have).toBe(false);
		expect(eggs.fromRecipe).toBe(false);

		// Tick Eggs as in the kitchen -> marked have
		await toggleCheckMark(db, WEEK, 'eggs', true);
		lists = await getWeekLists(db, WEEK);
		expect(lists.items.find((i) => i.itemKey === 'eggs')!.have).toBe(true);

		// Promote fresh Olive oil to staple -> moves to staple and starts unticked
		await promoteToStaple(db, 'olive oil', 'Olive oil');
		lists = await getWeekLists(db, WEEK);
		const oil = lists.items.find((i) => i.itemKey === 'olive oil')!;
		expect(oil.group).toBe('staple');
		expect(oil.have).toBe(false);
		expect(oil.fromRecipe).toBe(true);

		// Demoting Olive oil back out of staple preserves its original fresh group
		await demoteFromStaple(db, 'olive oil');
		lists = await getWeekLists(db, WEEK);
		const oilAfter = lists.items.find((i) => i.itemKey === 'olive oil')!;
		expect(oilAfter.group).toBe('fresh');
		expect(oilAfter.have).toBe(false);

		// Demote Lemon juice out of staple -> moves to cupboard and defaults to have=false
		await demoteFromStaple(db, 'lemon juice');
		lists = await getWeekLists(db, WEEK);
		const lemon = lists.items.find((i) => i.itemKey === 'lemon juice')!;
		expect(lemon.group).toBe('cupboard');
		expect(lemon.have).toBe(false);

		// Demote standing-only staple Eggs -> removed completely
		await demoteFromStaple(db, 'eggs');
		lists = await getWeekLists(db, WEEK);
		expect(lists.items.find((i) => i.itemKey === 'eggs')).toBeUndefined();
	});

	it('createWeekListsLoader deduplicates concurrent and repeated calls per weekStart', async () => {
		const db = await testDb();
		const spy = vi.fn(getWeekLists);
		const loadWeekLists = createWeekListsLoader(db, spy);

		const [first, second] = await Promise.all([loadWeekLists(WEEK), loadWeekLists(WEEK)]);
		const third = await loadWeekLists(WEEK);
		const otherWeek = await loadWeekLists('2026-12-28');

		expect(spy).toHaveBeenCalledTimes(2);
		expect(spy).toHaveBeenNthCalledWith(1, db, WEEK);
		expect(spy).toHaveBeenNthCalledWith(2, db, '2026-12-28');
		expect(first).toBe(second);
		expect(first).toBe(third);
		expect(otherWeek).not.toBe(first);
	});
});
