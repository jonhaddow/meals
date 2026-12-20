import {
	INGREDIENT_GROUPS,
	slugify,
	type ImportBundle,
	type ImportIngredient,
	type ImportRecipe
} from './types.ts';

const VALID_GROUPS = new Set<string>(INGREDIENT_GROUPS);

function asCleanString(v: unknown, maxLen = 500): string | null {
	if (typeof v !== 'string') return null;
	const s = v.trim();
	return s ? s.slice(0, maxLen) : null;
}

function isAllowedImageUrl(url: string | null): string | null {
	if (!url) return null;
	try {
		const parsed = new URL(url);
		if (parsed.protocol === 'https:' && parsed.hostname === 'media.cookbookmanager.com') {
			return parsed.toString();
		}
		return null;
	} catch {
		return null;
	}
}

export function validateImportBundle(
	raw: unknown
): { ok: true; bundle: ImportBundle } | { ok: false; error: string } {
	if (!raw || typeof raw !== 'object') return { ok: false, error: 'Expected a JSON object' };
	const obj = raw as Record<string, unknown>;
	if (!Array.isArray(obj.recipes)) return { ok: false, error: 'Missing recipes array' };
	if (obj.recipes.length > 1000)
		return { ok: false, error: 'Too many recipes in one import (max 1000)' };

	const recipes: ImportRecipe[] = [];
	const seenSlugs = new Set<string>();

	for (let i = 0; i < obj.recipes.length; i++) {
		const r: unknown = obj.recipes[i];
		if (!r || typeof r !== 'object')
			return { ok: false, error: `Recipe #${i + 1} is not an object` };
		const rec = r as Record<string, unknown>;
		const name = asCleanString(rec.name, 200);
		if (!name) return { ok: false, error: `Recipe #${i + 1} is missing a name` };

		const slug = slugify(name);
		if (!slug) return { ok: false, error: `Recipe "${name}" has an invalid name` };
		if (seenSlugs.has(slug)) continue; // keep first if duplicate in bundle
		seenSlugs.add(slug);

		const rawIngredients: unknown[] = Array.isArray(rec.ingredients)
			? (rec.ingredients as unknown[])
			: [];
		const ingredients: ImportIngredient[] = [];
		for (const item of rawIngredients) {
			if (!item || typeof item !== 'object') continue;
			const ing = item as Record<string, unknown>;
			const ingName = asCleanString(ing.name, 160);
			const itemKey =
				asCleanString(ing.itemKey, 120)?.toLowerCase() ??
				(ingName ? slugify(ingName).replaceAll('-', ' ') : null);
			const rawLine = asCleanString(ing.rawLine, 300) ?? ingName;
			if (!ingName || !itemKey || !rawLine) continue;

			const groupRaw = typeof ing.group === 'string' ? ing.group.toLowerCase() : 'cupboard';
			const group = VALID_GROUPS.has(groupRaw)
				? (groupRaw as ImportIngredient['group'])
				: 'cupboard';
			const qty =
				typeof ing.qty === 'number' && Number.isFinite(ing.qty) && ing.qty > 0 ? ing.qty : null;
			const unit = asCleanString(ing.unit, 32);

			ingredients.push({
				rawLine,
				itemKey,
				name: ingName,
				qty,
				unit,
				group,
				optional: Boolean(ing.optional)
			});
		}

		const tags = Array.isArray(rec.tags)
			? rec.tags
					.map((t) => asCleanString(t, 60))
					.filter((t): t is string => t !== null)
					.slice(0, 20)
			: [];
		const directions = Array.isArray(rec.directions)
			? rec.directions
					.map((d) => asCleanString(d, 4000))
					.filter((d): d is string => d !== null)
					.slice(0, 80)
			: [];

		recipes.push({
			name,
			servings: asCleanString(rec.servings, 60),
			prepTime: asCleanString(rec.prepTime, 32),
			cookTime: asCleanString(rec.cookTime, 32),
			imageUrl: isAllowedImageUrl(asCleanString(rec.imageUrl, 500)),
			tags,
			directions,
			hidden: Boolean(rec.hidden),
			ingredients
		});
	}

	return { ok: true, bundle: { version: 1, recipes } };
}
