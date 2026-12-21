import { error, fail, redirect } from '@sveltejs/kit';
import { and, asc, eq, max } from 'drizzle-orm';
import { isIsoDay, mondayOf, today, weekDays } from '#lib/dates.ts';
import { planEntry, recipe, recipeIngredient } from '#lib/server/db/schema.ts';
import { INGREDIENT_GROUPS, type IngredientGroup } from '#lib/types.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) error(404, 'Recipe not found');

	const [rec] = await locals.db.select().from(recipe).where(eq(recipe.id, id));
	if (!rec) error(404, 'Recipe not found');

	const weekParam = url.searchParams.get('week');
	const weekStart = isIsoDay(weekParam) ? mondayOf(weekParam) : mondayOf(today());

	const [ingredients, plannedRows] = await Promise.all([
		locals.db
			.select()
			.from(recipeIngredient)
			.where(eq(recipeIngredient.recipeId, id))
			.orderBy(asc(recipeIngredient.sortOrder)),
		locals.db
			.select({ day: planEntry.day })
			.from(planEntry)
			.where(and(eq(planEntry.weekStart, weekStart), eq(planEntry.recipeId, id)))
	]);

	const plannedDays = [...new Set(plannedRows.map((r) => r.day))];

	return {
		recipe: {
			...rec,
			tags: JSON.parse(rec.tags) as string[],
			directions: JSON.parse(rec.directions) as string[]
		},
		ingredients,
		weekStart,
		days: weekDays(weekStart),
		plannedDays
	};
};

export const actions: Actions = {
	addToDay: async ({ params, request, locals }) => {
		const id = Number(params.id);
		const form = await request.formData();
		const day = Number(form.get('day'));
		const weekRaw = String(form.get('weekStart') ?? '');
		const weekStart = isIsoDay(weekRaw) ? mondayOf(weekRaw) : mondayOf(today());
		if (!Number.isInteger(id) || !Number.isInteger(day) || day < 0 || day > 6) {
			return fail(400, { error: 'Invalid request' });
		}
		const [rec] = await locals.db
			.select({ id: recipe.id, name: recipe.name })
			.from(recipe)
			.where(eq(recipe.id, id));
		if (!rec) return fail(404, { error: 'Recipe not found' });

		await locals.db.insert(planEntry).values({
			weekStart,
			day,
			slot: 'main',
			recipeId: rec.id,
			label: rec.name,
			sortOrder: 0
		});
		return { addedDay: day };
	},

	toggleHidden: async ({ params, request, locals }) => {
		const id = Number(params.id);
		const form = await request.formData();
		const hidden = form.get('hidden') === '1';
		if (!Number.isInteger(id) || id <= 0) return fail(400);
		await locals.db.update(recipe).set({ hidden }).where(eq(recipe.id, id));
		return { ok: true };
	},

	addIngredient: async ({ params, request, locals }) => {
		const id = Number(params.id);
		if (!Number.isInteger(id) || id <= 0) return fail(400);
		const [rec] = await locals.db
			.select({ id: recipe.id, source: recipe.source })
			.from(recipe)
			.where(eq(recipe.id, id));
		if (!rec || rec.source !== 'app') return fail(404);

		const form = await request.formData();
		const name = String(form.get('name') ?? '')
			.trim()
			.slice(0, 120);
		if (!name) return fail(400, { error: 'Enter an ingredient name.' });

		const groupRaw = String(form.get('group') ?? 'fresh');
		const group: IngredientGroup = (INGREDIENT_GROUPS as readonly string[]).includes(groupRaw)
			? (groupRaw as IngredientGroup)
			: 'fresh';

		const [orderRow] = await locals.db
			.select({ maxOrder: max(recipeIngredient.sortOrder) })
			.from(recipeIngredient)
			.where(eq(recipeIngredient.recipeId, id));

		await locals.db.insert(recipeIngredient).values({
			recipeId: id,
			sortOrder: (orderRow?.maxOrder ?? -1) + 1,
			rawLine: name,
			itemKey: name.toLowerCase(),
			name,
			qty: null,
			unit: null,
			group,
			optional: false
		});
		return { ok: true };
	},

	updateIngredientGroup: async ({ params, request, locals }) => {
		const id = Number(params.id);
		if (!Number.isInteger(id) || id <= 0) return fail(400);
		const [rec] = await locals.db
			.select({ id: recipe.id, source: recipe.source })
			.from(recipe)
			.where(eq(recipe.id, id));
		if (!rec || rec.source !== 'app') return fail(404);

		const form = await request.formData();
		const ingId = Number(form.get('ingredientId'));
		const groupRaw = String(form.get('group') ?? '');
		if (!Number.isInteger(ingId) || ingId <= 0) return fail(400);
		if (!(INGREDIENT_GROUPS as readonly string[]).includes(groupRaw)) return fail(400);

		await locals.db
			.update(recipeIngredient)
			.set({ group: groupRaw as IngredientGroup })
			.where(and(eq(recipeIngredient.id, ingId), eq(recipeIngredient.recipeId, id)));
		return { ok: true };
	},

	removeIngredient: async ({ params, request, locals }) => {
		const id = Number(params.id);
		if (!Number.isInteger(id) || id <= 0) return fail(400);
		const [rec] = await locals.db
			.select({ id: recipe.id, source: recipe.source })
			.from(recipe)
			.where(eq(recipe.id, id));
		if (!rec || rec.source !== 'app') return fail(404);

		const form = await request.formData();
		const ingId = Number(form.get('ingredientId'));
		if (!Number.isInteger(ingId) || ingId <= 0) return fail(400);

		await locals.db
			.delete(recipeIngredient)
			.where(and(eq(recipeIngredient.id, ingId), eq(recipeIngredient.recipeId, id)));
		return { ok: true };
	},

	deleteMeal: async ({ params, request, locals }) => {
		const id = Number(params.id);
		if (!Number.isInteger(id) || id <= 0) return fail(400);
		const [rec] = await locals.db
			.select({ id: recipe.id, source: recipe.source })
			.from(recipe)
			.where(eq(recipe.id, id));
		if (!rec || rec.source !== 'app') return fail(404);

		const form = await request.formData();
		const weekRaw = String(form.get('weekStart') ?? '');
		const weekStart = isIsoDay(weekRaw) ? mondayOf(weekRaw) : mondayOf(today());
		await locals.db.delete(recipe).where(eq(recipe.id, id));
		redirect(303, `/recipes?week=${weekStart}`);
	}
};
