import type { CheckGroup, CombinedIngredient } from './types.ts';

export interface IngredientOccurrence {
	recipeName: string;
	rawLine: string;
	itemKey: string;
	name: string;
	qty: number | null;
	unit: string | null;
	group: CheckGroup;
	optional: boolean;
	fromRecipe?: boolean;
}

const GROUP_RANK: Record<CheckGroup, number> = {
	fresh: 0,
	cupboard: 1,
	quick: 2,
	staple: 3
};

function fmtNum(n: number): string {
	const rounded = Math.round(n * 100) / 100;
	if (Number.isInteger(rounded)) return String(rounded);
	if (Math.abs(rounded - 0.5) < 0.01) return '½';
	if (Math.abs(rounded - 0.25) < 0.01) return '¼';
	if (Math.abs(rounded - 0.75) < 0.01) return '¾';
	return String(rounded).replace(/\.0+$/, '');
}

function normUnit(unit: string | null): string {
	if (!unit) return '';
	const u = unit.trim().toLowerCase();
	const aliases: Record<string, string> = {
		grams: 'g',
		gram: 'g',
		g: 'g',
		kilograms: 'kg',
		kilogram: 'kg',
		kg: 'kg',
		millilitres: 'ml',
		milliliters: 'ml',
		ml: 'ml',
		litres: 'l',
		liters: 'l',
		l: 'l',
		tablespoons: 'tbsp',
		tablespoon: 'tbsp',
		tbsp: 'tbsp',
		teaspoons: 'tsp',
		teaspoon: 'tsp',
		tsp: 'tsp',
		tins: 'tin',
		tin: 'tin',
		cans: 'tin',
		can: 'tin',
		cloves: 'clove',
		clove: 'clove',
		packs: 'pack',
		pack: 'pack',
		packets: 'pack',
		packet: 'pack',
		bunches: 'bunch',
		bunch: 'bunch',
		slices: 'slice',
		slice: 'slice',
		cups: 'cup',
		cup: 'cup'
	};
	return aliases[u] ?? u;
}

function formatBucket(qty: number, unit: string): string {
	if (!unit) return fmtNum(qty);
	if (unit === 'g' && qty >= 1000) return `${fmtNum(qty / 1000)}kg`;
	if (unit === 'ml' && qty >= 1000) return `${fmtNum(qty / 1000)}l`;
	if (['g', 'kg', 'ml', 'l'].includes(unit)) return `${fmtNum(qty)}${unit}`;
	const plural = qty !== 1 && !['tbsp', 'tsp'].includes(unit) && !unit.endsWith('s');
	return `${fmtNum(qty)} ${unit}${plural ? 's' : ''}`;
}

export function formatQtyBuckets(rows: Array<{ qty: number | null; unit: string | null }>): string {
	const totals = new Map<string, number>();
	let hasUnquantified = false;

	for (const r of rows) {
		if (r.qty == null || !Number.isFinite(r.qty) || r.qty <= 0) {
			hasUnquantified = true;
			continue;
		}
		let unit = normUnit(r.unit);
		let qty = r.qty;
		if (unit === 'kg') {
			qty *= 1000;
			unit = 'g';
		} else if (unit === 'l') {
			qty *= 1000;
			unit = 'ml';
		}
		totals.set(unit, (totals.get(unit) ?? 0) + qty);
	}

	if (totals.size === 0) return hasUnquantified ? '' : '';
	return [...totals.entries()].map(([unit, qty]) => formatBucket(qty, unit)).join(' + ');
}

/**
 * Combines structured ingredient occurrences from a week's planned recipes
 * into deterministic check/shop rows, sorted by group then name.
 */
export function combineIngredients(
	occurrences: IngredientOccurrence[],
	checkMarks: Map<string, boolean>,
	boughtKeys: Set<string>
): CombinedIngredient[] {
	const byKey = new Map<string, IngredientOccurrence[]>();
	for (const occ of occurrences) {
		const key = occ.itemKey.trim().toLowerCase();
		if (!key) continue;
		const list = byKey.get(key);
		if (list) list.push(occ);
		else byKey.set(key, [occ]);
	}

	const combined: CombinedIngredient[] = [];
	for (const [itemKey, rows] of byKey) {
		let group: CheckGroup = rows[0].group;
		let bestName = rows[0].name;
		let optionalOnly = true;
		let fromRecipe = false;
		const sourceSet = new Set<string>();
		const rawLines: string[] = [];

		for (const r of rows) {
			if (GROUP_RANK[r.group] < GROUP_RANK[group]) group = r.group;
			if (r.name.length < bestName.length && r.name.trim()) bestName = r.name;
			if (!r.optional) optionalOnly = false;
			if (r.fromRecipe !== false) fromRecipe = true;
			sourceSet.add(r.recipeName);
			if (!rawLines.includes(r.rawLine)) rawLines.push(r.rawLine);
		}

		const have = checkMarks.has(itemKey) ? checkMarks.get(itemKey)! : group === 'staple';

		combined.push({
			itemKey,
			name: bestName,
			group,
			qtyLabel: formatQtyBuckets(rows),
			sources: [...sourceSet],
			rawLines,
			optionalOnly,
			fromRecipe,
			have,
			bought: boughtKeys.has(itemKey)
		});
	}

	return combined.sort((a, b) => {
		const g = GROUP_RANK[a.group] - GROUP_RANK[b.group];
		return g !== 0 ? g : a.name.localeCompare(b.name, 'en-GB');
	});
}
