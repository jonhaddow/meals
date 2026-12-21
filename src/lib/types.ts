export const INGREDIENT_GROUPS = ['fresh', 'cupboard', 'staple'] as const;
export type IngredientGroup = (typeof INGREDIENT_GROUPS)[number];
export type CheckGroup = IngredientGroup | 'quick';

export const PLAN_SLOTS = ['main', 'kids'] as const;
export type PlanSlot = (typeof PLAN_SLOTS)[number];

export const RECIPE_SOURCES = ['cookbook', 'app'] as const;
export type RecipeSource = (typeof RECIPE_SOURCES)[number];

export interface ImportIngredient {
	rawLine: string;
	itemKey: string;
	name: string;
	qty?: number | null;
	unit?: string | null;
	group: IngredientGroup;
	optional?: boolean;
}

export interface ImportRecipe {
	name: string;
	servings?: string | null;
	prepTime?: string | null;
	cookTime?: string | null;
	imageUrl?: string | null;
	tags?: string[];
	directions?: string[];
	hidden?: boolean;
	ingredients: ImportIngredient[];
}

export interface ImportBundle {
	version?: number;
	recipes: ImportRecipe[];
}

export interface CombinedIngredient {
	itemKey: string;
	name: string;
	group: CheckGroup;
	qtyLabel: string;
	sources: string[];
	rawLines: string[];
	optionalOnly: boolean;
	fromRecipe: boolean;
	have: boolean;
	bought: boolean;
}

export function slugify(input: string): string {
	return input
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/&/g, ' and ')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}
