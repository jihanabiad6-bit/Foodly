import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'server', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'foodly.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    situation TEXT NOT NULL CHECK (situation IN ('student', 'employee', 'freelancer', 'entrepreneur', 'unemployed', 'high_school', 'other')),
    university_or_school TEXT,
    field_of_study TEXT,
    academic_level TEXT,
    study_year TEXT,
    company TEXT,
    professional_sector TEXT,
    professional_activity TEXT,
    city TEXT,
    phone TEXT,
    avatar_id TEXT NOT NULL DEFAULT 'avatar-1',
    avatar_url TEXT,
    role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
    email_verified INTEGER NOT NULL DEFAULT 0,
    verification_token TEXT,
    reset_token TEXT,
    reset_token_expires_at TEXT,
    onboarding_completed INTEGER NOT NULL DEFAULT 0,
    subscription_plan TEXT NOT NULL DEFAULT 'free' CHECK (subscription_plan IN ('free', 'premium')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS user_preferences (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    language TEXT NOT NULL DEFAULT 'fr' CHECK (language IN ('fr', 'en', 'ar')),
    theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
    household_size INTEGER NOT NULL DEFAULT 1,
    preferred_meal_types TEXT NOT NULL DEFAULT '["lunch","dinner"]',
    cooking_skill TEXT NOT NULL DEFAULT 'beginner',
    max_cooking_time_min INTEGER NOT NULL DEFAULT 45,
    preferred_cuisines TEXT NOT NULL DEFAULT '["moroccan"]',
    dietary_preference TEXT NOT NULL DEFAULT 'balanced',
    allergies TEXT NOT NULL DEFAULT '[]',
    monthly_budget_mad REAL NOT NULL DEFAULT 1200,
    weekly_budget_mad REAL NOT NULL DEFAULT 300,
    spending_frequency TEXT NOT NULL DEFAULT 'weekly',
    preferred_supermarkets TEXT NOT NULL DEFAULT '["marjane","carrefour","bim"]',
    preferred_categories TEXT NOT NULL DEFAULT '[]',
    shopping_frequency TEXT NOT NULL DEFAULT 'weekly',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS recipes (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    cuisine TEXT NOT NULL,
    country_of_origin TEXT NOT NULL,
    image_url TEXT NOT NULL,
    prep_time_min INTEGER NOT NULL,
    cook_time_min INTEGER NOT NULL,
    servings INTEGER NOT NULL DEFAULT 2,
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    estimated_price_mad REAL NOT NULL,
    price_per_serving_mad REAL NOT NULL,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack', 'dessert')),
    is_vegetarian INTEGER NOT NULL DEFAULT 0,
    is_halal INTEGER NOT NULL DEFAULT 1,
    dietary_tags TEXT NOT NULL DEFAULT '[]',
    allergens TEXT NOT NULL DEFAULT '[]',
    calories_kcal INTEGER,
    protein_g REAL,
    carbs_g REAL,
    fat_g REAL,
    translations_json TEXT NOT NULL,
    ingredients_json TEXT NOT NULL,
    steps_json TEXT NOT NULL,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS recipe_favorites (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, recipe_id)
  );

  CREATE TABLE IF NOT EXISTS meal_plans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    week_start_date TEXT NOT NULL,
    target_budget_mad REAL NOT NULL DEFAULT 300,
    household_size INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS planned_meals (
    id TEXT PRIMARY KEY,
    meal_plan_id TEXT NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
    recipe_id TEXT REFERENCES recipes(id) ON DELETE SET NULL,
    custom_title TEXT,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
    meal_slot TEXT NOT NULL CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
    servings INTEGER NOT NULL DEFAULT 1,
    estimated_cost_mad REAL NOT NULL DEFAULT 0,
    is_completed INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS inventory_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category_slug TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'unit',
    low_stock_threshold REAL NOT NULL DEFAULT 1,
    purchase_date TEXT,
    expiration_date TEXT,
    estimated_value_mad REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS inventory_transactions (
    id TEXT PRIMARY KEY,
    inventory_item_id TEXT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('added', 'consumed', 'wasted', 'adjusted', 'saved_from_waste')),
    quantity_delta REAL NOT NULL,
    estimated_value_mad REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS shopping_lists (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    meal_plan_id TEXT REFERENCES meal_plans(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS shopping_list_items (
    id TEXT PRIMARY KEY,
    shopping_list_id TEXT NOT NULL REFERENCES shopping_lists(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category_slug TEXT NOT NULL DEFAULT 'other',
    required_quantity REAL NOT NULL,
    inventory_deducted REAL NOT NULL DEFAULT 0,
    to_buy_quantity REAL NOT NULL,
    unit TEXT NOT NULL DEFAULT 'unit',
    estimated_unit_price_mad REAL NOT NULL DEFAULT 0,
    is_purchased INTEGER NOT NULL DEFAULT 0,
    preferred_supermarket_slug TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_slug TEXT NOT NULL,
    title TEXT NOT NULL,
    amount_mad REAL NOT NULL CHECK (amount_mad > 0),
    expense_date TEXT NOT NULL,
    supermarket_slug TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supermarkets (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    website_url TEXT,
    logo_color TEXT NOT NULL DEFAULT '#174D36',
    connector_status TEXT NOT NULL DEFAULT 'demo_feed' CHECK (connector_status IN ('active_api', 'public_catalog', 'demo_feed', 'unavailable'))
  );

  CREATE TABLE IF NOT EXISTS market_products (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    brand TEXT,
    category_slug TEXT NOT NULL,
    package_quantity REAL NOT NULL,
    package_unit TEXT NOT NULL CHECK (package_unit IN ('kg', 'g', 'L', 'ml', 'unit', 'pack')),
    image_url TEXT,
    translations_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS product_prices (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES market_products(id) ON DELETE CASCADE,
    supermarket_id TEXT NOT NULL REFERENCES supermarkets(id) ON DELETE CASCADE,
    regular_price_mad REAL NOT NULL,
    promo_price_mad REAL,
    discount_percent INTEGER DEFAULT 0,
    normalized_unit_price_mad REAL,
    reliability_status TEXT NOT NULL DEFAULT 'estimated' CHECK (reliability_status IN ('verified', 'estimated', 'unavailable')),
    source_label TEXT NOT NULL,
    source_url TEXT,
    valid_until TEXT,
    last_verified_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (product_id, supermarket_id)
  );

  CREATE TABLE IF NOT EXISTS price_history (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES market_products(id) ON DELETE CASCADE,
    supermarket_id TEXT NOT NULL REFERENCES supermarkets(id) ON DELETE CASCADE,
    observed_price_mad REAL NOT NULL,
    was_promo INTEGER NOT NULL DEFAULT 0,
    reliability_status TEXT NOT NULL,
    recorded_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS promotions (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES market_products(id) ON DELETE CASCADE,
    supermarket_id TEXT NOT NULL REFERENCES supermarkets(id) ON DELETE CASCADE,
    original_price_mad REAL NOT NULL,
    discounted_price_mad REAL NOT NULL,
    discount_percent INTEGER NOT NULL,
    valid_from TEXT NOT NULL,
    valid_until TEXT NOT NULL,
    source_label TEXT NOT NULL,
    reliability_status TEXT NOT NULL DEFAULT 'estimated',
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS ai_conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Foodly Assistant',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ai_messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'demo' CHECK (mode IN ('live_llm', 'demo')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('expiration', 'budget', 'shopping', 'promotion', 'meal_prep', 'weekly_plan', 'new_recipe', 'market_update', 'nutrition_tip')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    expiration_alerts INTEGER NOT NULL DEFAULT 1,
    budget_alerts INTEGER NOT NULL DEFAULT 1,
    shopping_reminders INTEGER NOT NULL DEFAULT 1,
    promotion_alerts INTEGER NOT NULL DEFAULT 1,
    meal_prep_reminders INTEGER NOT NULL DEFAULT 0,
    weekly_plan_reminders INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_table TEXT NOT NULL,
    target_id TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Controlled schema migrations (preserve existing data)
function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('shopping_list_items', 'plan_required_quantity', 'REAL NOT NULL DEFAULT 0');
ensureColumn('shopping_list_items', 'plan_inventory_quantity', 'REAL NOT NULL DEFAULT 0');
ensureColumn('recipes', 'image_credit_json', 'TEXT');
// Historical demo feeds were generated locally and cannot be verified prices.
db.exec("UPDATE product_prices SET reliability_status='estimated' WHERE reliability_status='verified' AND (lower(source_label) LIKE '%demo%' OR lower(source_label) LIKE '%foodly%')");
db.exec("UPDATE price_history SET reliability_status='estimated' WHERE reliability_status='verified' AND product_id IN (SELECT product_id FROM product_prices WHERE lower(source_label) LIKE '%demo%' OR lower(source_label) LIKE '%foodly%')");
ensureColumn('users', 'security_question', 'TEXT');
ensureColumn('users', 'security_answer_hash', 'TEXT');
ensureColumn('users', 'reset_attempts', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'reset_locked_until', 'TEXT');
ensureColumn('user_preferences', 'excluded_foods', "TEXT NOT NULL DEFAULT '[]'");
ensureColumn('recipes', 'is_student_friendly', 'INTEGER NOT NULL DEFAULT 1');

// Ensure recipes.meal_type CHECK allows 'dessert' on existing SQLite DBs
const recipesSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='recipes'").get() as { sql?: string })?.sql || '';
if (recipesSql && !recipesSql.includes("'dessert'")) {
  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec(`
    CREATE TABLE recipes_new (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      cuisine TEXT NOT NULL,
      country_of_origin TEXT NOT NULL,
      image_url TEXT NOT NULL,
      prep_time_min INTEGER NOT NULL,
      cook_time_min INTEGER NOT NULL,
      servings INTEGER NOT NULL DEFAULT 2,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
      estimated_price_mad REAL NOT NULL,
      price_per_serving_mad REAL NOT NULL,
      meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack', 'dessert')),
      is_vegetarian INTEGER NOT NULL DEFAULT 0,
      is_halal INTEGER NOT NULL DEFAULT 1,
      dietary_tags TEXT NOT NULL DEFAULT '[]',
      allergens TEXT NOT NULL DEFAULT '[]',
      calories_kcal INTEGER,
      protein_g REAL,
      carbs_g REAL,
      fat_g REAL,
      translations_json TEXT NOT NULL,
      ingredients_json TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      is_student_friendly INTEGER NOT NULL DEFAULT 1
    );
    INSERT INTO recipes_new SELECT id, slug, cuisine, country_of_origin, image_url, prep_time_min, cook_time_min, servings, difficulty, estimated_price_mad, price_per_serving_mad, meal_type, is_vegetarian, is_halal, dietary_tags, allergens, calories_kcal, protein_g, carbs_g, fat_g, translations_json, ingredients_json, steps_json, is_published, created_at, is_student_friendly FROM recipes;
    DROP TABLE recipes;
    ALTER TABLE recipes_new RENAME TO recipes;
  `);
  db.exec('PRAGMA foreign_keys = ON;');
}

// Ensure notifications.type CHECK allows new_recipe, market_update, nutrition_tip on existing DBs
const notifSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='notifications'").get() as { sql?: string })?.sql || '';
if (notifSql && !notifSql.includes("'new_recipe'")) {
  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec(`
    CREATE TABLE notifications_new (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('expiration', 'budget', 'shopping', 'promotion', 'meal_prep', 'weekly_plan', 'new_recipe', 'market_update', 'nutrition_tip')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO notifications_new SELECT id, user_id, type, title, message, is_read, created_at FROM notifications;
    DROP TABLE notifications;
    ALTER TABLE notifications_new RENAME TO notifications;
  `);
  db.exec('PRAGMA foreign_keys = ON;');
}

export default db;
