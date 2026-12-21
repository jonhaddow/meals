ALTER TABLE `recipe` ADD `source` text DEFAULT 'cookbook' NOT NULL;
--> statement-breakpoint
INSERT OR IGNORE INTO `recipe` (`name`, `slug`, `source`, `tags`, `directions`, `hidden`, `source_hash`, `updated_at`)
SELECT
	`label`,
	'meal-' || `id` || '-' || lower(replace(trim(`label`), ' ', '-')),
	'app',
	'[]',
	'[]',
	0,
	'quick-' || `id`,
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM `quick_meal`
WHERE `skip_shop` = 0;
--> statement-breakpoint
INSERT INTO `recipe_ingredient` (`recipe_id`, `sort_order`, `raw_line`, `item_key`, `name`, `qty`, `unit`, `group`, `optional`)
SELECT
	r.`id`,
	0,
	qm.`label`,
	lower(trim(qm.`label`)),
	qm.`label`,
	NULL,
	NULL,
	'fresh',
	0
FROM `quick_meal` qm
JOIN `recipe` r ON r.`source_hash` = 'quick-' || qm.`id` AND r.`source` = 'app'
WHERE qm.`skip_shop` = 0;
--> statement-breakpoint
UPDATE `plan_entry`
SET `recipe_id` = (
	SELECT r.`id`
	FROM `quick_meal` qm
	JOIN `recipe` r ON r.`source_hash` = 'quick-' || qm.`id` AND r.`source` = 'app'
	WHERE qm.`skip_shop` = 0 AND lower(trim(qm.`label`)) = lower(trim(`plan_entry`.`label`))
	LIMIT 1
)
WHERE `recipe_id` IS NULL
	AND EXISTS (
		SELECT 1
		FROM `quick_meal` qm
		JOIN `recipe` r ON r.`source_hash` = 'quick-' || qm.`id` AND r.`source` = 'app'
		WHERE qm.`skip_shop` = 0 AND lower(trim(qm.`label`)) = lower(trim(`plan_entry`.`label`))
	);