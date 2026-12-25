import { eq, inArray } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { recipe, recipeIngredient } from './db/schema.ts';
import type { DB } from './db/index.ts';
import { slugify, type ImportBundle, type ImportRecipe } from '#lib/types.ts';

// D1 caps bound parameters at 100 per statement:
// - recipe insert binds 12 columns -> 8 rows = 96 params
// - ingredient insert binds 9 columns -> 10 rows = 90 params
// - ingredient delete IN (...) -> 90 ids = 90 params
const RECIPE_INSERT_CHUNK = 8;
const INGREDIENT_INSERT_CHUNK = 10;
const DELETE_ID_CHUNK = 90;
const BATCH_STATEMENT_LIMIT = 50;

async function hashRecipe(r: ImportRecipe): Promise<string> {
	const payload = JSON.stringify({
		name: r.name,
		servings: r.servings ?? null,
		prepTime: r.prepTime ?? null,
		cookTime: r.cookTime ?? null,
		imageUrl: r.imageUrl ?? null,
		tags: r.tags ?? [],
		directions: r.directions ?? [],
		ingredients: r.ingredients
	});
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
	return [...new Uint8Array(digest)]
		.slice(0, 12)
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

async function runBatches(db: DB, statements: BatchItem<'sqlite'>[]): Promise<void> {
	for (let i = 0; i < statements.length; i += BATCH_STATEMENT_LIMIT) {
		const [first, ...rest] = statements.slice(i, i + BATCH_STATEMENT_LIMIT);
		if (first !== undefined) await db.batch([first, ...rest]);
	}
}

function recipeFields(item: ImportRecipe, sourceHash: string, timestamp: string) {
	return {
		name: item.name,
		servings: item.servings ?? null,
		prepTime: item.prepTime ?? null,
		cookTime: item.cookTime ?? null,
		imageUrl: item.imageUrl ?? null,
		tags: JSON.stringify(item.tags ?? []),
		directions: JSON.stringify(item.directions ?? []),
		sourceHash,
		updatedAt: timestamp
	};
}

export interface ImportSummary {
	created: number;
	updated: number;
	unchanged: number;
	total: number;
}

/**
 * Upserts a validated ImportBundle into D1. Preserves existing `hidden` flags
 * so re-imports never resurrect recipes a user tucked away.
 */
export async function importRecipes(
	db: DB,
	bundle: ImportBundle,
	now = new Date()
): Promise<ImportSummary> {
	const existing = await db
		.select({
			id: recipe.id,
			slug: recipe.slug,
			sourceHash: recipe.sourceHash,
			source: recipe.source
		})
		.from(recipe);
	const bySlug = new Map(existing.map((r) => [r.slug, r]));
	const timestamp = now.toISOString();

	const prepared = await Promise.all(
		bundle.recipes.map(async (item) => {
			const slug = slugify(item.name);
			if (!slug) return null;
			return { item, slug, sourceHash: await hashRecipe(item) };
		})
	);

	let created = 0;
	let updated = 0;
	let unchanged = 0;

	const toCreate = new Map<
		string,
		{ item: ImportRecipe; slug: string; sourceHash: string; hidden: boolean }
	>();
	const toUpdate = new Map<
		string,
		{ id: number; item: ImportRecipe; slug: string; sourceHash: string }
	>();

	for (const entry of prepared) {
		if (!entry) continue;
		const { item, slug, sourceHash } = entry;
		const prev = bySlug.get(slug);

		if (prev && prev.source === 'app') {
			unchanged++;
			continue;
		}

		if (prev && prev.sourceHash === sourceHash) {
			unchanged++;
			continue;
		}

		if (prev) {
			if (prev.id === -1) {
				const pending = toCreate.get(slug)!;
				toCreate.set(slug, { item, slug, sourceHash, hidden: pending.hidden });
			} else {
				toUpdate.set(slug, { id: prev.id, item, slug, sourceHash });
			}
			bySlug.set(slug, { ...prev, sourceHash });
			updated++;
		} else {
			toCreate.set(slug, { item, slug, sourceHash, hidden: Boolean(item.hidden) });
			bySlug.set(slug, { id: -1, slug, sourceHash, source: 'cookbook' });
			created++;
		}
	}

	const createdList = [...toCreate.values()];
	const createdIds = new Map<string, number>();

	if (createdList.length > 0) {
		const insertStmts = [];
		for (let i = 0; i < createdList.length; i += RECIPE_INSERT_CHUNK) {
			const chunk = createdList.slice(i, i + RECIPE_INSERT_CHUNK);
			insertStmts.push(
				db
					.insert(recipe)
					.values(
						chunk.map(({ slug, item, sourceHash, hidden }) => ({
							slug,
							source: 'cookbook' as const,
							...recipeFields(item, sourceHash, timestamp),
							hidden
						}))
					)
					.returning({ id: recipe.id, slug: recipe.slug })
			);
		}
		for (let i = 0; i < insertStmts.length; i += BATCH_STATEMENT_LIMIT) {
			const [first, ...rest] = insertStmts.slice(i, i + BATCH_STATEMENT_LIMIT);
			if (first === undefined) continue;
			const batchResults = await db.batch([first, ...rest]);
			for (const rows of batchResults) {
				for (const row of rows) {
					createdIds.set(row.slug, row.id);
				}
			}
		}
	}

	const writeStmts: BatchItem<'sqlite'>[] = [];
	const updatedList = [...toUpdate.values()];

	for (const { id, item, sourceHash } of updatedList) {
		writeStmts.push(
			db
				.update(recipe)
				.set(recipeFields(item, sourceHash, timestamp))
				.where(eq(recipe.id, id))
		);
	}

	const updatedIds = updatedList.map((u) => u.id);
	for (let i = 0; i < updatedIds.length; i += DELETE_ID_CHUNK) {
		writeStmts.push(
			db
				.delete(recipeIngredient)
				.where(inArray(recipeIngredient.recipeId, updatedIds.slice(i, i + DELETE_ID_CHUNK)))
		);
	}

	const ingredientRows: Array<typeof recipeIngredient.$inferInsert> = [];
	const appendIngredients = (recipeId: number, item: ImportRecipe) => {
		for (let idx = 0; idx < item.ingredients.length; idx++) {
			const ing = item.ingredients[idx];
			ingredientRows.push({
				recipeId,
				sortOrder: idx,
				rawLine: ing.rawLine,
				itemKey: ing.itemKey,
				name: ing.name,
				qty: ing.qty ?? null,
				unit: ing.unit ?? null,
				group: ing.group,
				optional: Boolean(ing.optional)
			});
		}
	};

	for (const { id, item } of updatedList) {
		appendIngredients(id, item);
	}
	for (const { slug, item } of createdList) {
		const recipeId = createdIds.get(slug);
		if (recipeId != null) appendIngredients(recipeId, item);
	}

	for (let i = 0; i < ingredientRows.length; i += INGREDIENT_INSERT_CHUNK) {
		writeStmts.push(
			db.insert(recipeIngredient).values(ingredientRows.slice(i, i + INGREDIENT_INSERT_CHUNK))
		);
	}

	await runBatches(db, writeStmts);

	return { created, updated, unchanged, total: bundle.recipes.length };
}
