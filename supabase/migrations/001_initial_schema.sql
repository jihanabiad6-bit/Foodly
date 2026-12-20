-- Foodly by NovaLife — 001_initial_schema.sql
-- Complete normalized PostgreSQL / Supabase schema

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================
-- 1. AUTHENTICATION, PROFILES & ROLES
-- ==========================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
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
  avatar_url TEXT,
  avatar_id TEXT NOT NULL DEFAULT 'avatar-1',
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.application_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (name IN ('USER', 'ADMIN')),
  description TEXT
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.application_roles(id) ON DELETE RESTRICT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'fr' CHECK (language IN ('fr', 'en', 'ar')),
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  household_size INTEGER NOT NULL DEFAULT 1 CHECK (household_size >= 1 AND household_size <= 20),
  preferred_meal_types TEXT[] NOT NULL DEFAULT ARRAY['lunch', 'dinner'],
  cooking_skill TEXT NOT NULL DEFAULT 'beginner' CHECK (cooking_skill IN ('beginner', 'intermediate', 'advanced')),
  max_cooking_time_min INTEGER NOT NULL DEFAULT 45 CHECK (max_cooking_time_min > 0),
  preferred_cuisines TEXT[] NOT NULL DEFAULT ARRAY['moroccan'],
  dietary_preference TEXT NOT NULL DEFAULT 'balanced',
  monthly_budget_mad NUMERIC(10, 2) NOT NULL DEFAULT 1200.00 CHECK (monthly_budget_mad >= 0),
  weekly_budget_mad NUMERIC(10, 2) NOT NULL DEFAULT 300.00 CHECK (weekly_budget_mad >= 0),
  spending_frequency TEXT NOT NULL DEFAULT 'weekly',
  preferred_supermarkets TEXT[] NOT NULL DEFAULT ARRAY['marjane', 'carrefour', 'bim'],
  preferred_categories TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  shopping_frequency TEXT NOT NULL DEFAULT 'weekly',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.dietary_restrictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.user_dietary_restrictions (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  restriction_id UUID NOT NULL REFERENCES public.dietary_restrictions(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, restriction_id)
);

CREATE TABLE IF NOT EXISTS public.user_allergies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  allergen TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'moderate' CHECK (severity IN ('mild', 'moderate', 'severe')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 2. INTERNATIONAL RECIPES
-- ==========================================
CREATE TABLE IF NOT EXISTS public.cuisines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  country_code TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.recipe_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  cuisine_id UUID NOT NULL REFERENCES public.cuisines(id) ON DELETE RESTRICT,
  category_id UUID REFERENCES public.recipe_categories(id) ON DELETE SET NULL,
  country_of_origin TEXT NOT NULL,
  image_url TEXT NOT NULL,
  prep_time_min INTEGER NOT NULL CHECK (prep_time_min >= 0),
  cook_time_min INTEGER NOT NULL CHECK (cook_time_min >= 0),
  servings INTEGER NOT NULL DEFAULT 2 CHECK (servings > 0),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  estimated_price_mad NUMERIC(10, 2) NOT NULL CHECK (estimated_price_mad >= 0),
  price_per_serving_mad NUMERIC(10, 2) GENERATED ALWAYS AS (ROUND(estimated_price_mad / servings, 2)) STORED,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  is_vegetarian BOOLEAN NOT NULL DEFAULT FALSE,
  is_halal BOOLEAN NOT NULL DEFAULT TRUE,
  dietary_tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  allergens TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  calories_kcal INTEGER,
  protein_g NUMERIC(6, 2),
  carbs_g NUMERIC(6, 2),
  fat_g NUMERIC(6, 2),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recipe_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('fr', 'en', 'ar')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  UNIQUE (recipe_id, language)
);

CREATE TABLE IF NOT EXISTS public.ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  default_unit TEXT NOT NULL,
  category_slug TEXT NOT NULL DEFAULT 'other'
);

CREATE TABLE IF NOT EXISTS public.ingredient_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('fr', 'en', 'ar')),
  name TEXT NOT NULL,
  UNIQUE (ingredient_id, language)
);

CREATE TABLE IF NOT EXISTS public.recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  quantity NUMERIC(10, 2) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  is_optional BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.recipe_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL CHECK (step_number > 0),
  language TEXT NOT NULL CHECK (language IN ('fr', 'en', 'ar')),
  instruction TEXT NOT NULL,
  UNIQUE (recipe_id, step_number, language)
);

CREATE TABLE IF NOT EXISTS public.recipe_favorites (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, recipe_id)
);

-- ==========================================
-- 3. MEAL PLANNING
-- ==========================================
CREATE TABLE IF NOT EXISTS public.meal_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  week_start_date DATE NOT NULL,
  target_budget_mad NUMERIC(10, 2) NOT NULL DEFAULT 300.00 CHECK (target_budget_mad >= 0),
  household_size INTEGER NOT NULL DEFAULT 1 CHECK (household_size > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.planned_meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_plan_id UUID NOT NULL REFERENCES public.meal_plans(id) ON DELETE CASCADE,
  recipe_id UUID REFERENCES public.recipes(id) ON DELETE SET NULL,
  custom_title TEXT,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  meal_slot TEXT NOT NULL CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  servings INTEGER NOT NULL DEFAULT 1 CHECK (servings > 0),
  estimated_cost_mad NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (estimated_cost_mad >= 0),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 4. INVENTORY & ANTI-WASTE
-- ==========================================
CREATE TABLE IF NOT EXISTS public.product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category_slug TEXT NOT NULL REFERENCES public.product_categories(slug),
  quantity NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit TEXT NOT NULL DEFAULT 'unit',
  low_stock_threshold NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (low_stock_threshold >= 0),
  purchase_date DATE,
  expiration_date DATE,
  estimated_value_mad NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (estimated_value_mad >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inventory_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('added', 'consumed', 'wasted', 'adjusted', 'saved_from_waste')),
  quantity_delta NUMERIC(10, 2) NOT NULL,
  estimated_value_mad NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 5. SHOPPING LISTS
-- ==========================================
CREATE TABLE IF NOT EXISTS public.shopping_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Ma liste de courses',
  meal_plan_id UUID REFERENCES public.meal_plans(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shopping_list_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shopping_list_id UUID NOT NULL REFERENCES public.shopping_lists(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category_slug TEXT NOT NULL DEFAULT 'other',
  required_quantity NUMERIC(10, 2) NOT NULL CHECK (required_quantity >= 0),
  inventory_deducted NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (inventory_deducted >= 0),
  to_buy_quantity NUMERIC(10, 2) NOT NULL CHECK (to_buy_quantity >= 0),
  unit TEXT NOT NULL DEFAULT 'unit',
  estimated_unit_price_mad NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (estimated_unit_price_mad >= 0),
  is_purchased BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_supermarket_slug TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 6. BUDGET & FINANCIAL SYSTEM
-- ==========================================
CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_type TEXT NOT NULL CHECK (period_type IN ('monthly', 'weekly')),
  amount_mad NUMERIC(10, 2) NOT NULL CHECK (amount_mad >= 0),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, period_type, period_start)
);

CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_slug TEXT NOT NULL REFERENCES public.expense_categories(slug),
  title TEXT NOT NULL,
  amount_mad NUMERIC(10, 2) NOT NULL CHECK (amount_mad > 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  supermarket_slug TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.budget_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_id UUID NOT NULL REFERENCES public.budgets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  threshold_percent INTEGER NOT NULL CHECK (threshold_percent IN (50, 80, 100)),
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (budget_id, threshold_percent)
);

-- ==========================================
-- 7. MARKET INTELLIGENCE (MOROCCO)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.supermarkets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  website_url TEXT,
  logo_color TEXT NOT NULL DEFAULT '#174D36',
  connector_status TEXT NOT NULL DEFAULT 'demo_feed' CHECK (connector_status IN ('active_api', 'public_catalog', 'demo_feed', 'unavailable'))
);

CREATE TABLE IF NOT EXISTS public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supermarket_id UUID NOT NULL REFERENCES public.supermarkets(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  brand TEXT,
  category_slug TEXT NOT NULL REFERENCES public.product_categories(slug),
  package_quantity NUMERIC(10, 2) NOT NULL CHECK (package_quantity > 0),
  package_unit TEXT NOT NULL CHECK (package_unit IN ('kg', 'g', 'L', 'ml', 'unit', 'pack')),
  image_url TEXT
);

CREATE TABLE IF NOT EXISTS public.product_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('fr', 'en', 'ar')),
  name TEXT NOT NULL,
  UNIQUE (product_id, language)
);

CREATE TABLE IF NOT EXISTS public.data_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('official_website', 'catalog_brochure', 'partner_api', 'demo_dataset')),
  base_url TEXT,
  last_sync_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.product_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  supermarket_id UUID NOT NULL REFERENCES public.supermarkets(id) ON DELETE CASCADE,
  regular_price_mad NUMERIC(10, 2) NOT NULL CHECK (regular_price_mad >= 0),
  promo_price_mad NUMERIC(10, 2) CHECK (promo_price_mad >= 0),
  discount_percent INTEGER DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  normalized_unit_price_mad NUMERIC(10, 4),
  reliability_status TEXT NOT NULL DEFAULT 'estimated' CHECK (reliability_status IN ('verified', 'estimated', 'unavailable')),
  source_id UUID REFERENCES public.data_sources(id) ON DELETE SET NULL,
  source_url TEXT,
  valid_until DATE,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, supermarket_id)
);

CREATE TABLE IF NOT EXISTS public.price_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  supermarket_id UUID NOT NULL REFERENCES public.supermarkets(id) ON DELETE CASCADE,
  observed_price_mad NUMERIC(10, 2) NOT NULL CHECK (observed_price_mad >= 0),
  was_promo BOOLEAN NOT NULL DEFAULT FALSE,
  reliability_status TEXT NOT NULL CHECK (reliability_status IN ('verified', 'estimated', 'unavailable')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.price_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  supermarket_id UUID NOT NULL REFERENCES public.supermarkets(id) ON DELETE CASCADE,
  data_source_id UUID REFERENCES public.data_sources(id) ON DELETE SET NULL,
  raw_price_mad NUMERIC(10, 2) NOT NULL,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  supermarket_id UUID NOT NULL REFERENCES public.supermarkets(id) ON DELETE CASCADE,
  original_price_mad NUMERIC(10, 2) NOT NULL,
  discounted_price_mad NUMERIC(10, 2) NOT NULL,
  discount_percent INTEGER NOT NULL CHECK (discount_percent BETWEEN 1 AND 99),
  valid_from DATE NOT NULL,
  valid_until DATE NOT NULL,
  source_label TEXT NOT NULL,
  reliability_status TEXT NOT NULL DEFAULT 'estimated' CHECK (reliability_status IN ('verified', 'estimated', 'unavailable')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ==========================================
-- 8. AI ASSISTANT, NOTIFICATIONS, SUBSCRIPTIONS, ADMIN
-- ==========================================
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Foodly Assistant',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'demo' CHECK (mode IN ('live_llm', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  tokens_estimated INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('expiration', 'budget', 'shopping', 'promotion', 'meal_prep', 'weekly_plan')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  expiration_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  budget_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  shopping_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  promotion_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  meal_prep_reminders BOOLEAN NOT NULL DEFAULT FALSE,
  weekly_plan_reminders BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code IN ('free', 'premium')),
  name TEXT NOT NULL,
  price_mad_monthly NUMERIC(10, 2) NOT NULL DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'past_due')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_mad NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 9. INDEXES FOR PERFORMANCE
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_recipes_cuisine ON public.recipes(cuisine_id);
CREATE INDEX IF NOT EXISTS idx_recipes_meal_type ON public.recipes(meal_type);
CREATE INDEX IF NOT EXISTS idx_inventory_user_exp ON public.inventory_items(user_id, expiration_date);
CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON public.expenses(user_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_product_prices_prod ON public.product_prices(product_id);
CREATE INDEX IF NOT EXISTS idx_price_history_prod_date ON public.price_history(product_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read);
