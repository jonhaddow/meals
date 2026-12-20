INSERT INTO user (email, name) VALUES ('alex@example.com', 'Alex');

INSERT INTO quick_meal (label, sort_order, skip_shop) VALUES
	('Pizza', 0, 0),
	('Fish fingers', 1, 0),
	('Leftovers', 2, 1);

INSERT INTO staple_item (label, item_key, sort_order) VALUES
	('Olive oil', 'olive oil', 0),
	('Eggs', 'eggs', 1);

INSERT INTO recipe (name, slug, servings, tags, directions, hidden, source_hash, updated_at) VALUES
	('Tomato Pasta', 'tomato-pasta', '4 servings', '["Pasta"]', '["Boil pasta.", "Warm tomatoes with garlic and stir through."]', 0, 'seed1', '2026-12-20T00:00:00.000Z'),
	('Veg Curry', 'veg-curry', '4 servings', '["Curry"]', '["Fry garlic and veg.", "Add coconut milk and simmer."]', 0, 'seed2', '2026-12-20T00:00:00.000Z');

INSERT INTO recipe_ingredient (recipe_id, sort_order, raw_line, item_key, name, qty, unit, "group", optional) VALUES
	(1, 0, '400 g pasta', 'pasta', 'Pasta', 400, 'g', 'cupboard', 0),
	(1, 1, '1 tin chopped tomatoes', 'chopped tomatoes', 'Chopped tomatoes', 1, 'tin', 'cupboard', 0),
	(1, 2, '2 cloves garlic', 'garlic', 'Garlic', 2, 'clove', 'fresh', 0),
	(1, 3, 'Salt and pepper', 'salt and pepper', 'Salt & pepper', NULL, NULL, 'staple', 0),
	(2, 0, '2 cloves garlic', 'garlic', 'Garlic', 2, 'clove', 'fresh', 0),
	(2, 1, '1 tin coconut milk', 'coconut milk', 'Coconut milk', 1, 'tin', 'cupboard', 0),
	(2, 2, '1 aubergine', 'aubergine', 'Aubergine', 1, NULL, 'fresh', 0),
	(2, 3, '1 tin chopped tomatoes', 'chopped tomatoes', 'Chopped tomatoes', 1, 'tin', 'cupboard', 0);
