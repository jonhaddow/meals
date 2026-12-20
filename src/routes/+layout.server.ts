import { isIsoDay, mondayOf, today } from '#lib/dates.ts';
import { getWeekLists } from '#lib/server/meals.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	if (!locals.user) {
		return { user: null, weekStart: mondayOf(today()), needCount: 0 };
	}
	const param = url.searchParams.get('week');
	const weekStart = isIsoDay(param) ? mondayOf(param) : mondayOf(today());
	const { needCount } = await getWeekLists(locals.db, weekStart);
	return {
		user: locals.user,
		weekStart,
		needCount
	};
};
