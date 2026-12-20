import { and, asc, eq, inArray } from 'drizzle-orm';
import {
	checkMark,
	extraItem,
	planEntry,
	quickMeal,
	recipe,
	recipeIngredient,
	shopMark,
	stapleItem
} from './db/schema.ts';
import type { DB } from './db/index.ts';
import { combineIngredients, type IngredientOccurrence } from '#lib/combine.ts';
import type { CombinedIngredient } from '#lib/types.ts';

export async function getWeekPlan(db: DB, weekStart: string) {
	const [entries, quickMeals] = await Promise.all([
		db
			.select()
			.from(planEntry)
			.where(eq(planEntry.weekStart, weekStart))
			.orderBy(asc(planEntry.day), asc(planEntry.sortOrder), asc(planEntry.id)),
		db.select().from(quickMeal).orderBy(asc(quickMeal.sortOrder), asc(quickMeal.label))
	]);
	return { entries, quickMeals };
}

export async function getVisibleRecipes(db: DB) {
	return db
		.select({
			id: recipe.id,
			name: recipe.name,
			servings: recipe.servings,
			imageUrl: recipe.imageUrl,
			tags: recipe.tags
		})
		.from(recipe)
		.where(eq(recipe.hidden, false))
		.orderBy(asc(recipe.name));
}

export async function getWeekLists(
	db: DB,
	weekStart: string
): Promise<{
	items: CombinedIngredient[];
	extras: Array<{ id: number; label: string; bought: boolean }>;
	needCount: number;
	haveCount: number;
	plannedRecipeCount: number;
}> {
	const [entries, checks, shops, extras, quickMeals, staples] = await Promise.all([
		db
			.select({ recipeId: planEntry.recipeId, label: planEntry.label, slot: planEntry.slot })
			.from(planEntry)
			.where(eq(planEntry.weekStart, weekStart)),
		db
			.select({ itemKey: checkMark.itemKey, have: checkMark.have })
			.from(checkMark)
			.where(eq(checkMark.weekStart, weekStart)),
		db
			.select({ itemKey: shopMark.itemKey })
			.from(shopMark)
			.where(eq(shopMark.weekStart, weekStart)),
		db
			.select({ id: extraItem.id, label: extraItem.label, bought: extraItem.bought })
			.from(extraItem)
			.where(eq(extraItem.weekStart, weekStart))
			.orderBy(asc(extraItem.id)),
		db.select({ label: quickMeal.label, skipShop: quickMeal.skipShop }).from(quickMeal),
		db.select().from(stapleItem).orderBy(asc(stapleItem.sortOrder), asc(stapleItem.label))
	]);

	const recipeIds = [
		...new Set(entries.map((e) => e.recipeId).filter((id): id is number => id != null))
	];
	const checkMarks = new Map(checks.map((c) => [c.itemKey, c.have]));
	const boughtKeys = new Set(shops.map((s) => s.itemKey));
	const skipShopLabels = new Set(
		quickMeals.filter((q) => q.skipShop).map((q) => q.label.trim().toLowerCase())
	);

	const occurrences: IngredientOccurrence[] = [];
	if (recipeIds.length > 0) {
		const recipeNames = new Map<number, string>();
		for (const e of entries) {
			if (e.recipeId != null && !recipeNames.has(e.recipeId)) recipeNames.set(e.recipeId, e.label);
		}
		// D1 max 100 bound params per query; chunk IN clause just in case.
		const ingRows = [];
		for (let i = 0; i < recipeIds.length; i += 50) {
			const chunk = await db
				.select()
				.from(recipeIngredient)
				.where(inArray(recipeIngredient.recipeId, recipeIds.slice(i, i + 50)));
			ingRows.push(...chunk);
		}
		for (const row of ingRows) {
			occurrences.push({
				recipeName: recipeNames.get(row.recipeId) ?? 'Recipe',
				rawLine: row.rawLine,
				itemKey: row.itemKey,
				name: row.name,
				qty: row.qty,
				unit: row.unit,
				group: row.group,
				optional: row.optional,
				fromRecipe: true
			});
		}
	}

	for (const e of entries) {
		if (e.recipeId != null) continue;
		const norm = e.label.trim().toLowerCase();
		if (!norm || skipShopLabels.has(norm)) continue;
		occurrences.push({
			recipeName: e.slot === 'kids' ? 'Kids meal' : 'Quick meal',
			rawLine: e.label,
			itemKey: `quick:${norm}`,
			name: e.label,
			qty: 1,
			unit: null,
			group: 'quick',
			optional: false,
			fromRecipe: false
		});
	}

	for (const s of staples) {
		occurrences.push({
			recipeName: 'Weekly staple',
			rawLine: s.label,
			itemKey: s.itemKey,
			name: s.label,
			qty: null,
			unit: null,
			group: 'staple',
			optional: false,
			fromRecipe: false
		});
	}

	const items = combineIngredients(occurrences, checkMarks, boughtKeys);
	const needCount = items.filter((i) => !i.have).length + extras.length;
	const haveCount = items.filter((i) => i.have).length;

	return { items, extras, needCount, haveCount, plannedRecipeCount: recipeIds.length };
}

export async function toggleCheckMark(db: DB, weekStart: string, itemKey: string, have: boolean) {
	const upsert = db
		.insert(checkMark)
		.values({ weekStart, itemKey, have })
		.onConflictDoUpdate({
			target: [checkMark.weekStart, checkMark.itemKey],
			set: { have }
		});
	if (have) {
		await db.batch([
			upsert,
			db
				.delete(shopMark)
				.where(and(eq(shopMark.weekStart, weekStart), eq(shopMark.itemKey, itemKey)))
		]);
	} else {
		await upsert;
	}
}

export async function toggleShopMark(db: DB, weekStart: string, itemKey: string, bought: boolean) {
	if (bought) {
		await db.insert(shopMark).values({ weekStart, itemKey }).onConflictDoNothing();
	} else {
		await db
			.delete(shopMark)
			.where(and(eq(shopMark.weekStart, weekStart), eq(shopMark.itemKey, itemKey)));
	}
}

export async function promoteToStaple(db: DB, weekStart: string, itemKey: string, label: string) {
	await db.batch([
		db
			.update(recipeIngredient)
			.set({ group: 'staple' })
			.where(eq(recipeIngredient.itemKey, itemKey)),
		db.insert(stapleItem).values({ label, itemKey }).onConflictDoNothing(),
		db
			.delete(checkMark)
			.where(and(eq(checkMark.weekStart, weekStart), eq(checkMark.itemKey, itemKey))),
		db.delete(shopMark).where(and(eq(shopMark.weekStart, weekStart), eq(shopMark.itemKey, itemKey)))
	]);
}

export async function demoteFromStaple(db: DB, weekStart: string, itemKey: string) {
	await db.batch([
		db.delete(stapleItem).where(eq(stapleItem.itemKey, itemKey)),
		db
			.update(recipeIngredient)
			.set({ group: 'cupboard' })
			.where(and(eq(recipeIngredient.itemKey, itemKey), eq(recipeIngredient.group, 'staple'))),
		db
			.delete(checkMark)
			.where(and(eq(checkMark.weekStart, weekStart), eq(checkMark.itemKey, itemKey)))
	]);
}

export async function addStapleItem(db: DB, weekStart: string, label: string) {
	const itemKey = label.trim().toLowerCase();
	if (!itemKey) return;
	await promoteToStaple(db, weekStart, itemKey, label.trim());
}
