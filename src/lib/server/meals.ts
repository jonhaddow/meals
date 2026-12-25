import { and, asc, eq, inArray } from 'drizzle-orm';
import {
	checkMark,
	extraItem,
	planEntry,
	recipe,
	recipeIngredient,
	shopMark,
	stapleItem
} from './db/schema.ts';
import type { DB } from './db/index.ts';
import { combineIngredients, type IngredientOccurrence } from '#lib/combine.ts';
import { slugify, type CombinedIngredient, type IngredientGroup } from '#lib/types.ts';

export async function getWeekPlan(db: DB, weekStart: string) {
	const entries = await db
		.select()
		.from(planEntry)
		.where(eq(planEntry.weekStart, weekStart))
		.orderBy(asc(planEntry.day), asc(planEntry.sortOrder), asc(planEntry.id));
	return { entries };
}

export async function getVisibleRecipes(db: DB) {
	return db
		.select({
			id: recipe.id,
			name: recipe.name,
			source: recipe.source,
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
	const [entries, checks, shops, extras, staples] = await Promise.all([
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
		db.select().from(stapleItem)
	]);

	const recipeIds = [
		...new Set(entries.map((e) => e.recipeId).filter((id): id is number => id != null))
	];
	const checkMarks = new Map(checks.map((c) => [c.itemKey, c.have]));
	const boughtKeys = new Set(shops.map((s) => s.itemKey));
	const stapleKeys = new Set(staples.map((s) => s.itemKey));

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
				group: stapleKeys.has(row.itemKey.trim().toLowerCase()) ? 'staple' : row.group,
				optional: row.optional,
				fromRecipe: true
			});
		}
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

export type WeekLists = Awaited<ReturnType<typeof getWeekLists>>;

/** Returns a per-request memoized `getWeekLists` loader keyed by `weekStart`. */
export function createWeekListsLoader(
	db: DB,
	load: (db: DB, weekStart: string) => Promise<WeekLists> = getWeekLists
): (weekStart: string) => Promise<WeekLists> {
	const cache = new Map<string, Promise<WeekLists>>();
	return (weekStart: string) => {
		let pending = cache.get(weekStart);
		if (!pending) {
			pending = load(db, weekStart);
			cache.set(weekStart, pending);
		}
		return pending;
	};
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

export async function promoteToStaple(db: DB, itemKey: string, label: string) {
	await db.insert(stapleItem).values({ label, itemKey }).onConflictDoNothing();
}

export async function demoteFromStaple(db: DB, itemKey: string) {
	await db.batch([
		db.delete(stapleItem).where(eq(stapleItem.itemKey, itemKey)),
		db
			.update(recipeIngredient)
			.set({ group: 'cupboard' })
			.where(and(eq(recipeIngredient.itemKey, itemKey), eq(recipeIngredient.group, 'staple')))
	]);
}

export async function addStapleItem(db: DB, label: string) {
	const itemKey = label.trim().toLowerCase();
	if (!itemKey) return;
	await promoteToStaple(db, itemKey, label.trim());
}

/** Creates an app-defined meal (no cookbook method required) with simple ingredient lines. */
export async function createAppMeal(
	db: DB,
	name: string,
	ingredients: Array<{ name: string; group: IngredientGroup }>
): Promise<number> {
	const cleanName = name.trim().slice(0, 120);
	const baseSlug = slugify(cleanName) || 'meal';

	const existing = await db.select({ slug: recipe.slug }).from(recipe);
	const taken = new Set(existing.map((r) => r.slug));
	let slug = baseSlug;
	let suffix = 2;
	while (taken.has(slug)) {
		slug = `${baseSlug}-${suffix++}`;
	}

	const [inserted] = await db
		.insert(recipe)
		.values({
			name: cleanName,
			slug,
			source: 'app',
			tags: '[]',
			directions: '[]',
			hidden: false,
			sourceHash: 'app',
			updatedAt: new Date().toISOString()
		})
		.returning({ id: recipe.id });

	const rows = ingredients
		.map((ing) => ({ name: ing.name.trim().slice(0, 120), group: ing.group }))
		.filter((ing) => ing.name.length > 0)
		.map((ing, idx) => ({
			recipeId: inserted.id,
			sortOrder: idx,
			rawLine: ing.name,
			itemKey: ing.name.toLowerCase(),
			name: ing.name,
			qty: null,
			unit: null,
			group: ing.group,
			optional: false
		}));

	// D1 allows at most 100 bound values per statement; 9 cols * 10 rows = 90.
	for (let i = 0; i < rows.length; i += 10) {
		await db.insert(recipeIngredient).values(rows.slice(i, i + 10));
	}

	return inserted.id;
}
