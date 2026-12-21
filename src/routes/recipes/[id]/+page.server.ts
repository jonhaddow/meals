import { error, fail } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { isIsoDay, mondayOf, today, weekDays } from '#lib/dates.ts';
import { planEntry, recipe, recipeIngredient } from '#lib/server/db/schema.ts';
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
	}
};
