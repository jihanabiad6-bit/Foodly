# Foodly by NovaLife — System Architecture & Database ERD

## 1. Architecture Overview

Foodly is built as a modular full-stack FoodTech platform combining:
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + shadcn-style UI + Recharts + Framer Motion + i18next (`fr`, `en`, `ar` with RTL).
- **Backend API**: Node.js + Express + `node:sqlite` (built-in SQLite in Node 24) with JWT authentication, `scrypt` password hashing, Zod input validation, rate limiting, role-based access control (`USER` / `ADMIN`), and audit logging.
- **Supabase Cloud Ready**: Complete PostgreSQL migrations (`supabase/migrations/`), Row Level Security (RLS), database views/functions, and Edge Functions (`supabase/functions/`) for cloud deployment.
- **AI Engine**: Context-aware `Foodly Assistant` connected to user budget, inventory, expiration dates, meal plans, shopping lists, and supermarket prices. Supports Gemini/OpenAI via backend `.env` and includes a clearly labeled **Demo Mode (Contextual Engine)** when no external API key is configured.
- **Market Intelligence**: Modular supermarket connectors (`Marjane`, `Carrefour`, `BIM`, `Aswak Assalam`, `Atacadao`) with normalized unit pricing, historical price observations, promotion monitoring, and `Verified` / `Estimated` / `Unavailable` price status tracking.

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    PROFILES ||--o{ USER_ROLES : has
    APPLICATION_ROLES ||--o{ USER_ROLES : assigned_to
    PROFILES ||--|| USER_PREFERENCES : configures
    PROFILES ||--o{ USER_DIETARY_RESTRICTIONS : has
    DIETARY_RESTRICTIONS ||--o{ USER_DIETARY_RESTRICTIONS : linked
    PROFILES ||--o{ USER_ALLERGIES : records

    CUISINES ||--o{ RECIPES : categorizes
    RECIPE_CATEGORIES ||--o{ RECIPES : classifies
    RECIPES ||--o{ RECIPE_TRANSLATIONS : translated_in
    RECIPES ||--o{ RECIPE_INGREDIENTS : contains
    INGREDIENTS ||--o{ RECIPE_INGREDIENTS : used_in
    INGREDIENTS ||--o{ INGREDIENT_TRANSLATIONS : translated_in
    RECIPES ||--o{ RECIPE_STEPS : has
    PROFILES ||--o{ RECIPE_FAVORITES : saves
    RECIPES ||--o{ RECIPE_FAVORITES : favorited_by

    PROFILES ||--o{ MEAL_PLANS : owns
    MEAL_PLANS ||--o{ PLANNED_MEALS : includes
    RECIPES ||--o{ PLANNED_MEALS : scheduled_as

    PRODUCT_CATEGORIES ||--o{ INVENTORY_ITEMS : groups
    PROFILES ||--o{ INVENTORY_ITEMS : owns
    INVENTORY_ITEMS ||--o{ INVENTORY_TRANSACTIONS : tracks

    PROFILES ||--o{ SHOPPING_LISTS : owns
    SHOPPING_LISTS ||--o{ SHOPPING_LIST_ITEMS : contains
    PRODUCT_CATEGORIES ||--o{ SHOPPING_LIST_ITEMS : categorizes

    PROFILES ||--o{ BUDGETS : sets
    PROFILES ||--o{ EXPENSES : records
    EXPENSE_CATEGORIES ||--o{ EXPENSES : classifies
    BUDGETS ||--o{ BUDGET_ALERTS : triggers

    SUPERMARKETS ||--o{ STORES : operates
    SUPERMARKETS ||--o{ PRODUCT_PRICES : lists
    SUPERMARKETS ||--o{ PROMOTIONS : runs
    PRODUCTS ||--o{ PRODUCT_TRANSLATIONS : translated_in
    PRODUCTS ||--o{ PRODUCT_PRICES : priced_at
    PRODUCTS ||--o{ PRICE_HISTORY : archives
    PRODUCTS ||--o{ PRICE_OBSERVATIONS : observed_in
    PRODUCTS ||--o{ PROMOTIONS : discounted_in
    DATA_SOURCES ||--o{ PRICE_OBSERVATIONS : provides

    PROFILES ||--o{ AI_CONVERSATIONS : starts
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
    PROFILES ||--o{ AI_USAGE_LOGS : logs

    PROFILES ||--o{ NOTIFICATIONS : receives
    PROFILES ||--|| NOTIFICATION_PREFERENCES : configures

    SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : defines
    PROFILES ||--o{ SUBSCRIPTIONS : subscribes
    SUBSCRIPTIONS ||--o{ PAYMENT_TRANSACTIONS : billed_via

    PROFILES ||--o{ AUDIT_LOGS : performs
```
