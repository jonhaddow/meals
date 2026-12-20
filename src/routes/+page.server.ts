import { fail } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { isIsoDay, mondayOf, today, weekDays } from '#lib/dates.ts';
import { planEntry, quickMeal, recipe } from '#lib/server/db/schema.ts';
import { getVisibleRecipes, getWeekPlan } from '#lib/server/meals.ts';
import type { PlanSlot } from '#lib/types.ts';
import type { Actions, PageServerLoad } from './$types';

function resolveWeek(url: URL, form?: FormData): string {
	const raw = form ? String(form.get('weekStart') ?? '') : url.searchParams.get('week');
	return isIsoDay(raw) ? mondayOf(raw) : mondayOf(today());
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const weekStart = resolveWeek(url);
	const [{ entries, quickMeals }, recipes] = await Promise.all([
		getWeekPlan(locals.db, weekStart),
		getVisibleRecipes(locals.db)
	]);
	return {
		weekStart,
		days: weekDays(weekStart),
		entries,
		quickMeals,
		recipes
	};
};

export const actions: Actions = {
	addEntry: async ({ request, locals, url }) => {
		const form = await request.formData();
		const weekStart = resolveWeek(url, form);
		const day = Number(form.get('day'));
		if (!Number.isInteger(day) || day < 0 || day > 6) {
			return fail(400, { error: 'Invalid day' });
		}
		const slotRaw = String(form.get('slot') ?? 'main');
		const slot: PlanSlot = slotRaw === 'kids' ? 'kids' : 'main';

		const recipeIdRaw = String(form.get('recipeId') ?? '').trim();
		const customLabel = String(form.get('label') ?? '')
			.trim()
			.slice(0, 120);
		const saveQuick = form.get('saveQuick') === '1';
		const skipShop = form.get('skipShop') === '1';

		let recipeId: number | null = null;
		let label = customLabel;

		if (recipeIdRaw) {
			const parsedId = Number(recipeIdRaw);
			if (!Number.isInteger(parsedId) || parsedId <= 0) {
				return fail(400, { error: 'Invalid recipe' });
			}
			const [rec] = await locals.db
				.select({ id: recipe.id, name: recipe.name })
				.from(recipe)
				.where(eq(recipe.id, parsedId));
			if (!rec) return fail(404, { error: 'Recipe not found' });
			recipeId = rec.id;
			label = rec.name;
		} else if (!label) {
			return fail(400, { error: 'Pick a recipe or enter a meal name' });
		}

		await locals.db.insert(planEntry).values({
			weekStart,
			day,
			slot,
			recipeId,
			label,
			sortOrder: slot === 'kids' ? 1 : 0
		});

		if (saveQuick && !recipeId && label) {
			await locals.db
				.insert(quickMeal)
				.values({ label, skipShop })
				.onConflictDoUpdate({ target: quickMeal.label, set: { skipShop } });
		}

		return { ok: true };
	},

	removeEntry: async ({ request, locals }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid entry' });
		await locals.db.delete(planEntry).where(eq(planEntry.id, id));
		return { ok: true };
	},

	deleteQuick: async ({ request, locals }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid quick meal' });
		await locals.db.delete(quickMeal).where(eq(quickMeal.id, id));
		return { ok: true };
	},

	toggleQuickSkipShop: async ({ request, locals }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		const skipShop = form.get('skipShop') === '1';
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid quick meal' });
		await locals.db.update(quickMeal).set({ skipShop }).where(eq(quickMeal.id, id));
		return { ok: true };
	},

	clearWeek: async ({ request, locals, url }) => {
		const form = await request.formData();
		const weekStart = resolveWeek(url, form);
		await locals.db.delete(planEntry).where(and(eq(planEntry.weekStart, weekStart)));
		return { ok: true };
	}
};
