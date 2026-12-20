import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyFoodIntent} from '../server/services/aiAssistant.js';
test('classifies distinct French requests',()=>{
  assert.equal(classifyFoodIntent('Propose un menu de la semaine avec 200 DH'),'plan');
  assert.equal(classifyFoodIntent('Compare les prix du lait'),'prices');
  assert.equal(classifyFoodIntent('Quels produits expirent bientôt ?'),'expiry');
  assert.equal(classifyFoodIntent('Fais le bilan de mon budget'),'budget');
});
test('classifies English and Arabic food questions',()=>{
  assert.equal(classifyFoodIntent('Suggest a weekly meal plan'),'plan');
  assert.equal(classifyFoodIntent('قارن أسعار الحليب'),'prices');
  assert.equal(classifyFoodIntent('اقترح وصفة'),'recipe');
});
test('unrelated input has no food intent',()=>{
  assert.equal(classifyFoodIntent('Write a JavaScript program'),'unknown');
});
