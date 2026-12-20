CREATE TABLE `check_mark` (
	`week_start` text NOT NULL,
	`item_key` text NOT NULL,
	PRIMARY KEY(`week_start`, `item_key`)
);
--> statement-breakpoint
CREATE TABLE `extra_item` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`week_start` text NOT NULL,
	`label` text NOT NULL,
	`bought` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE INDEX `extra_week_idx` ON `extra_item` (`week_start`);--> statement-breakpoint
CREATE TABLE `plan_entry` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`week_start` text NOT NULL,
	`day` integer NOT NULL,
	`slot` text DEFAULT 'main' NOT NULL,
	`recipe_id` integer,
	`label` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipe`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `plan_week_idx` ON `plan_entry` (`week_start`,`day`,`sort_order`);--> statement-breakpoint
CREATE TABLE `quick_meal` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quick_meal_label_unique` ON `quick_meal` (`label`);--> statement-breakpoint
CREATE TABLE `recipe` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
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
CREATE UNIQUE INDEX `recipe_slug_unique` ON `recipe` (`slug`);--> statement-breakpoint
CREATE INDEX `recipe_hidden_idx` ON `recipe` (`hidden`,`name`);--> statement-breakpoint
CREATE TABLE `recipe_ingredient` (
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
	FOREIGN KEY (`recipe_id`) REFERENCES `recipe`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ri_recipe_idx` ON `recipe_ingredient` (`recipe_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `ri_item_idx` ON `recipe_ingredient` (`item_key`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `session_user_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE `shop_mark` (
	`week_start` text NOT NULL,
	`item_key` text NOT NULL,
	PRIMARY KEY(`week_start`, `item_key`)
);
--> statement-breakpoint
CREATE TABLE `user` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);