// Centralized Food Safety, Allergy, and Dietary Compatibility Engine

const ALLERGEN_SYNONYMS: Record<string, string[]> = {
  milk: ['milk', 'lait', 'حليب', 'dairy', 'lactose', 'fromage', 'cheese', 'جبن', 'yaourt', 'yogurt', 'زبادي', 'crème', 'cream', 'beurre', 'butter', 'parmesan', 'mozzarella'],
  dairy: ['milk', 'lait', 'حليب', 'dairy', 'lactose', 'fromage', 'cheese', 'جبن', 'yaourt', 'yogurt', 'زبادي', 'crème', 'cream', 'beurre', 'butter'],
  lactose: ['milk', 'lait', 'حليب', 'dairy', 'lactose', 'fromage', 'cheese', 'جبن', 'yaourt', 'yogurt', 'زبادي', 'crème', 'cream', 'beurre', 'butter'],
  eggs: ['egg', 'eggs', 'œuf', 'œufs', 'oeuf', 'oeufs', 'بيض', 'mayonnaise', 'omelette', 'frittata'],
  gluten: ['gluten', 'wheat', 'blé', 'قمح', 'flour', 'farine', 'دقيق', 'bread', 'pain', 'خبز', 'pasta', 'pâtes', 'معكرونة', 'semolina', 'semoule', 'سميد', 'couscous', 'noodles', 'nouilles', 'نودلز', 'tortilla', 'spaghetti', 'penne', 'lasagne'],
  soy: ['soy', 'soja', 'صويا', 'soy sauce', 'sauce soja', 'صلصة الصويا', 'tofu', 'edamame'],
  fish: ['fish', 'poisson', 'سمك', 'tuna', 'thon', 'تونة', 'salmon', 'saumon', 'sardine'],
  tuna: ['tuna', 'thon', 'تونة', 'fish', 'poisson'],
  peanuts: ['peanut', 'peanuts', 'arachide', 'arachides', 'cacahuète', 'فول سوداني'],
  nuts: ['nut', 'nuts', 'noix', 'amande', 'almond', 'noisette', 'hazelnut', 'مكسرات'],
  meat: ['chicken', 'poulet', 'دجاج', 'beef', 'bœuf', 'boeuf', 'viande', 'لحم', 'kefta', 'كفتة', 'meat'],
};

export interface SafetyProfile {
  allergies: string[];
  excludedFoods: string[];
  dietaryPreference: string;
}

export interface RecipeForSafety {
  isVegetarian?: boolean;
  allergens?: string[];
  ingredients?: Array<{ name_fr?: string; name_en?: string; name_ar?: string }>;
  title?: string;
}

function expandTerms(rawTerms: string[]): string[] {
  const expanded = new Set<string>();
  for (const raw of rawTerms) {
    const clean = raw.trim().toLowerCase();
    if (!clean) continue;
    expanded.add(clean);
    for (const [key, syns] of Object.entries(ALLERGEN_SYNONYMS)) {
      if (clean === key || syns.some((s) => clean.includes(s) || s.includes(clean))) {
        expanded.add(key);
        syns.forEach((s) => expanded.add(s));
      }
    }
  }
  return Array.from(expanded);
}

export function checkRecipeSafety(
  recipe: RecipeForSafety,
  profile: SafetyProfile
): { safe: boolean; reasons: string[] } {
  const reasons: string[] = [];

  if (profile.dietaryPreference === 'vegetarian' && recipe.isVegetarian === false) {
    reasons.push('non_vegetarian');
  }

  const forbiddenTerms = expandTerms([...(profile.allergies || []), ...(profile.excludedFoods || [])]);
  if (forbiddenTerms.length && (!recipe.ingredients || recipe.ingredients.length === 0)) {
    reasons.push('missing_ingredients');
  }
  if (forbiddenTerms.length === 0) {
    return { safe: reasons.length === 0, reasons };
  }

  const recipeAllergens = (recipe.allergens || []).map((a) => a.toLowerCase());
  const ingredientTexts = (recipe.ingredients || []).flatMap((ing) => [
    (ing.name_fr || '').toLowerCase(),
    (ing.name_en || '').toLowerCase(),
    (ing.name_ar || '').toLowerCase(),
  ]);
  const titleText = (recipe.title || '').toLowerCase();

  for (const term of forbiddenTerms) {
    const hitAllergen = recipeAllergens.some((a) => a.includes(term) || term.includes(a));
    const hitIng = ingredientTexts.some((txt) => txt && (txt.includes(term) || term.includes(txt)));
    const hitTitle = titleText.includes(term);

    if (hitAllergen || hitIng || hitTitle) {
      reasons.push(term);
      break;
    }
  }

  return { safe: reasons.length === 0, reasons };
}
