import test from 'node:test';
import assert from 'node:assert/strict';
import {convertQuantity, ingredientKey, tryMergeQuantities} from '../server/services/units.js';
import {checkRecipeSafety} from '../server/services/foodSafety.js';
test('incompatible units cannot be deducted or merged',()=>{
  assert.equal(convertQuantity(2,'kg','L'),null);
  assert.equal(tryMergeQuantities(2,'piece',3,'kg'),null);
});
test('quantities retain precision and convert into the requested unit',()=>{
  assert.equal(convertQuantity(250,'g','kg'),0.25);
  assert.deepEqual(tryMergeQuantities(750,'mL',0.5,'L'),{quantity:1.25,unit:'L'});
  assert.equal(ingredientKey('Œufs'),ingredientKey('Oeufs'));
});
test('missing ingredients fail closed when allergies are recorded',()=>{
  assert.equal(checkRecipeSafety({ingredients:[]},{allergies:['milk'],excludedFoods:[],dietaryPreference:'balanced'}).safe,false);
});
