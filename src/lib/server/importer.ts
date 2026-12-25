import { eq } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { recipe, recipeIngredient } from './db/schema.ts';
import type { DB } from './db/index.ts';
import { slugify, type ImportBundle, type ImportRecipe } from '#lib/types.ts';

// D1 caps bound parameters at 100 per statement:
// - recipe insert binds 12 columns -> 8 rows = 96 params
// - ingredient insert binds 9 columns -> 10 rows = 90 params
const RECIPE_INSERT_CHUNK = 8;
const INGREDIENT_INSERT_CHUNK = 10;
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

async function runBatches<T extends BatchItem<'sqlite'>>(db: DB, statements: T[]) {
	const results: Array<Awaited<T>> = [];
	for (let i = 0; i < statements.length; i += BATCH_STATEMENT_LIMIT) {
		const [first, ...rest] = statements.slice(i, i + BATCH_STATEMENT_LIMIT);
		if (first === undefined) continue;
		const batchResults = (await db.batch([first, ...rest])) as Array<Awaited<T>>;
		results.push(...batchResults);
	}
	return results;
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

function ingredientInsertStmts(
	db: DB,
	recipeId: number,
	item: ImportRecipe
): BatchItem<'sqlite'>[] {
	const rows = item.ingredients.map((ing, idx) => ({
		recipeId,
		sortOrder: idx,
		rawLine: ing.rawLine,
		itemKey: ing.itemKey,
		name: ing.name,
		qty: ing.qty ?? null,
		unit: ing.unit ?? null,
		group: ing.group,
		optional: Boolean(ing.optional)
	}));
	const stmts: BatchItem<'sqlite'>[] = [];
	for (let i = 0; i < rows.length; i += INGREDIENT_INSERT_CHUNK) {
		stmts.push(db.insert(recipeIngredient).values(rows.slice(i, i + INGREDIENT_INSERT_CHUNK)));
	}
	return stmts;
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

	const seen = new Set<string>();
	const toCreate: Array<{ item: ImportRecipe; slug: string; sourceHash: string }> = [];
	const toUpdate: Array<{ id: number; item: ImportRecipe; sourceHash: string }> = [];

	for (const entry of prepared) {
		if (!entry) continue;
		const { item, slug, sourceHash } = entry;
		if (seen.has(slug)) {
			unchanged++;
			continue;
		}
		seen.add(slug);

		const prev = bySlug.get(slug);
		if (prev && (prev.source === 'app' || prev.sourceHash === sourceHash)) {
			unchanged++;
			continue;
		}

		if (prev) {
			toUpdate.push({ id: prev.id, item, sourceHash });
			updated++;
		} else {
			toCreate.push({ item, slug, sourceHash });
			created++;
		}
	}

	// Phase 1: insert new recipes with an empty sourceHash to obtain IDs.
	// Their real sourceHash is committed in Phase 2 in the same batch as their
	// ingredients, so a mid-import failure can be safely retried without skipping them.
	const createdIds = new Map<string, number>();
	if (toCreate.length > 0) {
		const insertStmts = [];
		for (let i = 0; i < toCreate.length; i += RECIPE_INSERT_CHUNK) {
			const chunk = toCreate.slice(i, i + RECIPE_INSERT_CHUNK);
			insertStmts.push(
				db
					.insert(recipe)
					.values(
						chunk.map(({ slug, item }) => ({
							slug,
							source: 'cookbook' as const,
							...recipeFields(item, '', timestamp),
							hidden: Boolean(item.hidden)
						}))
					)
					.returning({ id: recipe.id, slug: recipe.slug })
			);
		}
		for (const rows of await runBatches(db, insertStmts)) {
			for (const row of rows) {
				createdIds.set(row.slug, row.id);
			}
		}
	}

	// Phase 2: pack per-recipe statement groups into batches so each recipe's
	// ingredient replacement and final sourceHash commit atomically together.
	let pending: BatchItem<'sqlite'>[] = [];
	const flushGroup = async (group: BatchItem<'sqlite'>[]) => {
		if (pending.length > 0 && pending.length + group.length > BATCH_STATEMENT_LIMIT) {
			await runBatches(db, pending);
			pending = [];
		}
		if (group.length > BATCH_STATEMENT_LIMIT) {
			await runBatches(db, group);
		} else {
			pending.push(...group);
		}
	};

	for (const { id, item, sourceHash } of toUpdate) {
		await flushGroup([
			db.delete(recipeIngredient).where(eq(recipeIngredient.recipeId, id)),
			...ingredientInsertStmts(db, id, item),
			db
				.update(recipe)
				.set(recipeFields(item, sourceHash, timestamp))
				.where(eq(recipe.id, id))
		]);
	}

	for (const { slug, item, sourceHash } of toCreate) {
		const id = createdIds.get(slug);
		if (id === undefined) continue;
		await flushGroup([
			...ingredientInsertStmts(db, id, item),
			db.update(recipe).set({ sourceHash }).where(eq(recipe.id, id))
		]);
	}

	if (pending.length > 0) {
		await runBatches(db, pending);
	}

	return { created, updated, unchanged, total: bundle.recipes.length };
}
