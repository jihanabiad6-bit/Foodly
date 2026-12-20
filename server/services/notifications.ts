import crypto from 'node:crypto';
import db from '../db.js';
import { checkRecipeSafety } from './foodSafety.js';

const NOTIF_COPY = {
  fr: {
    expTitle: 'Produits à consommer rapidement',
    expMsg: (items: string) => `Pensez à utiliser : ${items} avant leur date d’expiration.`,
    promoTitle: 'Promotions dans vos supermarchés préférés',
    promoMsg: (sm: string, prod: string, pct: number) => `${prod} est à -${pct}% chez ${sm}.`,
    planTitle: 'Rappel du planning du jour',
    planMsg: (count: number) => `Vous avez ${count} repas planifié(s) pour aujourd’hui.`,
    recipeTitle: 'Nouvelle recette adaptée à votre profil',
    recipeMsg: (title: string, price: number) => `Découvrez « ${title} » (${price} DH/portion), compatible avec vos préférences.`,
    marketTitle: 'Nouveauté catalogue marché',
    marketMsg: (sm: string) => `Le catalogue ${sm} a été mis à jour avec de nouveaux prix comparables.`,
    tipTitle: 'Conseil alimentaire Foodly',
    tipMsg: 'Astuce : regroupez vos achats frais sur 3 jours pour réduire le gaspillage et économiser jusqu’à 15%.',
  },
  en: {
    expTitle: 'Items expiring soon',
    expMsg: (items: string) => `Remember to use: ${items} before they expire.`,
    promoTitle: 'Deals at your preferred supermarkets',
    promoMsg: (sm: string, prod: string, pct: number) => `${prod} is ${pct}% off at ${sm}.`,
    planTitle: 'Today’s meal plan reminder',
    planMsg: (count: number) => `You have ${count} meal(s) planned for today.`,
    recipeTitle: 'New recipe tailored to your profile',
    recipeMsg: (title: string, price: number) => `Try "${title}" (${price} MAD/serving), safe for your preferences.`,
    marketTitle: 'Market catalog update',
    marketMsg: (sm: string) => `${sm} catalog prices have been refreshed for comparison.`,
    tipTitle: 'Foodly nutrition tip',
    tipMsg: 'Tip: Plan meals around ingredients already in your fridge to cut food waste and save up to 15%.',
  },
  ar: {
    expTitle: 'منتجات قريبة من انتهاء الصلاحية',
    expMsg: (items: string) => `تذكّر استخدام: ${items} قبل انتهاء الصلاحية.`,
    promoTitle: 'عروض في متاجرك المفضلة',
    promoMsg: (sm: string, prod: string, pct: number) => `${prod} بتخفيض -${pct}% لدى ${sm}.`,
    planTitle: 'تذكير بوجبات اليوم',
    planMsg: (count: number) => `لديك ${count} وجبة مخططة لليوم.`,
    recipeTitle: 'وصفة جديدة مناسبة لملفك',
    recipeMsg: (title: string, price: number) => `جرّب "${title}" (${price} درهم/حصة)، متوافقة مع تفضيلاتك وحساسيتك.`,
    marketTitle: 'تحديث جديد لكتالوج الأسواق',
    marketMsg: (sm: string) => `تم تحديث أسعار كتالوج ${sm} للمقارنة.`,
    tipTitle: 'نصيحة غذائية من Foodly',
    tipMsg: 'نصيحة: خطط لوجباتك حسب المكونات المتوفرة في الثلاجة لتقليل الهدر وتوفير حتى 15%.',
  },
};

function insertIfNotRecent(userId: string, type: string, title: string, message: string) {
  const today = new Date().toISOString().slice(0, 10);
  const exists = db
    .prepare("SELECT id FROM notifications WHERE user_id = ? AND type = ? AND title = ? AND created_at LIKE ?")
    .get(userId, type, title, `${today}%`);
  if (!exists) {
    db.prepare('INSERT INTO notifications (id, user_id, type, title, message) VALUES (?, ?, ?, ?, ?)').run(
      crypto.randomUUID(),
      userId,
      type,
      title,
      message
    );
  }
}

export function generatePersonalizedNotificationsForUser(userId: string) {
  const user = db.prepare('SELECT subscription_plan FROM users WHERE id = ?').get(userId) as { subscription_plan?: string } | undefined;
  const isPremium = user?.subscription_plan === 'premium';
  const prefs = db
    .prepare('SELECT language, preferred_supermarkets, preferred_cuisines, allergies, excluded_foods, dietary_preference FROM user_preferences WHERE user_id = ?')
    .get(userId) as
    | {
        language: string;
        preferred_supermarkets: string;
        preferred_cuisines: string;
        allergies: string;
        excluded_foods: string;
        dietary_preference: string;
      }
    | undefined;
  const nPrefs = db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?').get(userId) as
    | Record<string, number>
    | undefined;

  const lang = (prefs?.language && ['fr', 'en', 'ar'].includes(prefs.language) ? prefs.language : 'fr') as 'fr' | 'en' | 'ar';
  const copy = NOTIF_COPY[lang];
  const preferredStores: string[] = JSON.parse(prefs?.preferred_supermarkets || '["marjane","carrefour","bim"]');

  // 1. Expiration alerts
  if (!nPrefs || nPrefs.expiration_alerts) {
    const today = new Date();
    const inThreeDays = new Date(today.getTime() + 3 * 86400_000).toISOString().slice(0, 10);
    const expiring = db
      .prepare("SELECT name FROM inventory_items WHERE user_id = ? AND quantity > 0 AND expiration_date IS NOT NULL AND expiration_date <= ?")
      .all(userId, inThreeDays) as Array<{ name: string }>;

    if (expiring.length > 0) {
      insertIfNotRecent(userId, 'expiration', copy.expTitle, copy.expMsg(expiring.map((e) => e.name).slice(0, 3).join(', ')));
    }
  }

  // 2. Personalized supermarket promotions (Premium: advanced alerts)
  if (isPremium && (!nPrefs || nPrefs.promotion_alerts)) {
    const promos = db
      .prepare(`
        SELECT pr.discount_percent, mp.translations_json, s.name as sm_name, s.slug as sm_slug
        FROM promotions pr
        JOIN market_products mp ON mp.id = pr.product_id
        JOIN supermarkets s ON s.id = pr.supermarket_id
        WHERE pr.is_active = 1 AND pr.reliability_status = 'verified'
          AND date('now') BETWEEN pr.valid_from AND pr.valid_until
        ORDER BY pr.discount_percent DESC
      `)
      .all() as Array<{ discount_percent: number; translations_json: string; sm_name: string; sm_slug: string }>;

    const matched = promos.find((p) => preferredStores.includes(p.sm_slug)) || promos[0];
    if (matched) {
      const prodName = JSON.parse(matched.translations_json)[lang] || JSON.parse(matched.translations_json).fr;
      insertIfNotRecent(userId, 'promotion', copy.promoTitle, copy.promoMsg(matched.sm_name, prodName, matched.discount_percent));
    }
  }

  // 3. Today's meal plan reminder
  if (!nPrefs || nPrefs.weekly_plan_reminders) {
    const dayOfWeek = new Date().getDay() === 0 ? 7 : new Date().getDay();
    const countRow = db
      .prepare(`
        SELECT COUNT(*) as c FROM planned_meals pm
        JOIN meal_plans mp ON mp.id = pm.meal_plan_id
        WHERE mp.user_id = ? AND mp.is_active = 1 AND pm.day_of_week = ?
      `)
      .get(userId, dayOfWeek) as { c: number };
    if (countRow.c > 0) {
      insertIfNotRecent(userId, 'weekly_plan', copy.planTitle, copy.planMsg(countRow.c));
    }
  }

  // 4. Premium: personalized safe recipe recommendation matching preferred cuisines/allergies
  if (isPremium) {
    const prefCuisines: string[] = JSON.parse(prefs?.preferred_cuisines || '["moroccan"]');
    const safety = {
      allergies: JSON.parse(prefs?.allergies || '[]'),
      excludedFoods: JSON.parse(prefs?.excluded_foods || '[]'),
      dietaryPreference: prefs?.dietary_preference || 'balanced',
    };
    const candidateRecipes = db.prepare('SELECT * FROM recipes WHERE is_published = 1 ORDER BY created_at DESC LIMIT 20').all() as Array<
      Record<string, unknown>
    >;
    const safeMatch = candidateRecipes.find((r) => {
      const tr = JSON.parse(r.translations_json as string);
      const check = checkRecipeSafety(
        {
          isVegetarian: Boolean(r.is_vegetarian),
          allergens: JSON.parse((r.allergens as string) || '[]'),
          ingredients: JSON.parse((r.ingredients_json as string) || '[]'),
          title: tr?.fr?.title,
        },
        safety
      );
      return check.safe && (prefCuisines.length === 0 || prefCuisines.includes(r.cuisine as string));
    });
    if (safeMatch) {
      const tr = JSON.parse(safeMatch.translations_json as string);
      insertIfNotRecent(userId, 'new_recipe', copy.recipeTitle, copy.recipeMsg(tr[lang]?.title || tr.fr?.title, Number(safeMatch.price_per_serving_mad)));
    }

    // 5. Premium: market catalog update & nutrition tip
    const recentStore = db.prepare(`SELECT s.name, s.slug FROM price_history h JOIN supermarkets s ON s.id=h.supermarket_id
      WHERE h.reliability_status='verified' AND h.recorded_at >= datetime('now','-1 day') ORDER BY h.recorded_at DESC`).all() as Array<{name:string;slug:string}>;
    const firstStore = recentStore.find(s => preferredStores.includes(s.slug));
    if (firstStore) insertIfNotRecent(userId, 'market_update', copy.marketTitle, copy.marketMsg(firstStore.name));
    insertIfNotRecent(userId, 'nutrition_tip', copy.tipTitle, copy.tipMsg);
  }
}

export function startNotificationScheduler() {
  // Run every 30 minutes for active users
  const timer = setInterval(() => {
    try {
      const users = db.prepare('SELECT id FROM users WHERE is_active = 1').all() as Array<{ id: string }>;
      for (const u of users) {
        generatePersonalizedNotificationsForUser(u.id);
      }
    } catch (err) {
      console.error('[Notification Scheduler]', err);
    }
  }, 30 * 60_000);
  timer.unref();
}
