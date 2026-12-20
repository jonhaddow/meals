// UK days and week helpers (Monday-start weeks).
// Built once: making Intl formatters costs ~0.1 ms, and Workers' free plan allows ~10 ms CPU.
const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' });
const shortMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });

const DAY = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const time = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** Today's UK date, YYYY-MM-DD. */
export const today = (now = new Date()) => ukDay.format(now);

/** True if `value` is a valid YYYY-MM-DD string. */
export function isIsoDay(value: string | null | undefined): value is string {
	if (!value || !ISO_DAY.test(value)) return false;
	const ms = time(value);
	return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

/** YYYY-MM-DD shifted by `by` days. */
export const addDays = (day: string, by: number) =>
	new Date(time(day) + by * DAY).toISOString().slice(0, 10);

/** Monday (YYYY-MM-DD) of the week containing `day`. */
export function mondayOf(day: string): string {
	const dow = new Date(`${day}T12:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
	const diff = dow === 0 ? -6 : 1 - dow;
	return addDays(day, diff);
}

/** The 7 YYYY-MM-DD dates for a week starting on Monday `weekStart`. */
export const weekDays = (weekStart: string) =>
	DAY_NAMES.map((name, i) => {
		const date = addDays(weekStart, i);
		return { index: i, name, date, dayNum: Number(date.slice(8, 10)) };
	});

/** "21–27 Dec" or "28 Dec–3 Jan". */
export function formatWeekRange(weekStart: string): string {
	const end = addDays(weekStart, 6);
	const sd = Number(weekStart.slice(8, 10));
	const ed = Number(end.slice(8, 10));
	const sm = shortMonth.format(new Date(`${weekStart}T12:00:00Z`));
	const em = shortMonth.format(new Date(`${end}T12:00:00Z`));
	return sm === em ? `${sd}–${ed} ${sm}` : `${sd} ${sm}–${ed} ${em}`;
}
