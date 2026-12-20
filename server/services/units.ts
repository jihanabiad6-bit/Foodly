export interface NormalizedQuantity {
  quantity: number;
  unit: string;
}

const aliases: Record<string, string> = {
  kg: 'kg',
  kilogram: 'kg',
  kilogramme: 'kg',
  g: 'g',
  gr: 'g',
  gram: 'g',
  gramme: 'g',
  l: 'L',
  litre: 'L',
  liter: 'L',
  ml: 'mL',
  millilitre: 'mL',
  unit: 'pièce',
  units: 'pièce',
  piece: 'pièce',
  'pièce': 'pièce',
  pieces: 'pièce',
  'pièces': 'pièce',
  pcs: 'pièce',
  pack: 'paquet',
  paquet: 'paquet',
  bottle: 'bouteille',
  bouteille: 'bouteille',
  can: 'boîte',
  boite: 'boîte',
  'boîte': 'boîte',
};

export function canonicalUnit(unit: string): string {
  const key = (unit || 'pièce').trim().toLowerCase();
  return aliases[key] || unit.trim();
}

export function ingredientKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/œ/g, 'oe')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const measures: Record<string, { group: string; factor: number }> = {
  g: { group: 'mass', factor: 1 },
  kg: { group: 'mass', factor: 1000 },
  mL: { group: 'volume', factor: 1 },
  L: { group: 'volume', factor: 1000 },
};

export function convertQuantity(quantity: number, from: string, to: string): number | null {
  const a = canonicalUnit(from);
  const b = canonicalUnit(to);
  if (a === b) return quantity;
  const x = measures[a];
  const y = measures[b];
  return x && y && x.group === y.group ? (quantity * x.factor) / y.factor : null;
}

export function normalizePhysicalUnit(quantity: number, unit: string): NormalizedQuantity {
  const u = canonicalUnit(unit);
  if (u === 'g' && quantity >= 1000) {
    return { quantity: Number((quantity / 1000).toFixed(2)), unit: 'kg' };
  }
  if (u === 'mL' && quantity >= 1000) {
    return { quantity: Number((quantity / 1000).toFixed(2)), unit: 'L' };
  }
  return { quantity: Number(quantity.toFixed(2)), unit: u };
}

export function tryMergeQuantities(q1: number, u1: string, q2: number, u2: string): NormalizedQuantity | null {
  const converted = convertQuantity(q2, u2, u1);
  return converted === null ? null : normalizePhysicalUnit(q1 + converted, u1);
}

// Average weight in kg per piece for common produce when recipes list them by unit
const PRODUCE_PIECE_TO_KG: Record<string, number> = {
  tomate: 0.15,
  tomates: 0.15,
  'pomme de terre': 0.2,
  'pommes de terre': 0.2,
  oignon: 0.15,
  oignons: 0.15,
  carotte: 0.1,
  carottes: 0.1,
  courgette: 0.25,
  courgettes: 0.25,
  aubergine: 0.3,
  aubergines: 0.3,
  poivron: 0.15,
  poivrons: 0.15,
  ail: 0.015,
  citron: 0.12,
  orange: 0.18,
  oranges: 0.18,
  pomme: 0.18,
  pommes: 0.18,
  banane: 0.15,
  bananes: 0.15,
};

const LIQUID_KEYWORDS = ['lait', 'huile', 'sauce soja', 'eau', 'jus', 'vinaigre', 'creme liquide', 'milk', 'oil', 'soy sauce', 'water'];
const KG_GOODS_KEYWORDS = [
  'farine', 'riz', 'pates', 'semoule', 'lentilles', 'pois chiches', 'sucre', 'sel',
  'poulet', 'viande', 'boeuf', 'fromage', 'epinards', 'nouilles',
  'flour', 'rice', 'pasta', 'semolina', 'lentils', 'chickpeas', 'chicken', 'beef', 'cheese', 'spinach', 'noodles',
];

/**
 * Converts recipe ingredient quantities into logical grocery shopping measures:
 * - Liquids -> L
 * - Fruits & Vegetables -> kg (including piece-to-kg estimation)
 * - Cereals, Flour, Pasta, Meat, Cheese -> kg
 * - Eggs / Bread -> pièce
 * - Canned goods -> boîte
 */
export function toLogicalShoppingMeasure(
  name: string,
  quantity: number,
  unit: string,
  categorySlug = 'other'
): NormalizedQuantity {
  const key = ingredientKey(name);
  const cu = canonicalUnit(unit);

  // 1. Liquids -> always Litres (L)
  if (LIQUID_KEYWORDS.some((kw) => key.includes(kw)) || cu === 'L' || cu === 'mL') {
    if (cu === 'mL') {
      return { quantity: Number(Math.max(0.05, quantity / 1000).toFixed(2)), unit: 'L' };
    }
    if (cu === 'L') {
      return { quantity: Number(quantity.toFixed(2)), unit: 'L' };
    }
    // Bottle/piece fallback
    return { quantity: Number(quantity.toFixed(2)), unit: 'L' };
  }

  // 2. Canned tuna -> boîte
  if (key.includes('thon') || key.includes('tuna')) {
    return { quantity: Math.ceil(quantity), unit: 'boîte' };
  }

  // 3. Eggs / Bread -> pièce
  if (key.includes('oeuf') || key.includes('egg') || key.includes('pain') || key.includes('bread')) {
    return { quantity: Math.ceil(quantity), unit: 'pièce' };
  }

  // 4. Fruits & Vegetables -> kg
  const produceWeight = Object.entries(PRODUCE_PIECE_TO_KG).find(([k]) => key.includes(k))?.[1];
  if (categorySlug === 'fruits_veg' || produceWeight !== undefined) {
    if (cu === 'kg') return { quantity: Number(quantity.toFixed(2)), unit: 'kg' };
    if (cu === 'g') return { quantity: Number(Math.max(0.05, quantity / 1000).toFixed(2)), unit: 'kg' };
    if (cu === 'pièce' && produceWeight) {
      return { quantity: Number(Math.max(0.1, quantity * produceWeight).toFixed(2)), unit: 'kg' };
    }
    return { quantity: Number(Math.max(0.25, quantity * 0.2).toFixed(2)), unit: 'kg' };
  }

  // 5. Flour, rice, pasta, legumes, meat, cheese -> kg
  if (
    KG_GOODS_KEYWORDS.some((kw) => key.includes(kw)) ||
    ['cereals', 'pasta', 'meat_fish'].includes(categorySlug)
  ) {
    if (cu === 'kg') return { quantity: Number(quantity.toFixed(2)), unit: 'kg' };
    if (cu === 'g') return { quantity: Number(Math.max(0.05, quantity / 1000).toFixed(2)), unit: 'kg' };
  }

  return normalizePhysicalUnit(quantity, cu);
}
