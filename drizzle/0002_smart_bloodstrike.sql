CREATE TABLE `staple_item` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text NOT NULL,
	`item_key` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `staple_item_item_key_unique` ON `staple_item` (`item_key`);--> statement-breakpoint
ALTER TABLE `quick_meal` ADD `skip_shop` integer DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE `quick_meal` SET `skip_shop` = 1 WHERE lower(`label`) = 'leftovers';