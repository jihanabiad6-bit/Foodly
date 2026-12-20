import { Router, type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import db from '../db.js';
import { requireAuth, requireAdmin, verifyToken } from '../auth.js';
import { checkRecipeSafety, SafetyProfile } from '../services/foodSafety.js';
import { canonicalUnit, normalizePhysicalUnit, tryMergeQuantities, convertQuantity, ingredientKey, toLogicalShoppingMeasure } from '../services/units.js';
import { generateAiReply } from '../services/aiAssistant.js';
import { generatePersonalizedNotificationsForUser } from '../services/notifications.js';

const router = Router();
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const numOrNull = (v: unknown): number | null => (v != null && v !== '' ? Number(v) : null);

function getUserSafetyProfile(userId: string): SafetyProfile {
  const prefs = db
    .prepare('SELECT allergies, excluded_foods, dietary_preference FROM user_preferences WHERE user_id = ?')
    .get(userId) as { allergies?: string; excluded_foods?: string; dietary_preference?: string } | undefined;
  return {
    allergies: JSON.parse(prefs?.allergies || '[]'),
    excludedFoods: JSON.parse(prefs?.excluded_foods || '[]'),
    dietaryPreference: prefs?.dietary_preference || 'balanced',
  };
}

// Helper: compute inventory status
function computeInventoryStatus(item: { quantity: number; low_stock_threshold: number; expiration_date: string | null }) {
  if (item.expiration_date) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(item.expiration_date);
    exp.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((exp.getTime() - today.getTime()) / 86400_000);
    if (diffDays < 0) return 'expired';
    if (diffDays <= 3) return 'expiring_soon';
  }
  if (item.quantity <= item.low_stock_threshold) return 'low_stock';
  return 'fresh';
}

// Helper: check & trigger budget alerts (50%, 80%, 100%)
function checkBudgetAlerts(userId: string) {
  const prefs = db.prepare('SELECT monthly_budget_mad FROM user_preferences WHERE user_id = ?').get(userId) as
    | { monthly_budget_mad: number }
    | undefined;
  if (!prefs || prefs.monthly_budget_mad <= 0) return;

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const spentRow = db
    .prepare("SELECT COALESCE(SUM(amount_mad), 0) as total FROM expenses WHERE user_id = ? AND expense_date LIKE ?")
    .get(userId, `${monthPrefix}%`) as { total: number };

  const pct = (spentRow.total / prefs.monthly_budget_mad) * 100;
  const thresholds = [100, 80, 50];
  for (const t of thresholds) {
    if (pct >= t) {
      const tag = `(${monthPrefix} - ${t}%)`;
      const exists = db
        .prepare("SELECT id FROM notifications WHERE user_id = ? AND type = 'budget' AND title LIKE ?")
        .get(userId, `%${tag}%`);
      if (!exists) {
        db.prepare('INSERT INTO notifications (id, user_id, type, title, message) VALUES (?, ?, ?, ?, ?)').run(
          crypto.randomUUID(),
          userId,
          'budget',
          `Alerte budget ${t}% ${tag}`,
          `Vous avez utilisé ${pct.toFixed(0)}% de votre budget mensuel (${spentRow.total.toFixed(2)} / ${prefs.monthly_budget_mad.toFixed(2)} DH).`
        );
      }
      break;
    }
  }
}

// ==========================================
// 1. ONBOARDING
// ==========================================
router.post('/onboarding', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const b = req.body as Record<string, unknown>;

  db.prepare(`
    UPDATE user_preferences SET
      household_size = COALESCE(?, household_size),
      preferred_meal_types = COALESCE(?, preferred_meal_types),
      cooking_skill = COALESCE(?, cooking_skill),
      max_cooking_time_min = COALESCE(?, max_cooking_time_min),
      preferred_cuisines = COALESCE(?, preferred_cuisines),
      dietary_preference = COALESCE(?, dietary_preference),
      allergies = COALESCE(?, allergies),
      excluded_foods = COALESCE(?, excluded_foods),
      monthly_budget_mad = COALESCE(?, monthly_budget_mad),
      weekly_budget_mad = COALESCE(?, weekly_budget_mad),
      spending_frequency = COALESCE(?, spending_frequency),
      preferred_supermarkets = COALESCE(?, preferred_supermarkets),
      preferred_categories = COALESCE(?, preferred_categories),
      shopping_frequency = COALESCE(?, shopping_frequency),
      updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    numOrNull(b.householdSize),
    b.preferredMealTypes ? JSON.stringify(b.preferredMealTypes) : null,
    strOrNull(b.cookingSkill),
    numOrNull(b.maxCookingTimeMin),
    b.preferredCuisines ? JSON.stringify(b.preferredCuisines) : null,
    strOrNull(b.dietaryPreference),
    b.allergies ? JSON.stringify(b.allergies) : null,
    b.excludedFoods ? JSON.stringify(b.excludedFoods) : null,
    numOrNull(b.monthlyBudgetMad),
    numOrNull(b.weeklyBudgetMad),
    strOrNull(b.spendingFrequency),
    b.preferredSupermarkets ? JSON.stringify(b.preferredSupermarkets) : null,
    b.preferredCategories ? JSON.stringify(b.preferredCategories) : null,
    strOrNull(b.shoppingFrequency),
    userId
  );

  db.prepare("UPDATE users SET onboarding_completed = 1, updated_at = datetime('now') WHERE id = ?").run(userId);
  return res.json({ completed: true });
});

// ==========================================
// 2. RECIPES (Public preview + Auth full)
// ==========================================
router.get('/recipes', (req, res) => {
  const { cuisine, maxPrice, maxTime, mealType, difficulty, vegetarian, studentFriendly, search, ingredient, respectProfile } =
    req.query as Record<string, string | undefined>;

  const rows = db.prepare('SELECT * FROM recipes WHERE is_published = 1 ORDER BY created_at DESC').all() as Array<
    Record<string, unknown>
  >;

  let favSet = new Set<string>();
  let safetyProfile: SafetyProfile | null = null;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const payload = JSON.parse(Buffer.from(authHeader.split('.')[1], 'base64url').toString('utf8'));
      if (payload?.sub) {
        const favs = db.prepare('SELECT recipe_id FROM recipe_favorites WHERE user_id = ?').all(payload.sub) as Array<{
          recipe_id: string;
        }>;
        favSet = new Set(favs.map((f) => f.recipe_id));
        if (respectProfile !== 'false') {
          safetyProfile = getUserSafetyProfile(payload.sub);
        }
      }
    } catch {
      // ignore
    }
  }

  let safetyFilteredCount = 0;
  const parsed = rows
    .map((r) => {
      const translations = JSON.parse(r.translations_json as string);
      const ingredients = JSON.parse(r.ingredients_json as string);
      const allergens = JSON.parse((r.allergens as string) || '[]') as string[];
      const isVeg = Boolean(r.is_vegetarian);
      const safetyCheck = safetyProfile
        ? checkRecipeSafety({ isVegetarian: isVeg, allergens, ingredients, title: translations?.fr?.title }, safetyProfile)
        : { safe: true, reasons: [] };
      return {
        id: r.id as string,
        slug: r.slug as string,
        cuisine: r.cuisine as string,
        countryOfOrigin: r.country_of_origin as string,
        imageUrl: r.image_url as string,
        imageCredit: r.image_credit_json ? JSON.parse(r.image_credit_json as string) : null,
        prepTimeMin: r.prep_time_min as number,
        cookTimeMin: r.cook_time_min as number,
        totalTimeMin: (r.prep_time_min as number) + (r.cook_time_min as number),
        servings: r.servings as number,
        difficulty: r.difficulty as string,
        estimatedPriceMad: r.estimated_price_mad as number,
        pricePerServingMad: r.price_per_serving_mad as number,
        mealType: r.meal_type as string,
        isVegetarian: isVeg,
        isHalal: Boolean(r.is_halal),
        isStudentFriendly: Boolean(r.is_student_friendly),
        allergens,
        caloriesKcal: r.calories_kcal as number,
        proteinG: r.protein_g as number,
        carbsG: r.carbs_g as number,
        fatG: r.fat_g as number,
        translations,
        ingredients,
        steps: JSON.parse(r.steps_json as string),
        isFavorite: favSet.has(r.id as string),
        isSafeForProfile: safetyCheck.safe,
      };
    })
    .filter((r) => {
      if (!r.isSafeForProfile) {
        safetyFilteredCount++;
        return false;
      }
      if (cuisine && cuisine !== 'all' && r.cuisine !== cuisine) return false;
      if (mealType && mealType !== 'all' && r.mealType !== mealType) return false;
      if (difficulty && difficulty !== 'all' && r.difficulty !== difficulty) return false;
      if (vegetarian === 'true' && !r.isVegetarian) return false;
      if (studentFriendly === 'true' && !r.isStudentFriendly) return false;
      if (maxPrice && r.estimatedPriceMad > Number(maxPrice)) return false;
      if (maxTime && r.totalTimeMin > Number(maxTime)) return false;
      if (search) {
        const q = search.toLowerCase();
        const t = r.translations;
        const match =
          t.fr.title.toLowerCase().includes(q) ||
          t.en.title.toLowerCase().includes(q) ||
          t.ar.title.includes(q) ||
          r.cuisine.toLowerCase().includes(q) ||
          r.countryOfOrigin.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (ingredient) {
        const iq = ingredient.toLowerCase();
        const hasIng = r.ingredients.some(
          (ing: { name_fr: string; name_en: string; name_ar: string }) =>
            ing.name_fr.toLowerCase().includes(iq) ||
            ing.name_en.toLowerCase().includes(iq) ||
            ing.name_ar.includes(iq)
        );
        if (!hasIng) return false;
      }
      return true;
    });

  return res.json({ recipes: parsed, total: parsed.length, safetyFilteredCount });
});

router.post('/recipes/:id/favorite', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const recipeId = String(req.params.id);
  const existing = db
    .prepare('SELECT 1 FROM recipe_favorites WHERE user_id = ? AND recipe_id = ?')
    .get(userId, recipeId);
  if (existing) {
    db.prepare('DELETE FROM recipe_favorites WHERE user_id = ? AND recipe_id = ?').run(userId, recipeId);
    return res.json({ isFavorite: false });
  }
  db.prepare('INSERT INTO recipe_favorites (user_id, recipe_id) VALUES (?, ?)').run(userId, recipeId);
  return res.json({ isFavorite: true });
});

// ==========================================
// 3. MEAL PLANNER & SMART 7-DAY GENERATOR
// ==========================================
router.get('/meal-plans', requireAuth, (req, res) => {
  const userId = req.user!.id;
  let plan = db
    .prepare('SELECT * FROM meal_plans WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC LIMIT 1')
    .get(userId) as Record<string, unknown> | undefined;

  if (!plan) {
    const planId = crypto.randomUUID();
    const weekStart = new Date().toISOString().slice(0, 10);
    db.prepare('INSERT INTO meal_plans (id, user_id, title, week_start_date, target_budget_mad, household_size) VALUES (?, ?, ?, ?, ?, ?)').run(
      planId,
      userId,
      'Plan de la semaine',
      weekStart,
      250,
      1
    );
    plan = db.prepare('SELECT * FROM meal_plans WHERE id = ?').get(planId) as Record<string, unknown>;
  }

  const meals = db
    .prepare(`
      SELECT pm.*, r.slug as recipe_slug, r.cuisine, r.image_url, r.translations_json, r.prep_time_min, r.cook_time_min
      FROM planned_meals pm
      LEFT JOIN recipes r ON r.id = pm.recipe_id
      WHERE pm.meal_plan_id = ?
      ORDER BY pm.day_of_week ASC, pm.meal_slot ASC
    `)
    .all(plan.id as string) as Array<Record<string, unknown>>;

  const formattedMeals = meals.map((m) => ({
    id: m.id,
    mealPlanId: m.meal_plan_id,
    recipeId: m.recipe_id,
    customTitle: m.custom_title,
    dayOfWeek: m.day_of_week,
    mealSlot: m.meal_slot,
    servings: m.servings,
    estimatedCostMad: m.estimated_cost_mad,
    isCompleted: Boolean(m.is_completed),
    notes: m.notes,
    recipe: m.recipe_id
      ? {
          slug: m.recipe_slug,
          cuisine: m.cuisine,
          imageUrl: m.image_url,
          translations: JSON.parse((m.translations_json as string) || '{}'),
          totalTimeMin: ((m.prep_time_min as number) || 0) + ((m.cook_time_min as number) || 0),
        }
      : null,
  }));

  const weeklyTotal = formattedMeals.reduce((sum, m) => sum + Number(m.estimatedCostMad || 0), 0);

  return res.json({
    plan: {
      id: plan.id,
      title: plan.title,
      weekStartDate: plan.week_start_date,
      targetBudgetMad: plan.target_budget_mad,
      householdSize: plan.household_size,
      weeklyTotalMad: Number(weeklyTotal.toFixed(2)),
    },
    meals: formattedMeals,
  });
});

router.get('/meal-plans/suggestions', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const slot = String(req.query.slot || 'lunch');
  if (!['breakfast','lunch','dinner','snack'].includes(slot)) return res.status(400).json({error:'Invalid meal category'});
  const safety = getUserSafetyProfile(userId);
  const prefs = db.prepare('SELECT preferred_cuisines, max_cooking_time_min FROM user_preferences WHERE user_id = ?').get(userId) as
    | { preferred_cuisines?: string; max_cooking_time_min?: number }
    | undefined;
  const prefCuisines: string[] = JSON.parse(prefs?.preferred_cuisines || '[]');
  const invItems = db.prepare('SELECT name FROM inventory_items WHERE user_id = ? AND quantity > 0').all(userId) as Array<{ name: string }>;
  const invKeywords = invItems.map((i) => i.name.toLowerCase());

  const rows = db.prepare('SELECT * FROM recipes WHERE is_published = 1 AND meal_type = ?').all(slot) as Array<Record<string, unknown>>;
  const safe = rows
    .map((r) => {
      const translations = JSON.parse(r.translations_json as string);
      const ingredients = JSON.parse(r.ingredients_json as string) as Array<{ name_fr: string; name_en: string; name_ar: string }>;
      const allergens = JSON.parse((r.allergens as string) || '[]') as string[];
      const check = checkRecipeSafety(
        { isVegetarian: Boolean(r.is_vegetarian), allergens, ingredients, title: translations?.fr?.title },
        safety
      );
      if (!check.safe) return null;
      const invMatch = ingredients.filter((ing) =>
        invKeywords.some((kw) => ing.name_fr.toLowerCase().includes(kw) || ing.name_en.toLowerCase().includes(kw))
      ).length;
      const cuisineBonus = prefCuisines.includes(r.cuisine as string) ? 8 : 0;
      const score = invMatch * 10 + cuisineBonus - (r.price_per_serving_mad as number) * 0.3;
      return {
        id: r.id as string,
        cuisine: r.cuisine as string,
        imageUrl: r.image_url as string,
        mealType: r.meal_type as string,
        pricePerServingMad: r.price_per_serving_mad as number,
        totalTimeMin: (r.prep_time_min as number) + (r.cook_time_min as number),
        translations,
        score,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score);

  return res.json({
    slot,
    suggestions: safe,
    emptyReason:
      safe.length === 0
        ? 'Aucune recette compatible avec vos allergies et préférences n’est disponible pour cette catégorie.'
        : null,
  });
});

router.post('/meal-plans/meals', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const { recipeId, customTitle, dayOfWeek, mealSlot, servings = 1 } = req.body as {
    recipeId?: string;
    customTitle?: string;
    dayOfWeek: number;
    mealSlot: string;
    servings?: number;
  };
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7 ||
      !['breakfast','lunch','dinner','snack'].includes(mealSlot) ||
      !Number.isInteger(servings) || servings < 1 || servings > 100)
    return res.status(400).json({error:'Invalid meal details'});
  if (!recipeId) return res.status(400).json({error:'Select a recipe to validate food restrictions'});

  let cost = 15;
  if (recipeId) {
    const rec = db.prepare('SELECT * FROM recipes WHERE id = ? AND is_published = 1').get(recipeId) as Record<string, unknown> | undefined;
    if (!rec) return res.status(404).json({ error: 'Recette introuvable' });
    if (rec.meal_type !== mealSlot) return res.status(400).json({error:'Recipe does not match meal category'});
    const safety = getUserSafetyProfile(userId);
    const tr = JSON.parse(rec.translations_json as string);
    const check = checkRecipeSafety(
      {
        isVegetarian: Boolean(rec.is_vegetarian),
        allergens: JSON.parse((rec.allergens as string) || '[]'),
        ingredients: JSON.parse((rec.ingredients_json as string) || '[]'),
        title: tr?.fr?.title,
      },
      safety
    );
    if (!check.safe) {
      return res.status(400).json({
        error: `Sécurité alimentaire : cette recette est incompatible avec votre profil (${check.reasons.join(', ')}).`,
      });
    }
    cost = Number(((rec.price_per_serving_mad as number) * servings).toFixed(2));
  }

  let plan = db.prepare('SELECT id FROM meal_plans WHERE user_id = ? AND is_active = 1 LIMIT 1').get(userId) as
    | { id: string }
    | undefined;
  if (!plan) {
    const pid = crypto.randomUUID();
    db.prepare('INSERT INTO meal_plans (id, user_id, title, week_start_date) VALUES (?, ?, ?, ?)').run(
      pid,
      userId,
      'Plan de la semaine',
      new Date().toISOString().slice(0, 10)
    );
    plan = { id: pid };
  }

  const id = crypto.randomUUID();
  db.prepare(
    'INSERT INTO planned_meals (id, meal_plan_id, recipe_id, custom_title, day_of_week, meal_slot, servings, estimated_cost_mad) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, plan.id, recipeId ?? null, customTitle ?? null, dayOfWeek, mealSlot, servings, cost);

  return res.status(201).json({ id, estimatedCostMad: cost });
});

router.patch('/meal-plans/meals/:id', requireAuth, (req, res) => {
  const { recipeId, dayOfWeek, mealSlot, servings, isCompleted } = req.body as {
    recipeId?: string;
    dayOfWeek?: number;
    mealSlot?: string;
    servings?: number;
    isCompleted?: boolean;
  };
  const current = db.prepare('SELECT pm.* FROM planned_meals pm JOIN meal_plans mp ON mp.id=pm.meal_plan_id WHERE pm.id=? AND mp.user_id=?')
    .get(String(req.params.id),req.user!.id) as {meal_slot:string; recipe_id:string|null} | undefined;
  if (!current) return res.status(404).json({error:'Meal not found'});
  if ((dayOfWeek !== undefined && (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7)) ||
      (servings !== undefined && (!Number.isInteger(servings) || servings < 1 || servings > 100)) ||
      (mealSlot !== undefined && !['breakfast','lunch','dinner','snack'].includes(mealSlot)))
    return res.status(400).json({error:'Invalid meal details'});
  const effectiveRecipe = recipeId || current.recipe_id;
  if (effectiveRecipe) {
    const category = db.prepare('SELECT meal_type FROM recipes WHERE id=? AND is_published=1').get(effectiveRecipe) as {meal_type:string} | undefined;
    if (!category || category.meal_type !== (mealSlot || current.meal_slot))
      return res.status(400).json({error:'Recipe does not match meal category'});
  }

  let newCost: number | null = null;
  if (recipeId) {
    const rec = db.prepare('SELECT * FROM recipes WHERE id = ?').get(recipeId) as Record<string, unknown> | undefined;
    if (!rec) return res.status(404).json({ error: 'Recette introuvable' });
    const safety = getUserSafetyProfile(req.user!.id);
    const tr = JSON.parse(rec.translations_json as string);
    const check = checkRecipeSafety(
      {
        isVegetarian: Boolean(rec.is_vegetarian),
        allergens: JSON.parse((rec.allergens as string) || '[]'),
        ingredients: JSON.parse((rec.ingredients_json as string) || '[]'),
        title: tr?.fr?.title,
      },
      safety
    );
    if (!check.safe) {
      return res.status(400).json({
        error: `Sécurité alimentaire : cette recette est incompatible avec votre profil (${check.reasons.join(', ')}).`,
      });
    }
    newCost = Number(((rec.price_per_serving_mad as number) * (servings || 1)).toFixed(2));
  }

  db.prepare(`
    UPDATE planned_meals SET
      recipe_id = COALESCE(?, recipe_id),
      estimated_cost_mad = COALESCE(?, estimated_cost_mad),
      day_of_week = COALESCE(?, day_of_week),
      meal_slot = COALESCE(?, meal_slot),
      servings = COALESCE(?, servings),
      is_completed = COALESCE(?, is_completed)
    WHERE id = ? AND meal_plan_id IN (SELECT id FROM meal_plans WHERE user_id = ?)
  `).run(
    recipeId ?? null,
    newCost,
    dayOfWeek ?? null,
    mealSlot ?? null,
    servings ?? null,
    typeof isCompleted === 'boolean' ? (isCompleted ? 1 : 0) : null,
    String(req.params.id),
    req.user!.id
  );
  return res.json({ updated: true });
});

router.delete('/meal-plans/meals/:id', requireAuth, (req, res) => {
  db.prepare(
    'DELETE FROM planned_meals WHERE id = ? AND meal_plan_id IN (SELECT id FROM meal_plans WHERE user_id = ?)'
  ).run(String(req.params.id), req.user!.id);
  return res.json({ deleted: true });
});

router.post('/meal-plans/generate', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const {
    weeklyBudgetMad = 250,
    householdSize = 1,
    cuisines = [],
    vegetarianOnly = false,
    maxTimeMin = 45,
  } = req.body as {
    weeklyBudgetMad?: number;
    householdSize?: number;
    cuisines?: string[];
    vegetarianOnly?: boolean;
    maxTimeMin?: number;
  };

  let plan = db.prepare('SELECT id FROM meal_plans WHERE user_id = ? AND is_active = 1 LIMIT 1').get(userId) as
    | { id: string }
    | undefined;
  if (!plan) {
    const pid = crypto.randomUUID();
    db.prepare('INSERT INTO meal_plans (id, user_id, title, week_start_date) VALUES (?, ?, ?, ?)').run(
      pid,
      userId,
      'Plan intelligent 7 jours',
      new Date().toISOString().slice(0, 10)
    );
    plan = { id: pid };
  }

  db.prepare('UPDATE meal_plans SET target_budget_mad = ?, household_size = ? WHERE id = ?').run(
    weeklyBudgetMad,
    householdSize,
    plan.id
  );
  db.prepare('DELETE FROM planned_meals WHERE meal_plan_id = ?').run(plan.id);

  // Get inventory names to prioritize anti-waste recipes
  const invItems = db.prepare('SELECT name FROM inventory_items WHERE user_id = ? AND quantity > 0').all(userId) as Array<{
    name: string;
  }>;
  const invKeywords = invItems.map((i) => i.name.toLowerCase());

  const safety = getUserSafetyProfile(userId);
  const allRecipes = db.prepare('SELECT * FROM recipes WHERE is_published = 1').all() as Array<Record<string, unknown>>;
  const safeAll = allRecipes.filter((r) => {
    const tr = JSON.parse(r.translations_json as string);
    return checkRecipeSafety(
      {
        isVegetarian: Boolean(r.is_vegetarian),
        allergens: JSON.parse((r.allergens as string) || '[]'),
        ingredients: JSON.parse((r.ingredients_json as string) || '[]'),
        title: tr?.fr?.title,
      },
      safety
    ).safe;
  });

  if (safeAll.length === 0) {
    return res.status(400).json({
      error: 'Aucune recette compatible avec vos allergies et restrictions alimentaires n’est disponible pour générer un planning sûr.',
    });
  }

  const filtered = safeAll.filter((r) => {
    if (vegetarianOnly && !r.is_vegetarian) return false;
    if ((r.prep_time_min as number) + (r.cook_time_min as number) > maxTimeMin) return false;
    if (cuisines.length > 0 && !cuisines.includes(r.cuisine as string)) return false;
    return true;
  });

  const pool = filtered.length >= 6 ? filtered : safeAll;

  // Score recipes: favor budget-friendly + matching inventory
  const scored = pool
    .map((r) => {
      const ings = JSON.parse(r.ingredients_json as string) as Array<{ name_fr: string; name_en: string }>;
      const invMatch = ings.filter((ing) =>
        invKeywords.some((kw) => ing.name_fr.toLowerCase().includes(kw) || ing.name_en.toLowerCase().includes(kw))
      ).length;
      const costPerPortion = r.price_per_serving_mad as number;
      return { r, score: invMatch * 10 - costPerPortion * 0.4 + Math.random() * 4 };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.r);

  const slots: Array<'breakfast' | 'lunch' | 'dinner'> = ['breakfast', 'lunch', 'dinner'];
  const insertMeal = db.prepare(
    'INSERT INTO planned_meals (id, meal_plan_id, recipe_id, day_of_week, meal_slot, servings, estimated_cost_mad) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  let runningTotal = 0;
  for (let day = 1; day <= 7; day++) {
    for (const slot of slots) {
      const slotPool = scored.filter((r) => r.meal_type === slot);
      const candidates = slotPool.length > 0 ? slotPool : scored;
      // Pick cheapest if nearing budget
      const pick =
        runningTotal > weeklyBudgetMad * 0.75
          ? [...candidates].sort((a, b) => (a.price_per_serving_mad as number) - (b.price_per_serving_mad as number))[0]
          : candidates[(day * 3 + slots.indexOf(slot)) % candidates.length];

      const cost = Number(((pick.price_per_serving_mad as number) * householdSize).toFixed(2));
      runningTotal += cost;
      insertMeal.run(crypto.randomUUID(), plan.id, pick.id as string, day, slot, householdSize, cost);
    }
  }

  return res.json({ generated: true, totalEstimatedMad: Number(runningTotal.toFixed(2)) });
});

// ==========================================
// 4. INVENTORY & ANTI-WASTE
// ==========================================
router.get('/inventory', requireAuth, (req, res) => {
  const items = db
    .prepare('SELECT * FROM inventory_items WHERE user_id = ? ORDER BY expiration_date ASC NULLS LAST, created_at DESC')
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const enriched = items.map((i) => ({
    id: i.id,
    name: i.name,
    categorySlug: i.category_slug,
    quantity: i.quantity,
    unit: i.unit,
    lowStockThreshold: i.low_stock_threshold,
    purchaseDate: i.purchase_date,
    expirationDate: i.expiration_date,
    estimatedValueMad: i.estimated_value_mad,
    status: computeInventoryStatus({
      quantity: i.quantity as number,
      low_stock_threshold: i.low_stock_threshold as number,
      expiration_date: i.expiration_date as string | null,
    }),
  }));

  const history = db
    .prepare('SELECT * FROM inventory_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(req.user!.id);

  const wasteAvoidedMad = db
    .prepare("SELECT COALESCE(SUM(estimated_value_mad), 0) as total FROM inventory_transactions WHERE user_id = ? AND action = 'saved_from_waste'")
    .get(req.user!.id) as { total: number };

  return res.json({ items: enriched, history, wasteAvoidedMad: wasteAvoidedMad.total });
});

router.post('/inventory', requireAuth, (req, res) => {
  const { name, categorySlug = 'other', quantity = 1, unit = 'unit', lowStockThreshold = 1, purchaseDate, expirationDate, estimatedValueMad = 0 } =
    req.body as Record<string, unknown>;
  if (!name) return res.status(400).json({ error: 'Product name is required' });

  const itemName = String(name);
  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO inventory_items (id, user_id, name, category_slug, quantity, unit, low_stock_threshold, purchase_date, expiration_date, estimated_value_mad)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user!.id,
    itemName,
    String(categorySlug),
    Number(quantity),
    String(unit),
    Number(lowStockThreshold),
    strOrNull(purchaseDate),
    strOrNull(expirationDate),
    Number(estimatedValueMad)
  );

  db.prepare('INSERT INTO inventory_transactions (id, inventory_item_id, user_id, item_name, action, quantity_delta, estimated_value_mad) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    id,
    req.user!.id,
    itemName,
    'added',
    Number(quantity),
    Number(estimatedValueMad)
  );

  return res.status(201).json({ id });
});

router.patch('/inventory/:id', requireAuth, (req, res) => {
  const { name, categorySlug, quantity, unit, purchaseDate, expirationDate, estimatedValueMad, action } = req.body as Record<
    string,
    unknown
  >;
  db.prepare(`
    UPDATE inventory_items SET
      name = COALESCE(?, name),
      category_slug = COALESCE(?, category_slug),
      quantity = COALESCE(?, quantity),
      unit = COALESCE(?, unit),
      purchase_date = CASE WHEN ? THEN ? ELSE purchase_date END,
      expiration_date = CASE WHEN ? THEN ? ELSE expiration_date END,
      estimated_value_mad = COALESCE(?, estimated_value_mad),
      updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(
    strOrNull(name),
    strOrNull(categorySlug),
    numOrNull(quantity),
    strOrNull(unit),
    Number(purchaseDate !== undefined), strOrNull(purchaseDate),
    Number(expirationDate !== undefined), strOrNull(expirationDate),
    numOrNull(estimatedValueMad),
    String(req.params.id),
    req.user!.id
  );

  if (action === 'saved_from_waste' || action === 'wasted') {
    const item = db.prepare('SELECT name, estimated_value_mad FROM inventory_items WHERE id = ? AND user_id = ?').get(String(req.params.id), req.user!.id) as
      | { name: string; estimated_value_mad: number }
      | undefined;
    if (item) {
      db.prepare('INSERT INTO inventory_transactions (id, inventory_item_id, user_id, item_name, action, quantity_delta, estimated_value_mad) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        crypto.randomUUID(),
        String(req.params.id),
        req.user!.id,
        item.name,
        action,
        -1,
        item.estimated_value_mad || 10
      );
    }
  }

  return res.json({ updated: true });
});

router.delete('/inventory/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM inventory_items WHERE id = ? AND user_id = ?').run(String(req.params.id), req.user!.id);
  return res.json({ deleted: true });
});

// ==========================================
// 5. SMART SHOPPING LIST (with Inventory Deduction)
// ==========================================
router.get('/shopping-lists', requireAuth, (req, res) => {
  const userId = req.user!.id;
  let list = db
    .prepare("SELECT * FROM shopping_lists WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1")
    .get(userId) as Record<string, unknown> | undefined;

  if (!list) {
    const lid = crypto.randomUUID();
    db.prepare('INSERT INTO shopping_lists (id, user_id, title) VALUES (?, ?, ?)').run(lid, userId, 'Ma liste de courses');
    list = db.prepare('SELECT * FROM shopping_lists WHERE id = ?').get(lid) as Record<string, unknown>;
  }

  const items = db
    .prepare('SELECT * FROM shopping_list_items WHERE shopping_list_id = ? ORDER BY is_purchased ASC, category_slug ASC')
    .all(list.id as string) as Array<Record<string, unknown>>;

  const totalEstimatedMad = items.reduce(
    (sum, i) => sum + Number(i.to_buy_quantity || 0) * Number(i.estimated_unit_price_mad || 0),
    0
  );

  return res.json({
    list: {
      id: list.id,
      title: list.title,
      status: list.status,
      totalEstimatedMad: Number(totalEstimatedMad.toFixed(2)),
    },
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      categorySlug: i.category_slug,
      requiredQuantity: i.required_quantity,
      inventoryDeducted: i.inventory_deducted,
      toBuyQuantity: i.to_buy_quantity,
      unit: i.unit,
      estimatedUnitPriceMad: i.estimated_unit_price_mad,
      isPurchased: Boolean(i.is_purchased),
      preferredSupermarketSlug: i.preferred_supermarket_slug,
    })),
  });
});

router.post('/shopping-lists/generate-from-plan', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const plan = db.prepare('SELECT id FROM meal_plans WHERE user_id = ? AND is_active = 1 LIMIT 1').get(userId) as { id: string } | undefined;
  if (!plan) return res.status(400).json({ error: 'No active meal plan found' });
  const meals = db.prepare('SELECT pm.servings AS planned_servings, r.servings, r.ingredients_json FROM planned_meals pm JOIN recipes r ON r.id = pm.recipe_id WHERE pm.meal_plan_id = ?').all(plan.id) as Array<{planned_servings:number; servings:number; ingredients_json:string}>;
  // Aggregate ingredients using logical shopping units (L for liquids, kg for produce/dry goods/meat, pièce for eggs/bread)
  const needed: Array<{name:string; quantity:number; unit:string; category:string}> = [];
  for (const meal of meals) {
    for (const ing of JSON.parse(meal.ingredients_json) as Array<{name_fr:string; quantity:number; unit:string; category_slug?:string}>) {
      const rawQuantity = ing.quantity * meal.planned_servings / Math.max(1, meal.servings);
      if (!ing.name_fr || !Number.isFinite(rawQuantity) || rawQuantity <= 0) continue;
      const logical = toLogicalShoppingMeasure(ing.name_fr, rawQuantity, ing.unit, ing.category_slug || 'other');
      const match = needed.find(n => ingredientKey(n.name) === ingredientKey(ing.name_fr) && convertQuantity(logical.quantity, logical.unit, n.unit) !== null);
      if (match) match.quantity = Number((match.quantity + convertQuantity(logical.quantity, logical.unit, match.unit)!).toFixed(2));
      else needed.push({name: ing.name_fr, quantity: logical.quantity, unit: logical.unit, category: ing.category_slug || 'other'});
    }
  }
  const inventory = db.prepare("SELECT name, quantity, unit FROM inventory_items WHERE user_id = ? AND quantity > 0 AND (expiration_date IS NULL OR expiration_date >= date('now'))").all(userId) as Array<{name:string; quantity:number; unit:string}>;
  let list = db.prepare("SELECT id FROM shopping_lists WHERE user_id = ? AND status = 'active' LIMIT 1").get(userId) as {id:string} | undefined;
  if (!list) {
    list = {id: crypto.randomUUID()};
    db.prepare('INSERT INTO shopping_lists (id,user_id,title,meal_plan_id) VALUES (?,?,?,?)').run(list.id,userId,'Foodly',plan.id);
  }
  // Remove only the previous plan contribution, preserving manually added and purchased items.
  const prior = db.prepare('SELECT * FROM shopping_list_items WHERE shopping_list_id = ? AND is_purchased = 0 AND plan_required_quantity > 0').all(list.id) as Array<{id:string; required_quantity:number; inventory_deducted:number; to_buy_quantity:number; plan_required_quantity:number; plan_inventory_quantity:number}>;
  for (const row of prior) {
    const required = Math.max(0, row.required_quantity - row.plan_required_quantity);
    if (required < 1e-9) db.prepare('DELETE FROM shopping_list_items WHERE id = ?').run(row.id);
    else db.prepare('UPDATE shopping_list_items SET required_quantity=?, inventory_deducted=?, to_buy_quantity=?, plan_required_quantity=0, plan_inventory_quantity=0 WHERE id=?')
      .run(required, Math.max(0,row.inventory_deducted-row.plan_inventory_quantity), Math.max(0,row.to_buy_quantity-row.plan_required_quantity+row.plan_inventory_quantity),row.id);
  }
  let deductedCount = 0, mergedCount = 0;
  for (const item of needed) {
    const available = inventory.filter(i => ingredientKey(i.name) === ingredientKey(item.name))
      .reduce((sum,i) => sum + (convertQuantity(i.quantity,i.unit,item.unit) ?? 0),0);
    const deducted = Math.min(item.quantity, available), buy = Math.max(0,item.quantity-deducted);
    if (deducted > 0) deductedCount++;
    if (buy < 1e-9) continue;
    const rows = db.prepare('SELECT * FROM shopping_list_items WHERE shopping_list_id = ? AND is_purchased = 0').all(list.id) as Array<{id:string; name:string; unit:string}>;
    const match = rows.find(r => ingredientKey(r.name) === ingredientKey(item.name) && convertQuantity(1,item.unit,r.unit) !== null);
    const unitPrices: Record<string, number> = {
      kg: 12,
      L: 10,
      'pièce': 1.5,
      'boîte': 10,
      paquet: 8,
      bouteille: 10,
    };
    const estPrice = unitPrices[item.unit] ?? 6;
    if (match) {
      const factor = convertQuantity(1,item.unit,match.unit)!;
      db.prepare('UPDATE shopping_list_items SET required_quantity=required_quantity+?, inventory_deducted=inventory_deducted+?, to_buy_quantity=to_buy_quantity+?, plan_required_quantity=plan_required_quantity+?, plan_inventory_quantity=plan_inventory_quantity+? WHERE id=?')
        .run(Number((item.quantity*factor).toFixed(2)),Number((deducted*factor).toFixed(2)),Number((buy*factor).toFixed(2)),Number((item.quantity*factor).toFixed(2)),Number((deducted*factor).toFixed(2)),match.id);
      mergedCount++;
    } else {
      db.prepare('INSERT INTO shopping_list_items (id,shopping_list_id,name,category_slug,required_quantity,inventory_deducted,to_buy_quantity,unit,estimated_unit_price_mad,plan_required_quantity,plan_inventory_quantity) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .run(crypto.randomUUID(),list.id,item.name,item.category,Number(item.quantity.toFixed(2)),Number(deducted.toFixed(2)),Number(buy.toFixed(2)),item.unit,estPrice,Number(item.quantity.toFixed(2)),Number(deducted.toFixed(2)));
    }
  }
  return res.json({generated:true,deductedItemsCount:deductedCount,mergedItemsCount:mergedCount});
});

router.post('/shopping-lists/items', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const { name, categorySlug = 'other', toBuyQuantity = 1, unit = 'pièce', estimatedUnitPriceMad = 5 } = req.body as Record<
    string,
    unknown
  >;
  if (!name) return res.status(400).json({ error: 'Item name is required' });

  let list = db.prepare("SELECT id FROM shopping_lists WHERE user_id = ? AND status = 'active' LIMIT 1").get(userId) as
    | { id: string }
    | undefined;
  if (!list) {
    const lid = crypto.randomUUID();
    db.prepare('INSERT INTO shopping_lists (id, user_id, title) VALUES (?, ?, ?)').run(lid, userId, 'Ma liste de courses');
    list = { id: lid };
  }

  const cleanName = String(name).trim();
  const norm = toLogicalShoppingMeasure(cleanName, Number(toBuyQuantity), String(unit), String(categorySlug));

  // Check if product already exists in active list (unpurchased) and merge quantities!
  const existingItems = db
    .prepare('SELECT id, name, to_buy_quantity, required_quantity, unit FROM shopping_list_items WHERE shopping_list_id = ? AND is_purchased = 0')
    .all(list.id) as Array<{ id: string; name: string; to_buy_quantity: number; required_quantity: number; unit: string }>;

  const dup = existingItems.find((ex) => ex.name.trim().toLowerCase() === cleanName.toLowerCase());
  if (dup) {
    const added = convertQuantity(norm.quantity, norm.unit, dup.unit);
    if (added !== null) {
      db.prepare('UPDATE shopping_list_items SET to_buy_quantity=to_buy_quantity+?, required_quantity=required_quantity+? WHERE id=?')
        .run(added,added,dup.id);
      return res.json({id:dup.id,merged:true,quantity:dup.to_buy_quantity+added,unit:dup.unit});
    }
  }

  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO shopping_list_items (id, shopping_list_id, name, category_slug, required_quantity, inventory_deducted, to_buy_quantity, unit, estimated_unit_price_mad)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(
    id,
    list.id,
    cleanName,
    String(categorySlug),
    norm.quantity,
    norm.quantity,
    norm.unit,
    Number(estimatedUnitPriceMad)
  );

  return res.status(201).json({ id, merged: false });
});

router.patch('/shopping-lists/items/:id', requireAuth, (req, res) => {
  const { toBuyQuantity, isPurchased } = req.body as { toBuyQuantity?: number; isPurchased?: boolean };
  db.prepare(`
    UPDATE shopping_list_items SET
      to_buy_quantity = COALESCE(?, to_buy_quantity),
      is_purchased = COALESCE(?, is_purchased)
    WHERE id = ? AND shopping_list_id IN (SELECT id FROM shopping_lists WHERE user_id = ?)
  `).run(
    toBuyQuantity ?? null,
    typeof isPurchased === 'boolean' ? (isPurchased ? 1 : 0) : null,
    String(req.params.id),
    req.user!.id
  );
  return res.json({ updated: true });
});

router.delete('/shopping-lists/items/:id', requireAuth, (req, res) => {
  db.prepare(
    'DELETE FROM shopping_list_items WHERE id = ? AND shopping_list_id IN (SELECT id FROM shopping_lists WHERE user_id = ?)'
  ).run(String(req.params.id), req.user!.id);
  return res.json({ deleted: true });
});

// ==========================================
// 6. BUDGET & EXPENSES
// ==========================================
router.get('/budget', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const prefs = db.prepare('SELECT monthly_budget_mad, weekly_budget_mad FROM user_preferences WHERE user_id = ?').get(userId) as
    | { monthly_budget_mad: number; weekly_budget_mad: number }
    | undefined;

  const expenses = db
    .prepare('SELECT * FROM expenses WHERE user_id = ? ORDER BY expense_date DESC, created_at DESC')
    .all(userId) as Array<Record<string, unknown>>;

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);

  const monthlySpent = expenses
    .filter((e) => (e.expense_date as string).startsWith(monthPrefix))
    .reduce((s, e) => s + Number(e.amount_mad), 0);

  const weeklySpent = expenses
    .filter((e) => (e.expense_date as string) >= sevenDaysAgo)
    .reduce((s, e) => s + Number(e.amount_mad), 0);

  const monthlyBudget = prefs?.monthly_budget_mad ?? 1200;
  const weeklyBudget = prefs?.weekly_budget_mad ?? 300;
  const dayOfMonth = Math.max(1, new Date().getDate());

  return res.json({
    monthlyBudgetMad: monthlyBudget,
    weeklyBudgetMad: weeklyBudget,
    monthlySpentMad: Number(monthlySpent.toFixed(2)),
    weeklySpentMad: Number(weeklySpent.toFixed(2)),
    remainingMonthlyMad: Number((monthlyBudget - monthlySpent).toFixed(2)),
    avgDailySpentMad: Number((monthlySpent / dayOfMonth).toFixed(2)),
    usagePercent: monthlyBudget > 0 ? Number(((monthlySpent / monthlyBudget) * 100).toFixed(1)) : 0,
    expenses: expenses.map((e) => ({
      id: e.id,
      categorySlug: e.category_slug,
      title: e.title,
      amountMad: e.amount_mad,
      expenseDate: e.expense_date,
      supermarketSlug: e.supermarket_slug,
      notes: e.notes,
    })),
  });
});

router.post('/budget/expenses', requireAuth, (req, res) => {
  const { title, categorySlug = 'groceries', amountMad, expenseDate, supermarketSlug, notes } = req.body as Record<
    string,
    unknown
  >;
  if (!title || !amountMad || Number(amountMad) <= 0) {
    return res.status(400).json({ error: 'Valid title and positive amount required' });
  }

  const id = crypto.randomUUID();
  db.prepare(
    'INSERT INTO expenses (id, user_id, category_slug, title, amount_mad, expense_date, supermarket_slug, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    id,
    req.user!.id,
    String(categorySlug),
    String(title),
    Number(amountMad),
    (expenseDate as string) || new Date().toISOString().slice(0, 10),
    strOrNull(supermarketSlug),
    strOrNull(notes)
  );

  checkBudgetAlerts(req.user!.id);
  return res.status(201).json({ id });
});

router.delete('/budget/expenses/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?').run(String(req.params.id), req.user!.id);
  return res.json({ deleted: true });
});

// ==========================================
// 7. MARKET INTELLIGENCE (Morocco)
// ==========================================
router.get('/market/products', (req, res) => {
  const supermarkets = db.prepare('SELECT * FROM supermarkets').all() as Array<Record<string, unknown>>;
  const products = db.prepare('SELECT * FROM market_products').all() as Array<Record<string, unknown>>;
  const prices = db.prepare('SELECT * FROM product_prices').all() as Array<Record<string, unknown>>;
  const history = db.prepare('SELECT * FROM price_history ORDER BY recorded_at ASC').all() as Array<Record<string, unknown>>;

  const smMap = new Map(supermarkets.map((s) => [s.id as string, s]));

  const enriched = products.map((p) => {
    const prodPrices = prices
      .filter((pr) => pr.product_id === p.id)
      .map((pr) => {
        const sm = smMap.get(pr.supermarket_id as string);
        const effective = (pr.promo_price_mad as number | null) ?? (pr.regular_price_mad as number);
        return {
          id: pr.id,
          supermarketSlug: sm?.slug,
          supermarketName: sm?.name,
          logoColor: sm?.logo_color,
          regularPriceMad: pr.regular_price_mad,
          promoPriceMad: pr.promo_price_mad,
          effectivePriceMad: effective,
          discountPercent: pr.discount_percent,
          normalizedUnitPriceMad: pr.normalized_unit_price_mad,
          reliabilityStatus: pr.reliability_status,
          sourceLabel: pr.source_label,
          sourceUrl: pr.source_url,
          validUntil: pr.valid_until,
          lastVerifiedAt: pr.last_verified_at,
        };
      });

    const available = prodPrices.filter((x) => x.reliabilityStatus !== 'unavailable');
    const cheapest = available.sort((a, b) => (a.effectivePriceMad as number) - (b.effectivePriceMad as number))[0] || null;
    const prodHistory = history
      .filter((h) => h.product_id === p.id)
      .slice(-10)
      .map((h) => ({
        date: (h.recorded_at as string).slice(0, 10),
        priceMad: h.observed_price_mad,
        supermarketName: smMap.get(h.supermarket_id as string)?.name,
        wasPromo: Boolean(h.was_promo),
      }));

    return {
      id: p.id,
      slug: p.slug,
      brand: p.brand,
      categorySlug: p.category_slug,
      packageQuantity: p.package_quantity,
      packageUnit: p.package_unit,
      imageUrl: p.image_url,
      translations: JSON.parse(p.translations_json as string),
      prices: prodPrices,
      cheapest,
      history: prodHistory,
    };
  });

  // Promotions avancées & alertes are Premium-only.
  let subscriptionPlan: 'free' | 'premium' = 'free';
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    try {
      const payload = verifyToken(auth.slice(7));
      if (payload?.sub) {
        const row = db.prepare('SELECT subscription_plan FROM users WHERE id = ?').get(payload.sub) as { subscription_plan?: string } | undefined;
        subscriptionPlan = row?.subscription_plan === 'premium' ? 'premium' : 'free';
      }
    } catch { /* anonymous/free view */ }
  }

  const promotions = subscriptionPlan === 'premium'
    ? (db
      .prepare(`
        SELECT pr.*, mp.translations_json, mp.image_url, mp.package_quantity, mp.package_unit, s.name as supermarket_name, s.slug as supermarket_slug
        FROM promotions pr
        JOIN market_products mp ON mp.id = pr.product_id
        JOIN supermarkets s ON s.id = pr.supermarket_id
        WHERE pr.is_active = 1
        ORDER BY pr.discount_percent DESC
      `)
      .all()
      .map((pr: Record<string, unknown>) => ({
        id: pr.id,
        productId: pr.product_id,
        translations: JSON.parse(pr.translations_json as string),
        imageUrl: pr.image_url,
        packageQuantity: pr.package_quantity,
        packageUnit: pr.package_unit,
        supermarketName: pr.supermarket_name,
        supermarketSlug: pr.supermarket_slug,
        originalPriceMad: pr.original_price_mad,
        discountedPriceMad: pr.discounted_price_mad,
        discountPercent: pr.discount_percent,
        validFrom: pr.valid_from,
        validUntil: pr.valid_until,
        sourceLabel: pr.source_label,
        reliabilityStatus: pr.reliability_status,
      })))
    : [];

  return res.json({ supermarkets, products: enriched, promotions, promotionsLocked: subscriptionPlan !== 'premium' });
});

router.get('/market/optimize-basket', requireAuth, requirePremium, (req, res) => {
  const list = db.prepare("SELECT id FROM shopping_lists WHERE user_id = ? AND status = 'active' LIMIT 1").get(req.user!.id) as
    | { id: string }
    | undefined;
  const items = list
    ? (db.prepare('SELECT * FROM shopping_list_items WHERE shopping_list_id = ? AND is_purchased = 0').all(list.id) as Array<
        Record<string, unknown>
      >)
    : [];

  const supermarkets = db.prepare('SELECT * FROM supermarkets').all() as Array<Record<string, unknown>>;
  const products = db.prepare('SELECT * FROM market_products').all() as Array<Record<string, unknown>>;
  const prices = db.prepare('SELECT * FROM product_prices').all() as Array<Record<string, unknown>>;

  const smTotals: Record<string, { name: string; total: number; matched: number }> = {};
  for (const s of supermarkets) {
    smTotals[s.id as string] = { name: s.name as string, total: 0, matched: 0 };
  }

  let strategyATotal = 0;
  const breakdown: Array<Record<string, unknown>> = [];

  for (const item of items) {
    const itemName = (item.name as string).toLowerCase();
    const matchedProd = products.find((p) => {
      const t = JSON.parse(p.translations_json as string) as { fr: string; en: string };
      return t.fr.toLowerCase().includes(itemName) || t.en.toLowerCase().includes(itemName) || itemName.includes(t.fr.toLowerCase().split(' ')[0]);
    });

    if (matchedProd) {
      const prodPrices = prices.filter((pr) => pr.product_id === matchedProd.id && pr.reliability_status !== 'unavailable');
      const sorted = [...prodPrices].sort(
        (a, b) =>
          ((a.promo_price_mad as number | null) ?? (a.regular_price_mad as number)) -
          ((b.promo_price_mad as number | null) ?? (b.regular_price_mad as number))
      );
      const best = sorted[0];
      if (best) {
        const bestPrice = (best.promo_price_mad as number | null) ?? (best.regular_price_mad as number);
        strategyATotal += bestPrice;
        const bestSm = supermarkets.find((s) => s.id === best.supermarket_id);
        breakdown.push({
          itemName: item.name,
          bestSupermarket: bestSm?.name,
          bestPriceMad: bestPrice,
          reliabilityStatus: best.reliability_status,
        });
      }
      for (const pr of prodPrices) {
        const eff = (pr.promo_price_mad as number | null) ?? (pr.regular_price_mad as number);
        smTotals[pr.supermarket_id as string].total += eff;
        smTotals[pr.supermarket_id as string].matched += 1;
      }
    } else {
      const est = Number(item.to_buy_quantity || 1) * Number(item.estimated_unit_price_mad || 5);
      strategyATotal += est;
      for (const s of supermarkets) {
        smTotals[s.id as string].total += est;
      }
      breakdown.push({
        itemName: item.name,
        bestSupermarket: 'Estimation Foodly',
        bestPriceMad: Number(est.toFixed(2)),
        reliabilityStatus: 'estimated',
      });
    }
  }

  const singleStoreOptions = Object.values(smTotals)
    .map((x) => ({ supermarketName: x.name, totalMad: Number(x.total.toFixed(2)), matchedProducts: x.matched }))
    .sort((a, b) => a.totalMad - b.totalMad);

  const strategyB = singleStoreOptions[0] || { supermarketName: 'Carrefour Morocco', totalMad: 0, matchedProducts: 0 };

  const userPlanRow = db.prepare('SELECT subscription_plan FROM users WHERE id = ?').get(req.user!.id) as { subscription_plan: string } | undefined;
  const planTier = userPlanRow?.subscription_plan === 'premium' ? 'premium' : 'free';

  return res.json({
    planTier,
    upgradeRequired: planTier !== 'premium',
    itemCount: items.length,
    strategyA: {
      label: 'Panier multi-enseignes le moins cher',
      totalMad: Number(strategyATotal.toFixed(2)),
      breakdown: planTier === 'premium' ? breakdown : breakdown.slice(0, 2),
    },
    strategyB: {
      label: `Meilleur panier unique (${strategyB.supermarketName})`,
      ...strategyB,
      allStores: singleStoreOptions,
    },
    estimatedSavingsMad: Number(Math.max(0, strategyB.totalMad - strategyATotal).toFixed(2)),
  });
});

router.post('/subscription/plan', requireAuth, (req, res) => {
  const { plan, payment } = req.body as {
    plan?: string;
    payment?: { cardholderName?: string; cardNumber?: string; expiry?: string; cvc?: string };
  };
  if (plan !== 'free' && plan !== 'premium') {
    return res.status(400).json({ error: 'Invalid plan' });
  }
  if (plan === 'premium') {
    const num = (payment?.cardNumber || '').replace(/\s+/g, '');
    const exp = (payment?.expiry || '').trim();
    const cvc = (payment?.cvc || '').trim();
    const holder = (payment?.cardholderName || '').trim();
    if (!holder || !/^\d{12,19}$/.test(num) || !/^\d{2}\/\d{2}$/.test(exp) || !/^\d{3,4}$/.test(cvc)) {
      return res.status(402).json({
        error: 'Paiement requis (19 DH/mois) : veuillez saisir des informations de carte valides pour activer Foodly Premium.',
      });
    }
    const last4 = num.slice(-4);
    db.prepare(
      'INSERT INTO audit_logs (id, actor_user_id, action, target_table, target_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      crypto.randomUUID(),
      req.user!.id,
      'premium_payment_succeeded',
      'users',
      req.user!.id,
      JSON.stringify({ amountMad: 19, currency: 'MAD', cardLast4: last4 })
    );
  }
  db.prepare("UPDATE users SET subscription_plan = ?, updated_at = datetime('now') WHERE id = ?").run(plan, req.user!.id);
  return res.json({ subscriptionPlan: plan, paidAmountMad: plan === 'premium' ? 19 : 0 });
});

// ==========================================
// 8. FOODLY AI ASSISTANT (Premium only)
// ==========================================
function requirePremium(req: Request, res: Response, next: NextFunction) {
  const row = db.prepare('SELECT subscription_plan FROM users WHERE id = ?').get(req.user!.id) as
    | { subscription_plan?: string }
    | undefined;
  if (row?.subscription_plan !== 'premium') {
    return res.status(403).json({
      error: 'Cette fonctionnalité est réservée à Foodly Premium (19 DH/mois).',
      premiumRequired: true,
    });
  }
  return next();
}

router.post('/ai/conversations', requireAuth, requirePremium, (req,res)=>{
  const id=crypto.randomUUID();
  db.prepare('INSERT INTO ai_conversations (id,user_id) VALUES (?,?)').run(id,req.user!.id);
  return res.status(201).json({id});
});
router.get('/ai/messages', requireAuth, requirePremium, (req, res) => {
  const conv = db.prepare('SELECT id FROM ai_conversations WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1').get(req.user!.id) as
    | { id: string }
    | undefined;
  if (!conv) return res.json({ messages: [], llmConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY) });

  const messages = db
    .prepare('SELECT id, role, content, mode, created_at FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
    .all(conv.id);
  return res.json({
    messages,
    llmConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
  });
});

router.post('/ai/chat', requireAuth, requirePremium, async (req, res) => {
  const userId = req.user!.id;
  const { message, language = 'fr' } = req.body as { message?: string; language?: string };
  if (typeof message !== 'string' || !message.trim() || message.length > 4000) return res.status(400).json({ error: 'Message must contain 1 to 4000 characters' });

  let conv = db.prepare('SELECT id FROM ai_conversations WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1').get(userId) as
    | { id: string }
    | undefined;
  if (!conv) {
    const cid = crypto.randomUUID();
    db.prepare('INSERT INTO ai_conversations (id, user_id) VALUES (?, ?)').run(cid, userId);
    conv = { id: cid };
  }

  const history = db
    .prepare('SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 8')
    .all(conv.id) as Array<{ role: string; content: string }>;

  db.prepare('INSERT INTO ai_messages (id, conversation_id, role, content, mode) VALUES (?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    conv.id,
    'user',
    message,
    'demo'
  );

  const { reply, mode } = await generateAiReply({
    userId,
    message,
    language,
    history: history.reverse(),
  });

  db.prepare('INSERT INTO ai_messages (id, conversation_id, role, content, mode) VALUES (?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    conv.id,
    'assistant',
    reply,
    mode
  );

  return res.json({ reply, mode });
});

// ==========================================
// 9. NOTIFICATIONS & STATS
// ==========================================
router.get('/notifications', requireAuth, (req, res) => {
  generatePersonalizedNotificationsForUser(req.user!.id);
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.user!.id);
  const prefs = db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?').get(req.user!.id);
  return res.json({ notifications: rows, preferences: prefs });
});

router.patch('/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(String(req.params.id), req.user!.id);
  return res.json({ ok: true });
});

router.delete('/notifications/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?').run(String(req.params.id), req.user!.id);
  return res.json({ deleted: true });
});

router.patch('/notifications/preferences', requireAuth, (req, res) => {
  const p = req.body as Record<string, boolean>;
  db.prepare(`
    UPDATE notification_preferences SET
      expiration_alerts = COALESCE(?, expiration_alerts),
      budget_alerts = COALESCE(?, budget_alerts),
      shopping_reminders = COALESCE(?, shopping_reminders),
      promotion_alerts = COALESCE(?, promotion_alerts),
      meal_prep_reminders = COALESCE(?, meal_prep_reminders),
      weekly_plan_reminders = COALESCE(?, weekly_plan_reminders)
    WHERE user_id = ?
  `).run(
    typeof p.expiration_alerts === 'boolean' ? (p.expiration_alerts ? 1 : 0) : null,
    typeof p.budget_alerts === 'boolean' ? (p.budget_alerts ? 1 : 0) : null,
    typeof p.shopping_reminders === 'boolean' ? (p.shopping_reminders ? 1 : 0) : null,
    typeof p.promotion_alerts === 'boolean' ? (p.promotion_alerts ? 1 : 0) : null,
    typeof p.meal_prep_reminders === 'boolean' ? (p.meal_prep_reminders ? 1 : 0) : null,
    typeof p.weekly_plan_reminders === 'boolean' ? (p.weekly_plan_reminders ? 1 : 0) : null,
    req.user!.id
  );
  return res.json({ updated: true });
});

router.get('/stats', requireAuth, requirePremium, (req, res) => {
  const userId = req.user!.id;
  const expenses = db.prepare('SELECT category_slug, amount_mad, expense_date FROM expenses WHERE user_id = ?').all(userId) as Array<{
    category_slug: string;
    amount_mad: number;
    expense_date: string;
  }>;
  const inv = db.prepare('SELECT quantity, low_stock_threshold, expiration_date FROM inventory_items WHERE user_id = ?').all(userId) as Array<{
    quantity: number;
    low_stock_threshold: number;
    expiration_date: string | null;
  }>;
  const wasteSaved = db
    .prepare("SELECT COALESCE(SUM(estimated_value_mad), 0) as total FROM inventory_transactions WHERE user_id = ? AND action = 'saved_from_waste'")
    .get(userId) as { total: number };
  const plannedCount = db
    .prepare('SELECT COUNT(*) as c, COALESCE(AVG(estimated_cost_mad), 0) as avg_cost FROM planned_meals WHERE meal_plan_id IN (SELECT id FROM meal_plans WHERE user_id = ?)')
    .get(userId) as { c: number; avg_cost: number };

  const byCategory: Record<string, number> = {};
  for (const e of expenses) {
    byCategory[e.category_slug] = (byCategory[e.category_slug] || 0) + e.amount_mad;
  }

  let fresh = 0,
    expiringSoon = 0,
    expired = 0;
  for (const i of inv) {
    const st = computeInventoryStatus(i);
    if (st === 'fresh') fresh++;
    else if (st === 'expiring_soon') expiringSoon++;
    else if (st === 'expired') expired++;
  }

  return res.json({
    totalExpensesCount: expenses.length,
    totalSpentMad: Number(expenses.reduce((s, e) => s + e.amount_mad, 0).toFixed(2)),
    byCategory: Object.entries(byCategory).map(([category, amount]) => ({ category, amount: Number(amount.toFixed(2)) })),
    inventoryStats: { total: inv.length, fresh, expiringSoon, expired },
    wasteSavedMad: wasteSaved.total,
    plannedMealsCount: plannedCount.c,
    avgMealCostMad: Number((plannedCount.avg_cost || 0).toFixed(2)),
  });
});

// ==========================================
// 10. PROTECTED ADMIN DASHBOARD
// ==========================================
router.get('/admin/overview', requireAdmin, (_req, res) => {
  const usersCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const activeUsers = (db.prepare('SELECT COUNT(*) as c FROM users WHERE is_active = 1').get() as { c: number }).c;
  const recipesCount = (db.prepare('SELECT COUNT(*) as c FROM recipes').get() as { c: number }).c;
  const productsCount = (db.prepare('SELECT COUNT(*) as c FROM market_products').get() as { c: number }).c;
  const promosCount = (db.prepare('SELECT COUNT(*) as c FROM promotions WHERE is_active = 1').get() as { c: number }).c;

  const supermarketsCount = (db.prepare('SELECT COUNT(*) as c FROM supermarkets').get() as { c: number }).c;

  const users = db
    .prepare('SELECT id, email, first_name, last_name, situation, role, email_verified, subscription_plan, is_active, created_at FROM users ORDER BY created_at DESC LIMIT 50')
    .all();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 30').all();

  return res.json({
    stats: { usersCount, activeUsers, recipesCount, productsCount, promosCount, supermarketsCount },
    users,
    auditLogs,
  });
});

router.post('/admin/upload-image', requireAdmin, (req, res) => {
  const { dataUrl } = req.body as { dataUrl?: string };
  if (!dataUrl || typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'Image file is required' });
  }
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) {
    return res.status(400).json({ error: 'Unsupported image format. Use PNG, JPG, WEBP, or GIF.' });
  }
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 8 * 1024 * 1024) {
    return res.status(400).json({ error: 'Image exceeds 8 MB limit' });
  }
  const uploadDir = path.resolve(process.cwd(), 'public', 'uploads', 'recipes');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  const filename = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(uploadDir, filename), buffer);
  return res.status(201).json({ imageUrl: `/uploads/recipes/${filename}` });
});

router.get('/admin/recipes', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM recipes ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
  const recipes = rows.map((r) => ({
    id: r.id as string,
    slug: r.slug as string,
    cuisine: r.cuisine as string,
    countryOfOrigin: r.country_of_origin as string,
    imageUrl: r.image_url as string,
    prepTimeMin: r.prep_time_min as number,
    cookTimeMin: r.cook_time_min as number,
    servings: r.servings as number,
    difficulty: r.difficulty as string,
    estimatedPriceMad: r.estimated_price_mad as number,
    pricePerServingMad: r.price_per_serving_mad as number,
    mealType: r.meal_type as string,
    isVegetarian: Boolean(r.is_vegetarian),
    isStudentFriendly: Boolean(r.is_student_friendly),
    isPublished: Boolean(r.is_published),
    caloriesKcal: r.calories_kcal as number,
    translations: JSON.parse(r.translations_json as string),
    ingredients: JSON.parse(r.ingredients_json as string),
    steps: JSON.parse(r.steps_json as string),
  }));
  return res.json({ recipes });
});

router.patch('/admin/recipes/:id', requireAdmin, (req, res) => {
  const targetId = String(req.params.id);
  const b = req.body as Record<string, unknown>;
  const existing = db.prepare('SELECT * FROM recipes WHERE id = ?').get(targetId) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({ error: 'Recipe not found' });

  const oldTr = JSON.parse(existing.translations_json as string);
  const servings = Number(b.servings || existing.servings || 2);
  const price = Number(b.estimatedPriceMad ?? existing.estimated_price_mad ?? 20);

  db.prepare(`
    UPDATE recipes SET
      cuisine = COALESCE(?, cuisine),
      country_of_origin = COALESCE(?, country_of_origin),
      image_url = COALESCE(?, image_url),
      prep_time_min = COALESCE(?, prep_time_min),
      cook_time_min = COALESCE(?, cook_time_min),
      servings = ?,
      difficulty = COALESCE(?, difficulty),
      estimated_price_mad = ?,
      price_per_serving_mad = ?,
      meal_type = COALESCE(?, meal_type),
      is_vegetarian = COALESCE(?, is_vegetarian),
      is_student_friendly = COALESCE(?, is_student_friendly),
      calories_kcal = COALESCE(?, calories_kcal),
      is_published = COALESCE(?, is_published),
      translations_json = ?,
      ingredients_json = COALESCE(?, ingredients_json),
      steps_json = COALESCE(?, steps_json)
    WHERE id = ?
  `).run(
    strOrNull(b.cuisine),
    strOrNull(b.countryOfOrigin),
    strOrNull(b.imageUrl),
    numOrNull(b.prepTimeMin),
    numOrNull(b.cookTimeMin),
    servings,
    strOrNull(b.difficulty),
    price,
    Number((price / servings).toFixed(2)),
    strOrNull(b.mealType),
    typeof b.isVegetarian === 'boolean' ? (b.isVegetarian ? 1 : 0) : null,
    typeof b.isStudentFriendly === 'boolean' ? (b.isStudentFriendly ? 1 : 0) : null,
    numOrNull(b.caloriesKcal),
    typeof b.isPublished === 'boolean' ? (b.isPublished ? 1 : 0) : null,
    JSON.stringify({
      fr: { title: b.titleFr || oldTr.fr?.title, description: b.descFr ?? oldTr.fr?.description ?? '' },
      en: { title: b.titleEn || oldTr.en?.title, description: b.descEn ?? oldTr.en?.description ?? '' },
      ar: { title: b.titleAr || oldTr.ar?.title, description: b.descAr ?? oldTr.ar?.description ?? '' },
    }),
    Array.isArray(b.ingredients) ? JSON.stringify(b.ingredients) : null,
    b.steps ? JSON.stringify(b.steps) : null,
    targetId
  );

  db.prepare('INSERT INTO audit_logs (id, actor_user_id, action, target_table, target_id) VALUES (?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    req.user!.id,
    'update_recipe',
    'recipes',
    targetId
  );
  return res.json({ updated: true });
});

router.get('/admin/market', requireAdmin, (_req, res) => {
  const supermarkets = db.prepare('SELECT * FROM supermarkets').all();
  const prices = db
    .prepare(`
      SELECT pp.id, pp.regular_price_mad, pp.promo_price_mad, pp.reliability_status, pp.last_verified_at,
             mp.translations_json, s.name as supermarket_name
      FROM product_prices pp
      JOIN market_products mp ON mp.id = pp.product_id
      JOIN supermarkets s ON s.id = pp.supermarket_id
      ORDER BY s.name ASC
      LIMIT 80
    `)
    .all();
  return res.json({ supermarkets, prices });
});

router.patch('/admin/market/prices/:id', requireAdmin, (req, res) => {
  const targetId = String(req.params.id);
  const { regularPriceMad, promoPriceMad, reliabilityStatus } = req.body as {
    regularPriceMad?: number;
    promoPriceMad?: number | null;
    reliabilityStatus?: string;
  };
  db.prepare(`
    UPDATE product_prices SET
      regular_price_mad = COALESCE(?, regular_price_mad),
      promo_price_mad = ?,
      reliability_status = COALESCE(?, reliability_status),
      last_verified_at = datetime('now')
    WHERE id = ?
  `).run(regularPriceMad ?? null, promoPriceMad ?? null, reliabilityStatus ?? null, targetId);

  db.prepare('INSERT INTO audit_logs (id, actor_user_id, action, target_table, target_id) VALUES (?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    req.user!.id,
    'update_market_price',
    'product_prices',
    targetId
  );
  return res.json({ updated: true });
});

router.patch('/admin/users/:id/status', requireAdmin, (req, res) => {
  const { isActive } = req.body as { isActive: boolean };
  const targetId = String(req.params.id);
  db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, targetId);
  db.prepare('INSERT INTO audit_logs (id, actor_user_id, action, target_table, target_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    req.user!.id,
    isActive ? 'activate_user' : 'deactivate_user',
    'users',
    targetId,
    JSON.stringify({ isActive })
  );
  return res.json({ updated: true });
});

router.patch('/admin/users/:id/plan', requireAdmin, (req, res) => {
  const { plan } = req.body as { plan: 'free' | 'premium' };
  const targetId = String(req.params.id);
  if (plan !== 'free' && plan !== 'premium') return res.status(400).json({ error: 'Invalid plan' });
  db.prepare('UPDATE users SET subscription_plan = ? WHERE id = ?').run(plan, targetId);
  db.prepare('INSERT INTO audit_logs (id, actor_user_id, action, target_table, target_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    req.user!.id,
    'update_user_plan',
    'users',
    targetId,
    JSON.stringify({ plan })
  );
  return res.json({ updated: true });
});

router.post('/admin/recipes', requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const id = crypto.randomUUID();
  const slug = `${String(b.titleEn || 'recipe').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
  const servings = Number(b.servings || 2);
  const price = Number(b.estimatedPriceMad || 20);
  db.prepare(`
    INSERT INTO recipes (
      id, slug, cuisine, country_of_origin, image_url, prep_time_min, cook_time_min,
      servings, difficulty, estimated_price_mad, price_per_serving_mad, meal_type,
      is_vegetarian, is_student_friendly, calories_kcal, is_published, translations_json, ingredients_json, steps_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `).run(
    id,
    slug,
    String(b.cuisine || 'moroccan'),
    String(b.countryOfOrigin || 'Morocco'),
    String(b.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80'),
    Number(b.prepTimeMin || 15),
    Number(b.cookTimeMin || 20),
    servings,
    String(b.difficulty || 'easy'),
    price,
    Number((price / servings).toFixed(2)),
    String(b.mealType || 'lunch'),
    b.isVegetarian ? 1 : 0,
    b.isStudentFriendly === false ? 0 : 1,
    Number(b.caloriesKcal || 380),
    JSON.stringify({
      fr: { title: b.titleFr || b.titleEn, description: b.descFr || '' },
      en: { title: b.titleEn || b.titleFr, description: b.descEn || '' },
      ar: { title: b.titleAr || b.titleFr, description: b.descAr || '' },
    }),
    JSON.stringify(b.ingredients || []),
    JSON.stringify(b.steps || { fr: [], en: [], ar: [] })
  );

  db.prepare('INSERT INTO audit_logs (id, actor_user_id, action, target_table, target_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    req.user!.id,
    'create_recipe',
    'recipes',
    id,
    JSON.stringify({ slug })
  );
  return res.status(201).json({ id, slug });
});

router.delete('/admin/recipes/:id', requireAdmin, (req, res) => {
  const targetId = String(req.params.id);
  db.prepare('DELETE FROM recipes WHERE id = ?').run(targetId);
  db.prepare('INSERT INTO audit_logs (id, actor_user_id, action, target_table, target_id) VALUES (?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    req.user!.id,
    'delete_recipe',
    'recipes',
    targetId
  );
  return res.json({ deleted: true });
});

export default router;
