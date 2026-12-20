import crypto from 'node:crypto';
import db from './db.js';
import { hashPassword, assignDeterministicAvatar } from './auth.js';
import { seedRecipesIfEmpty } from './seedRecipes.js';
import { seedMarketIfEmpty } from './seedMarket.js';

export function runSeed() {
  seedRecipesIfEmpty();
  seedMarketIfEmpty();

  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@foodly.ma') as { id: string } | undefined;
  if (!existingAdmin) {
    const adminId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, first_name, last_name, situation, company, professional_sector,
        avatar_id, role, email_verified, onboarding_completed, subscription_plan, security_question, security_answer_hash
      ) VALUES (?, ?, ?, ?, ?, 'employee', 'NovaLife', 'FoodTech & IA', ?, 'ADMIN', 1, 1, 'premium', ?, ?)
    `).run(
      adminId,
      'admin@foodly.ma',
      hashPassword('AdminFoodly2026!'),
      'Yassine',
      'El Amrani',
      assignDeterministicAvatar('admin@foodly.ma'),
      'Quelle est votre entreprise ?',
      hashPassword('novalife')
    );

    db.prepare('INSERT OR IGNORE INTO user_preferences (user_id, language, monthly_budget_mad, weekly_budget_mad) VALUES (?, ?, ?, ?)').run(
      adminId,
      'fr',
      2000,
      500
    );
    db.prepare('INSERT OR IGNORE INTO notification_preferences (user_id) VALUES (?)').run(adminId);
  }

  const existingStudent = db.prepare('SELECT id FROM users WHERE email = ?').get('salma@foodly.ma') as { id: string } | undefined;
  if (!existingStudent) {
    const studentId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, first_name, last_name, situation, university_or_school, field_of_study,
        academic_level, study_year, avatar_id, role, email_verified, onboarding_completed, subscription_plan,
        security_question, security_answer_hash
      ) VALUES (?, ?, ?, ?, ?, 'student', 'Université Mohammed V', 'Informatique & Data', 'Master', '2ème année', ?, 'USER', 1, 1, 'free', ?, ?)
    `).run(
      studentId,
      'salma@foodly.ma',
      hashPassword('StudentFoodly2026!'),
      'Salma',
      'Bennani',
      assignDeterministicAvatar('salma@foodly.ma'),
      'Quel est le nom de votre université ?',
      hashPassword('mohammed v')
    );

    db.prepare(`
      INSERT OR IGNORE INTO user_preferences (
        user_id, language, household_size, preferred_cuisines, dietary_preference, monthly_budget_mad, weekly_budget_mad, preferred_supermarkets
      ) VALUES (?, 'fr', 1, '["moroccan","korean","italian"]', 'balanced', 1000, 250, '["marjane","carrefour","bim"]')
    `).run(studentId);
    db.prepare('INSERT OR IGNORE INTO notification_preferences (user_id) VALUES (?)').run(studentId);

    const today = new Date();
    const fmt = (offsetDays: number) => new Date(today.getTime() + offsetDays * 86400_000).toISOString().slice(0, 10);

    // Sample inventory with expiring-soon items
    const invItems = [
      ['Œufs', 'dairy', 4, 'unit', 2, fmt(-4), fmt(2), 6.5],
      ['Tomates', 'fruits_veg', 3, 'unit', 2, fmt(-3), fmt(1), 4.5],
      ['Pommes de terre', 'fruits_veg', 4, 'unit', 2, fmt(-5), fmt(8), 5.0],
      ['Lait UHT', 'dairy', 1, 'L', 1, fmt(-2), fmt(5), 9.2],
      ['Riz long', 'cereals', 500, 'g', 200, fmt(-10), fmt(90), 8.5],
      ['Yaourt nature', 'dairy', 2, 'unit', 2, fmt(-6), fmt(-1), 5.0],
    ] as const;

    const insInv = db.prepare(`
      INSERT INTO inventory_items (id, user_id, name, category_slug, quantity, unit, low_stock_threshold, purchase_date, expiration_date, estimated_value_mad)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const [name, cat, qty, unit, thresh, pDate, eDate, val] of invItems) {
      insInv.run(crypto.randomUUID(), studentId, name, cat, qty, unit, thresh, pDate, eDate, val);
    }

    // Sample expenses
    const insExp = db.prepare(`
      INSERT INTO expenses (id, user_id, category_slug, title, amount_mad, expense_date, supermarket_slug, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleExpenses = [
      ['groceries', 'Courses Carrefour (Lait, Œufs, Légumes)', 142.5, fmt(-6), 'carrefour', 'Courses hebdomadaires'],
      ['groceries', 'BIM Promo Pâtes & Thon', 84.0, fmt(-3), 'bim', 'Promotions semaine'],
      ['fruits_veg', 'Marché fruits & légumes', 48.0, fmt(-1), null, 'Tomates, oignons, pommes'],
      ['snacks', 'Café & collation campus', 22.0, fmt(0), null, 'Pause'],
    ] as const;
    for (const [cat, title, amt, dt, sm, notes] of sampleExpenses) {
      insExp.run(crypto.randomUUID(), studentId, cat, title, amt, dt, sm, notes);
    }

    // Sample notifications
    const insNotif = db.prepare('INSERT INTO notifications (id, user_id, type, title, message) VALUES (?, ?, ?, ?, ?)');
    insNotif.run(
      crypto.randomUUID(),
      studentId,
      'expiration',
      'Produits à consommer vite',
      'Vos tomates expirent demain et vos œufs dans 2 jours. Découvrez des recettes anti-gaspi !'
    );
    insNotif.run(
      crypto.randomUUID(),
      studentId,
      'promotion',
      'Promo détectée chez Carrefour',
      'Le Lait UHT 1L et le Thon en pack sont en promotion cette semaine.'
    );
  }

  // Ensure demo users have security questions if DB already existed before migration
  db.prepare(
    "UPDATE users SET security_question = 'Quel est le nom de votre université ?', security_answer_hash = ? WHERE email = 'salma@foodly.ma' AND security_question IS NULL"
  ).run(hashPassword('mohammed v'));
  db.prepare(
    "UPDATE users SET security_question = 'Quelle est votre entreprise ?', security_answer_hash = ? WHERE email = 'admin@foodly.ma' AND security_question IS NULL"
  ).run(hashPassword('novalife'));

  // Seed User 2: Karim (Premium USER account)
  const existingPremium = db.prepare('SELECT id FROM users WHERE email = ?').get('karim@foodly.ma') as { id: string } | undefined;
  if (!existingPremium) {
    const premId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO users (
        id, email, password_hash, first_name, last_name, situation, company, professional_sector,
        avatar_id, role, email_verified, onboarding_completed, subscription_plan, security_question, security_answer_hash
      ) VALUES (?, ?, ?, ?, ?, 'employee', 'TechMaroc', 'Ingénierie', ?, 'USER', 1, 1, 'premium', ?, ?)
    `).run(
      premId,
      'karim@foodly.ma',
      hashPassword('PremiumFoodly2026!'),
      'Karim',
      'Tazi',
      assignDeterministicAvatar('karim@foodly.ma'),
      'Quelle est votre ville de naissance ?',
      hashPassword('casablanca')
    );

    db.prepare(`
      INSERT OR IGNORE INTO user_preferences (
        user_id, language, household_size, preferred_cuisines, dietary_preference, monthly_budget_mad, weekly_budget_mad, preferred_supermarkets
      ) VALUES (?, 'fr', 2, '["moroccan","japanese","italian"]', 'balanced', 2000, 500, '["marjane","carrefour","bim"]')
    `).run(premId);
    db.prepare('INSERT OR IGNORE INTO notification_preferences (user_id) VALUES (?)').run(premId);

    const today = new Date();
    const fmt = (offsetDays: number) => new Date(today.getTime() + offsetDays * 86400_000).toISOString().slice(0, 10);
    db.prepare(`
      INSERT INTO inventory_items (id, user_id, name, category_slug, quantity, unit, low_stock_threshold, purchase_date, expiration_date, estimated_value_mad)
      VALUES (?, ?, 'Lait UHT', 'dairy', 2, 'L', 1, ?, ?, 18.4)
    `).run(crypto.randomUUID(), premId, fmt(-2), fmt(4));
    db.prepare(`
      INSERT INTO expenses (id, user_id, category_slug, title, amount_mad, expense_date, supermarket_slug, notes)
      VALUES (?, ?, 'groceries', 'Courses Marjane', 320, ?, 'marjane', 'Panier hebdomadaire')
    `).run(crypto.randomUUID(), premId, fmt(-2));
  }
}
