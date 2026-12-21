import { fail, redirect } from '@sveltejs/kit';
import { asc, count, eq } from 'drizzle-orm';
import { isIsoDay, mondayOf, today } from '#lib/dates.ts';
import { recipe, recipeIngredient } from '#lib/server/db/schema.ts';
import { validateImportBundle } from '#lib/import-schema.ts';
import { importRecipes } from '#lib/server/importer.ts';
import { createAppMeal } from '#lib/server/meals.ts';
import { INGREDIENT_GROUPS, type IngredientGroup } from '#lib/types.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const [rows, counts] = await Promise.all([
		locals.db
			.select({
				id: recipe.id,
				name: recipe.name,
				source: recipe.source,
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
		})),
		openNew: url.searchParams.get('new') === '1'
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

	createMeal: async ({ request, locals, url }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '')
			.trim()
			.slice(0, 120);
		if (!name) return fail(400, { createError: 'Enter a meal name.' });

		const groupRaw = String(form.get('group') ?? 'fresh');
		const group: IngredientGroup = (INGREDIENT_GROUPS as readonly string[]).includes(groupRaw)
			? (groupRaw as IngredientGroup)
			: 'fresh';

		const lines = String(form.get('ingredients') ?? '')
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean);

		if (lines.length === 0) {
			return fail(400, { createError: 'Add at least one ingredient (one per line).' });
		}

		const id = await createAppMeal(
			locals.db,
			name,
			lines.map((line) => ({ name: line, group }))
		);

		const weekRaw = String(form.get('weekStart') ?? url.searchParams.get('week') ?? '');
		const weekStart = isIsoDay(weekRaw) ? mondayOf(weekRaw) : mondayOf(today());
		redirect(303, `/recipes/${id}?week=${weekStart}`);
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
