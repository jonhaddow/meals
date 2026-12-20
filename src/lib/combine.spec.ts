import { describe, expect, it } from 'vitest';
import { combineIngredients, formatQtyBuckets } from './combine.ts';

describe('formatQtyBuckets', () => {
	it('adds metric quantities across g/kg', () => {
		expect(
			formatQtyBuckets([
				{ qty: 600, unit: 'g' },
				{ qty: 0.5, unit: 'kg' }
			])
		).toBe('1.1kg');
	});

	it('keeps incompatible units separate instead of guessing', () => {
		expect(
			formatQtyBuckets([
				{ qty: 400, unit: 'g' },
				{ qty: 2, unit: 'tins' }
			])
		).toBe('400g + 2 tins');
	});
});

describe('combineIngredients', () => {
	it('groups by itemKey, merges sources, and tracks have/bought flags', () => {
		const out = combineIngredients(
			[
				{
					recipeName: 'Pasta',
					rawLine: '2 cloves garlic',
					itemKey: 'garlic',
					name: 'Garlic',
					qty: 2,
					unit: 'clove',
					group: 'fresh',
					optional: false
				},
				{
					recipeName: 'Curry',
					rawLine: '3 cloves garlic',
					itemKey: 'garlic',
					name: 'Garlic',
					qty: 3,
					unit: 'clove',
					group: 'fresh',
					optional: false
				},
				{
					recipeName: 'Pasta',
					rawLine: 'Salt',
					itemKey: 'salt',
					name: 'Salt',
					qty: null,
					unit: null,
					group: 'staple',
					optional: false
				}
			],
			new Map([['salt', false]]),
			new Set()
		);

		expect(out).toHaveLength(2);
		expect(out[0].itemKey).toBe('garlic');
		expect(out[0].qtyLabel).toBe('5 cloves');
		expect(out[0].sources).toEqual(['Pasta', 'Curry']);
		expect(out[0].have).toBe(false);
		expect(out[1].itemKey).toBe('salt');
		expect(out[1].have).toBe(false);
	});

	it('defaults staples to have=false (unticked) until marked in kitchen', () => {
		const out = combineIngredients(
			[
				{
					recipeName: 'Pasta',
					rawLine: 'Olive oil',
					itemKey: 'olive oil',
					name: 'Olive oil',
					qty: null,
					unit: null,
					group: 'staple',
					optional: false
				}
			],
			new Map(),
			new Set()
		);
		expect(out[0].have).toBe(false);
	});
});
