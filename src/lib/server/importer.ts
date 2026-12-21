import { eq } from 'drizzle-orm';
import { recipe, recipeIngredient } from './db/schema.ts';
import type { DB } from './db/index.ts';
import { slugify, type ImportBundle, type ImportRecipe } from '#lib/types.ts';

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

	let created = 0;
	let updated = 0;
	let unchanged = 0;

	for (const item of bundle.recipes) {
		const slug = slugify(item.name);
		if (!slug) continue;
		const sourceHash = await hashRecipe(item);
		const prev = bySlug.get(slug);

		if (prev && prev.source === 'app') {
			unchanged++;
			continue;
		}

		if (prev && prev.sourceHash === sourceHash) {
			unchanged++;
			continue;
		}

		let recipeId: number;
		const fields = {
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

		if (prev) {
			recipeId = prev.id;
			await db.update(recipe).set(fields).where(eq(recipe.id, recipeId));
			await db.delete(recipeIngredient).where(eq(recipeIngredient.recipeId, recipeId));
			updated++;
		} else {
			const [inserted] = await db
				.insert(recipe)
				.values({ slug, source: 'cookbook', ...fields, hidden: Boolean(item.hidden) })
				.returning({ id: recipe.id });
			recipeId = inserted.id;
			bySlug.set(slug, { id: recipeId, slug, sourceHash, source: 'cookbook' });
			created++;
		}

		if (item.ingredients.length > 0) {
			// D1 allows at most 100 bound values per statement; 9 cols * 10 rows = 90.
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
			for (let i = 0; i < rows.length; i += 10) {
				await db.insert(recipeIngredient).values(rows.slice(i, i + 10));
			}
		}
	}

	return { created, updated, unchanged, total: bundle.recipes.length };
}
