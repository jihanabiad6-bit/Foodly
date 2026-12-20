-- Foodly by NovaLife — 002_rls_views_functions.sql
-- Row Level Security (RLS), Helper Functions, and Database Views

-- Helper function: check if current authenticated user has ADMIN role
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.application_roles ar ON ar.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND ar.name = 'ADMIN'
  );
$$;

-- Trigger: auto-assign USER role and default preferences on profile creation
CREATE OR REPLACE FUNCTION public.handle_new_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_role_id UUID;
BEGIN
  SELECT id INTO v_user_role_id FROM public.application_roles WHERE name = 'USER' LIMIT 1;
  IF v_user_role_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role_id) VALUES (NEW.id, v_user_role_id)
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.user_preferences (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  INSERT INTO public.notification_preferences (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_created ON public.profiles;
CREATE TRIGGER on_profile_created
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_profile();

-- Enable RLS on all user-owned tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_dietary_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_allergies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planned_meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: users can view/update their own profile; admins can view all
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (id = auth.uid() OR public.is_admin());
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- User roles: users can read own roles; only admins can manage roles (never self-assign)
CREATE POLICY "user_roles_select" ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "user_roles_admin_manage" ON public.user_roles FOR ALL USING (public.is_admin());

-- Generic own-row policies
CREATE POLICY "prefs_own" ON public.user_preferences FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "diet_own" ON public.user_dietary_restrictions FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "allergies_own" ON public.user_allergies FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "fav_own" ON public.recipe_favorites FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "meal_plans_own" ON public.meal_plans FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "planned_meals_own" ON public.planned_meals FOR ALL USING (
  EXISTS (SELECT 1 FROM public.meal_plans mp WHERE mp.id = meal_plan_id AND mp.user_id = auth.uid())
);
CREATE POLICY "inventory_own" ON public.inventory_items FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "inv_tx_own" ON public.inventory_transactions FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "shopping_own" ON public.shopping_lists FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "shopping_items_own" ON public.shopping_list_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.shopping_lists sl WHERE sl.id = shopping_list_id AND sl.user_id = auth.uid())
);
CREATE POLICY "budgets_own" ON public.budgets FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "expenses_own" ON public.expenses FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "budget_alerts_own" ON public.budget_alerts FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "ai_conv_own" ON public.ai_conversations FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "ai_msg_own" ON public.ai_messages FOR ALL USING (
  EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid())
);
CREATE POLICY "notif_own" ON public.notifications FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "notif_prefs_own" ON public.notification_preferences FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "subs_own" ON public.subscriptions FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "payments_own" ON public.payment_transactions FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "audit_admin_only" ON public.audit_logs FOR ALL USING (public.is_admin());

-- Views
CREATE OR REPLACE VIEW public.v_expiring_inventory AS
SELECT
  i.*,
  CASE
    WHEN i.expiration_date IS NULL THEN 'fresh'
    WHEN i.expiration_date < CURRENT_DATE THEN 'expired'
    WHEN i.expiration_date <= CURRENT_DATE + INTERVAL '3 days' THEN 'expiring_soon'
    WHEN i.quantity <= i.low_stock_threshold THEN 'low_stock'
    ELSE 'fresh'
  END AS status
FROM public.inventory_items i;

CREATE OR REPLACE VIEW public.v_cheapest_products AS
SELECT DISTINCT ON (pp.product_id)
  pp.product_id,
  s.slug AS supermarket_slug,
  s.name AS supermarket_name,
  COALESCE(pp.promo_price_mad, pp.regular_price_mad) AS effective_price_mad,
  pp.reliability_status,
  pp.last_verified_at
FROM public.product_prices pp
JOIN public.supermarkets s ON s.id = pp.supermarket_id
WHERE pp.reliability_status <> 'unavailable'
ORDER BY pp.product_id, COALESCE(pp.promo_price_mad, pp.regular_price_mad) ASC;
