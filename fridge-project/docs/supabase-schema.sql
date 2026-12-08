-- Supabase schema for 냉장고 경영일지
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/rbjfwpnxdquzrrqvawxe/sql

-- ── Storages ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fridge_storages (
  id            TEXT PRIMARY KEY,
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL,
  color         TEXT NOT NULL,
  position      INTEGER NOT NULL DEFAULT 0,
  layout_preset TEXT NOT NULL DEFAULT 'fridge_2door',
  created_at    BIGINT NOT NULL
);
ALTER TABLE fridge_storages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own storages" ON fridge_storages FOR ALL USING (auth.uid() = user_id);

-- ── Compartments ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fridge_compartments (
  id         TEXT PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_id TEXT NOT NULL REFERENCES fridge_storages(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  mode       TEXT NOT NULL,
  position   INTEGER NOT NULL DEFAULT 0
);
ALTER TABLE fridge_compartments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own compartments" ON fridge_compartments FOR ALL USING (auth.uid() = user_id);

-- ── Categories ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fridge_categories (
  id              TEXT PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_id     TEXT NOT NULL,
  name            TEXT NOT NULL,
  icon            TEXT NOT NULL,
  management_mode TEXT NOT NULL,
  position        INTEGER NOT NULL DEFAULT 0,
  is_default      BOOLEAN NOT NULL DEFAULT false
);
ALTER TABLE fridge_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own categories" ON fridge_categories FOR ALL USING (auth.uid() = user_id);

-- ── Stock Lots ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fridge_stock_lots (
  id              TEXT PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ingredient_id   TEXT,
  display_name    TEXT NOT NULL,
  compartment_id  TEXT NOT NULL,
  category_id     TEXT NOT NULL,
  icon            TEXT NOT NULL,
  quantity_mode   TEXT NOT NULL,
  amount          NUMERIC,
  unit            TEXT,
  rough_quantity  TEXT,
  created_at      BIGINT NOT NULL,
  stored_at       BIGINT,
  date_kind       TEXT,
  date_value      TEXT,
  opened_at       BIGINT,
  state           TEXT NOT NULL,
  note            TEXT NOT NULL DEFAULT '',
  priority_level  INTEGER,
  priority_source TEXT,
  safety_check    TEXT NOT NULL DEFAULT 'none',
  sort_order      INTEGER NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'active'
);
ALTER TABLE fridge_stock_lots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own stock lots" ON fridge_stock_lots FOR ALL USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_stock_lots_user_status ON fridge_stock_lots(user_id, status);
CREATE INDEX IF NOT EXISTS idx_stock_lots_compartment ON fridge_stock_lots(compartment_id);

-- ── Stock Events ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fridge_stock_events (
  id             TEXT PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lot_id         TEXT NOT NULL,
  event_type     TEXT NOT NULL,
  timestamp      BIGINT NOT NULL,
  before_data    JSONB,
  after_data     JSONB,
  recipe_id      TEXT,
  transaction_id TEXT NOT NULL,
  actor          TEXT NOT NULL
);
ALTER TABLE fridge_stock_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own stock events" ON fridge_stock_events FOR ALL USING (auth.uid() = user_id);

-- ── Basket Entries ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fridge_basket_entries (
  lot_id     TEXT NOT NULL,
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  added_at   BIGINT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (lot_id, user_id)
);
ALTER TABLE fridge_basket_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own basket" ON fridge_basket_entries FOR ALL USING (auth.uid() = user_id);

-- ── Settings ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fridge_settings (
  user_id                  UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  staple_ingredients       TEXT[] NOT NULL DEFAULT '{}',
  equipment                TEXT[] NOT NULL DEFAULT '{}',
  excluded_ingredients     TEXT[] NOT NULL DEFAULT '{}',
  allergens                TEXT[] NOT NULL DEFAULT '{}',
  timezone                 TEXT NOT NULL DEFAULT 'Asia/Seoul',
  week_starts_on           INTEGER NOT NULL DEFAULT 1,
  auto_priority_enabled    BOOLEAN NOT NULL DEFAULT true,
  recommendation_weights   JSONB NOT NULL DEFAULT '{"basket":0.45,"stockMatch":0.30,"priority":0.15,"minShopping":0.10}'
);
ALTER TABLE fridge_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own settings" ON fridge_settings FOR ALL USING (auth.uid() = user_id);

-- ── Weekly Goals ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fridge_weekly_goals (
  week_start   TEXT NOT NULL,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_count INTEGER,
  PRIMARY KEY (week_start, user_id)
);
ALTER TABLE fridge_weekly_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own weekly goals" ON fridge_weekly_goals FOR ALL USING (auth.uid() = user_id);
