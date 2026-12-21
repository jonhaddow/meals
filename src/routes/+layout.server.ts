import { isIsoDay, mondayOf, today } from '#lib/dates.ts';
import { getWeekLists } from '#lib/server/meals.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	const todayIso = today();
	const currentWeekStart = mondayOf(todayIso);
	if (!locals.user) {
		return { user: null, weekStart: currentWeekStart, currentWeekStart, todayIso, needCount: 0 };
	}
	const param = url.searchParams.get('week');
	const weekStart = isIsoDay(param) ? mondayOf(param) : currentWeekStart;
	const { needCount } = await getWeekLists(locals.db, weekStart);
	return {
		user: locals.user,
		weekStart,
		currentWeekStart,
		todayIso,
		needCount
	};
};
