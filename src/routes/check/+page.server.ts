import { fail } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { isIsoDay, mondayOf, today } from '#lib/dates.ts';
import { extraItem } from '#lib/server/db/schema.ts';
import {
	addStapleItem,
	demoteFromStaple,
	getWeekLists,
	promoteToStaple,
	toggleCheckMark
} from '#lib/server/meals.ts';
import type { Actions, PageServerLoad } from './$types';

function resolveWeek(url: URL, form?: FormData): string {
	const raw = form ? String(form.get('weekStart') ?? '') : url.searchParams.get('week');
	return isIsoDay(raw) ? mondayOf(raw) : mondayOf(today());
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const weekStart = resolveWeek(url);
	const lists = await getWeekLists(locals.db, weekStart);
	return { weekStart, ...lists };
};

export const actions: Actions = {
	toggleHave: async ({ request, locals, url }) => {
		const form = await request.formData();
		const weekStart = resolveWeek(url, form);
		const itemKey = String(form.get('itemKey') ?? '')
			.trim()
			.toLowerCase();
		const have = form.get('have') === '1';
		if (!itemKey) return fail(400, { error: 'Missing item' });
		await toggleCheckMark(locals.db, weekStart, itemKey, have);
		return { ok: true };
	},

	addExtra: async ({ request, locals, url }) => {
		const form = await request.formData();
		const weekStart = resolveWeek(url, form);
		const label = String(form.get('label') ?? '')
			.trim()
			.slice(0, 120);
		if (!label) return fail(400, { error: 'Enter an item name' });
		await locals.db.insert(extraItem).values({ weekStart, label, bought: false });
		return { ok: true };
	},

	removeExtra: async ({ request, locals }) => {
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid item' });
		await locals.db.delete(extraItem).where(eq(extraItem.id, id));
		return { ok: true };
	},

	addStaple: async ({ request, locals, url }) => {
		const form = await request.formData();
		const weekStart = resolveWeek(url, form);
		const label = String(form.get('label') ?? '')
			.trim()
			.slice(0, 120);
		if (!label) return fail(400, { error: 'Enter a staple name' });
		await addStapleItem(locals.db, weekStart, label);
		return { ok: true };
	},

	promoteStaple: async ({ request, locals, url }) => {
		const form = await request.formData();
		const weekStart = resolveWeek(url, form);
		const itemKey = String(form.get('itemKey') ?? '')
			.trim()
			.toLowerCase();
		const label = String(form.get('label') ?? '')
			.trim()
			.slice(0, 120);
		if (!itemKey || !label) return fail(400, { error: 'Missing item' });
		await promoteToStaple(locals.db, weekStart, itemKey, label);
		return { ok: true };
	},

	demoteStaple: async ({ request, locals, url }) => {
		const form = await request.formData();
		const weekStart = resolveWeek(url, form);
		const itemKey = String(form.get('itemKey') ?? '')
			.trim()
			.toLowerCase();
		if (!itemKey) return fail(400, { error: 'Missing item' });
		await demoteFromStaple(locals.db, weekStart, itemKey);
		return { ok: true };
	}
};
