import { fail } from '@sveltejs/kit';
import { asc, count, eq } from 'drizzle-orm';
import { recipe, recipeIngredient } from '#lib/server/db/schema.ts';
import { validateImportBundle } from '#lib/import-schema.ts';
import { importRecipes } from '#lib/server/importer.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [rows, counts] = await Promise.all([
		locals.db
			.select({
				id: recipe.id,
				name: recipe.name,
				servings: recipe.servings,
				imageUrl: recipe.imageUrl,
				hidden: recipe.hidden,
				tags: recipe.tags
			})
			.from(recipe)
			.orderBy(asc(recipe.name)),
		locals.db
			.select({ recipeId: recipeIngredient.recipeId, n: count() })
			.from(recipeIngredient)
			.groupBy(recipeIngredient.recipeId)
	]);

	const countByRecipe = new Map(counts.map((c) => [c.recipeId, Number(c.n)]));

	return {
		recipes: rows.map((r) => ({
			...r,
			ingredientCount: countByRecipe.get(r.id) ?? 0
		}))
	};
};

export const actions: Actions = {
	toggleHidden: async ({ request, locals }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		const hidden = form.get('hidden') === '1';
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid recipe' });
		await locals.db.update(recipe).set({ hidden }).where(eq(recipe.id, id));
		return { ok: true };
	},

	importFile: async ({ request, locals }) => {
		const form = await request.formData();
		const file = form.get('file');
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { importError: 'Choose a cleaned JSON file first.' });
		}
		let raw: unknown;
		try {
			raw = JSON.parse(await file.text());
		} catch {
			return fail(400, { importError: 'That file is not valid JSON.' });
		}
		const parsed = validateImportBundle(raw);
		if (!parsed.ok) {
			return fail(400, { importError: parsed.error });
		}
		const summary = await importRecipes(locals.db, parsed.bundle);
		return { importSummary: summary };
	}
};
