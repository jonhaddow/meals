CREATE TABLE `meals_check_mark` (
	`week_start` text NOT NULL,
	`item_key` text NOT NULL,
	`have` integer DEFAULT true NOT NULL,
	PRIMARY KEY(`week_start`, `item_key`)
);
--> statement-breakpoint
CREATE TABLE `meals_extra_item` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`week_start` text NOT NULL,
	`label` text NOT NULL,
	`bought` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `meals_extra_week_idx` ON `meals_extra_item` (`week_start`);--> statement-breakpoint
CREATE TABLE `meals_plan_entry` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`week_start` text NOT NULL,
	`day` integer NOT NULL,
	`slot` text DEFAULT 'main' NOT NULL,
	`recipe_id` integer,
	`label` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `meals_recipe`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `meals_plan_week_idx` ON `meals_plan_entry` (`week_start`,`day`,`sort_order`);--> statement-breakpoint
CREATE TABLE `meals_quick_meal` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`skip_shop` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meals_quick_meal_label_unique` ON `meals_quick_meal` (`label`);--> statement-breakpoint
CREATE TABLE `meals_recipe` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`source` text DEFAULT 'cookbook' NOT NULL,
	`servings` text,
	`prep_time` text,
	`cook_time` text,
	`image_url` text,
	`tags` text DEFAULT '[]' NOT NULL,
	`directions` text DEFAULT '[]' NOT NULL,
	`hidden` integer DEFAULT false NOT NULL,
	`source_hash` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meals_recipe_slug_unique` ON `meals_recipe` (`slug`);--> statement-breakpoint
CREATE INDEX `meals_recipe_hidden_idx` ON `meals_recipe` (`hidden`,`name`);--> statement-breakpoint
CREATE TABLE `meals_recipe_ingredient` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`recipe_id` integer NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`raw_line` text NOT NULL,
	`item_key` text NOT NULL,
	`name` text NOT NULL,
	`qty` real,
	`unit` text,
	`group` text DEFAULT 'cupboard' NOT NULL,
	`optional` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `meals_recipe`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `meals_ri_recipe_idx` ON `meals_recipe_ingredient` (`recipe_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `meals_ri_item_idx` ON `meals_recipe_ingredient` (`item_key`);--> statement-breakpoint
CREATE TABLE `meals_session` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `meals_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `meals_session_user_idx` ON `meals_session` (`user_id`);--> statement-breakpoint
CREATE TABLE `meals_shop_mark` (
	`week_start` text NOT NULL,
	`item_key` text NOT NULL,
	PRIMARY KEY(`week_start`, `item_key`)
);
--> statement-breakpoint
CREATE TABLE `meals_staple_item` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text NOT NULL,
	`item_key` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meals_staple_item_item_key_unique` ON `meals_staple_item` (`item_key`);--> statement-breakpoint
CREATE TABLE `meals_user` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meals_user_email_unique` ON `meals_user` (`email`);