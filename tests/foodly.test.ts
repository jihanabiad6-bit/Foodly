import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRecipeSafety } from '../server/services/foodSafety.js';
import { normalizePhysicalUnit, tryMergeQuantities, toLogicalShoppingMeasure } from '../server/services/units.js';

test('foodSafety: blocks dairy/milk synonyms when user is allergic to lait', () => {
  const res = checkRecipeSafety(
    {
      isVegetarian: true,
      allergens: [],
      ingredients: [{ name_fr: 'Fromage râpé', name_en: 'Grated cheese', name_ar: 'جبن' }],
      title: 'Pâtes au fromage',
    },
    { allergies: ['lait'], excludedFoods: [], dietaryPreference: 'balanced' }
  );
  assert.equal(res.safe, false);
});

test('foodSafety: blocks non-vegetarian recipes for vegetarian profile', () => {
  const res = checkRecipeSafety(
    { isVegetarian: false, allergens: [], ingredients: [{ name_fr: 'Blanc de poulet', name_en: 'Chicken' }] },
    { allergies: [], excludedFoods: [], dietaryPreference: 'vegetarian' }
  );
  assert.equal(res.safe, false);
});

test('units: normalizes and merges 750 mL + 0.5 L into 1.25 L', () => {
  const merged = tryMergeQuantities(750, 'mL', 0.5, 'L');
  assert.deepEqual(merged, { quantity: 1.25, unit: 'L' });

  const norm = normalizePhysicalUnit(1500, 'g');
  assert.deepEqual(norm, { quantity: 1.5, unit: 'kg' });
});

test('units: toLogicalShoppingMeasure converts liquids to L, produce & flour to kg, eggs to pièce', () => {
  assert.deepEqual(toLogicalShoppingMeasure('Lait', 250, 'mL', 'dairy'), { quantity: 0.25, unit: 'L' });
  assert.deepEqual(toLogicalShoppingMeasure('Tomates', 4, 'unit', 'fruits_veg'), { quantity: 0.6, unit: 'kg' });
  assert.deepEqual(toLogicalShoppingMeasure('Farine', 500, 'g', 'cereals'), { quantity: 0.5, unit: 'kg' });
  assert.deepEqual(toLogicalShoppingMeasure('Œufs', 6, 'unit', 'dairy'), { quantity: 6, unit: 'pièce' });
  assert.deepEqual(toLogicalShoppingMeasure('Thon en conserve', 2, 'unit', 'meat_fish'), { quantity: 2, unit: 'boîte' });
});
