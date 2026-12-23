import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { INGREDIENT_GROUPS, PLAN_SLOTS, RECIPE_SOURCES } from '../../types.ts';

// Days are UK dates as YYYY-MM-DD text; times are ISO timestamps.

/** People who can sign in (Google accounts). */
export const user = sqliteTable('meals_user', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	email: text('email').notNull().unique(),
	name: text('name').notNull()
});

export type User = typeof user.$inferSelect;

/** Signed-in sessions. The id is the SHA-256 of the cookie's token, never the token itself. */
export const session = sqliteTable(
	'meals_session',
	{
		id: text('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		expiresAt: text('expires_at').notNull()
	},
	(t) => [index('meals_session_user_idx').on(t.userId)]
);

/** Recipes imported from CookBook JSON bundles or created directly in the app. */
export const recipe = sqliteTable(
	'meals_recipe',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		name: text('name').notNull(),
		slug: text('slug').notNull().unique(),
		source: text('source', { enum: RECIPE_SOURCES }).notNull().default('cookbook'),
		servings: text('servings'),
		prepTime: text('prep_time'),
		cookTime: text('cook_time'),
		imageUrl: text('image_url'),
		tags: text('tags').notNull().default('[]'),
		directions: text('directions').notNull().default('[]'),
		hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
		sourceHash: text('source_hash').notNull(),
		updatedAt: text('updated_at').notNull()
	},
	(t) => [index('meals_recipe_hidden_idx').on(t.hidden, t.name)]
);

export type Recipe = typeof recipe.$inferSelect;

/** Structured ingredients parsed once on import so weekly checklists stay deterministic. */
export const recipeIngredient = sqliteTable(
	'meals_recipe_ingredient',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		recipeId: integer('recipe_id')
			.notNull()
			.references(() => recipe.id, { onDelete: 'cascade' }),
		sortOrder: integer('sort_order').notNull().default(0),
		rawLine: text('raw_line').notNull(),
		itemKey: text('item_key').notNull(),
		name: text('name').notNull(),
		qty: real('qty'),
		unit: text('unit'),
		group: text('group', { enum: INGREDIENT_GROUPS }).notNull().default('cupboard'),
		optional: integer('optional', { mode: 'boolean' }).notNull().default(false)
	},
	(t) => [
		index('meals_ri_recipe_idx').on(t.recipeId, t.sortOrder),
		index('meals_ri_item_idx').on(t.itemKey)
	]
);

export type RecipeIngredient = typeof recipeIngredient.$inferSelect;

/** Reusable non-recipe quick meal chips (e.g. Pizza, Oven food). */
export const quickMeal = sqliteTable('meals_quick_meal', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	label: text('label').notNull().unique(),
	sortOrder: integer('sort_order').notNull().default(0),
	skipShop: integer('skip_shop', { mode: 'boolean' }).notNull().default(false)
});

export type QuickMeal = typeof quickMeal.$inferSelect;

/** Standing household staples checked each week to ensure they are topped up. */
export const stapleItem = sqliteTable('meals_staple_item', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	label: text('label').notNull(),
	itemKey: text('item_key').notNull().unique()
});

export type StapleItem = typeof stapleItem.$inferSelect;

/** Planned entries for each day (0 = Mon .. 6 = Sun) of a week starting on Monday. */
export const planEntry = sqliteTable(
	'meals_plan_entry',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		weekStart: text('week_start').notNull(),
		day: integer('day').notNull(),
		slot: text('slot', { enum: PLAN_SLOTS }).notNull().default('main'),
		recipeId: integer('recipe_id').references(() => recipe.id, { onDelete: 'set null' }),
		label: text('label').notNull(),
		sortOrder: integer('sort_order').notNull().default(0)
	},
	(t) => [index('meals_plan_week_idx').on(t.weekStart, t.day, t.sortOrder)]
);

export type PlanEntry = typeof planEntry.$inferSelect;

/** Kitchen-stock ticks per week (all items default to have=false until ticked). */
export const checkMark = sqliteTable(
	'meals_check_mark',
	{
		weekStart: text('week_start').notNull(),
		itemKey: text('item_key').notNull(),
		have: integer('have', { mode: 'boolean' }).notNull().default(true)
	},
	(t) => [primaryKey({ columns: [t.weekStart, t.itemKey] })]
);

/** Manual extra items added to a week's list (e.g. milk, bread). */
export const extraItem = sqliteTable(
	'meals_extra_item',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		weekStart: text('week_start').notNull(),
		label: text('label').notNull(),
		bought: integer('bought', { mode: 'boolean' }).notNull().default(false)
	},
	(t) => [index('meals_extra_week_idx').on(t.weekStart)]
);

export type ExtraItem = typeof extraItem.$inferSelect;

/** Ingredient keys ticked off on the Shop list for a given week. */
export const shopMark = sqliteTable(
	'meals_shop_mark',
	{
		weekStart: text('week_start').notNull(),
		itemKey: text('item_key').notNull()
	},
	(t) => [primaryKey({ columns: [t.weekStart, t.itemKey] })]
);
