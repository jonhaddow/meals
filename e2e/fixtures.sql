INSERT INTO meals_user (email, name) VALUES ('alex@example.com', 'Alex');

INSERT INTO meals_staple_item (label, item_key) VALUES
	('Olive oil', 'olive oil'),
	('Eggs', 'eggs');

INSERT INTO meals_recipe (name, slug, source, servings, tags, directions, hidden, source_hash, updated_at) VALUES
	('Tomato Pasta', 'tomato-pasta', 'cookbook', '4 servings', '["Pasta"]', '["Boil pasta.", "Warm tomatoes with garlic and stir through."]', 0, 'seed1', '2026-12-20T00:00:00.000Z'),
	('Veg Curry', 'veg-curry', 'cookbook', '4 servings', '["Curry"]', '["Fry garlic and veg.", "Add coconut milk and simmer."]', 0, 'seed2', '2026-12-20T00:00:00.000Z'),
	('Burgers', 'burgers', 'app', NULL, '[]', '[]', 0, 'app', '2026-12-20T00:00:00.000Z');

INSERT INTO meals_recipe_ingredient (recipe_id, sort_order, raw_line, item_key, name, qty, unit, "group", optional) VALUES
	(1, 0, '400 g pasta', 'pasta', 'Pasta', 400, 'g', 'cupboard', 0),
	(1, 1, '1 tin chopped tomatoes', 'chopped tomatoes', 'Chopped tomatoes', 1, 'tin', 'cupboard', 0),
	(1, 2, '2 cloves garlic', 'garlic', 'Garlic', 2, 'clove', 'fresh', 0),
	(1, 3, 'Salt and pepper', 'salt and pepper', 'Salt & pepper', NULL, NULL, 'staple', 0),
	(2, 0, '2 cloves garlic', 'garlic', 'Garlic', 2, 'clove', 'fresh', 0),
	(2, 1, '1 tin coconut milk', 'coconut milk', 'Coconut milk', 1, 'tin', 'cupboard', 0),
	(2, 2, '1 aubergine', 'aubergine', 'Aubergine', 1, NULL, 'fresh', 0),
	(2, 3, '1 tin chopped tomatoes', 'chopped tomatoes', 'Chopped tomatoes', 1, 'tin', 'cupboard', 0),
	(3, 0, 'Chips', 'chips', 'Chips', NULL, NULL, 'fresh', 0),
	(3, 1, 'Burger rolls', 'burger rolls', 'Burger rolls', NULL, NULL, 'fresh', 0),
	(3, 2, 'Beans', 'beans', 'Beans', NULL, NULL, 'cupboard', 0);
