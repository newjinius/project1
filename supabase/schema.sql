-- CHAGOK DB Schema
-- Run this in Supabase SQL Editor

-- Enable UUID extension (usually already enabled)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENTRIES (기록)
-- ============================================================
CREATE TABLE IF NOT EXISTS entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content         JSONB NOT NULL DEFAULT '{}',   -- Tiptap JSON
  plain_text      TEXT NOT NULL DEFAULT '',       -- 검색용 순수 텍스트
  recorded_at     TIMESTAMPTZ NOT NULL,           -- 사용자가 기록하고자 한 시각
  recorded_timezone TEXT NOT NULL DEFAULT 'Asia/Seoul',
  created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_entries_user_recorded ON entries(user_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_entries_plain_text ON entries USING gin(to_tsvector('simple', plain_text));

-- ============================================================
-- STICKERS (사용자 정의 스티커)
-- ============================================================
CREATE TABLE IF NOT EXISTS stickers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name        TEXT NOT NULL,
  icon_key    TEXT NOT NULL,
  color       TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stickers_user ON stickers(user_id, sort_order);

-- ============================================================
-- ENTRY_STICKERS (기록-스티커 연결)
-- ============================================================
CREATE TABLE IF NOT EXISTS entry_stickers (
  entry_id    UUID REFERENCES entries(id) ON DELETE CASCADE NOT NULL,
  sticker_id  UUID REFERENCES stickers(id) ON DELETE CASCADE NOT NULL,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  PRIMARY KEY (entry_id, sticker_id)
);

CREATE INDEX IF NOT EXISTS idx_entry_stickers_sticker ON entry_stickers(sticker_id);
CREATE INDEX IF NOT EXISTS idx_entry_stickers_user ON entry_stickers(user_id);

-- ============================================================
-- USER_SETTINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS user_settings (
  user_id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  timezone             TEXT NOT NULL DEFAULT 'Asia/Seoul',
  theme                TEXT NOT NULL DEFAULT 'light',
  timeline_sort_order  TEXT NOT NULL DEFAULT 'asc',
  created_at           TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at           TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- updated_at AUTO-UPDATE TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER entries_updated_at
  BEFORE UPDATE ON entries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER stickers_updated_at
  BEFORE UPDATE ON stickers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER user_settings_updated_at
  BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE stickers ENABLE ROW LEVEL SECURITY;
ALTER TABLE entry_stickers ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

-- entries
CREATE POLICY "entries_select_own" ON entries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "entries_insert_own" ON entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "entries_update_own" ON entries FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "entries_delete_own" ON entries FOR DELETE USING (auth.uid() = user_id);

-- stickers
CREATE POLICY "stickers_select_own" ON stickers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "stickers_insert_own" ON stickers FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "stickers_update_own" ON stickers FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "stickers_delete_own" ON stickers FOR DELETE USING (auth.uid() = user_id);

-- entry_stickers: user_id must match BOTH entry owner AND sticker owner
CREATE POLICY "entry_stickers_select_own" ON entry_stickers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "entry_stickers_insert_own" ON entry_stickers FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM entries WHERE id = entry_id AND user_id = auth.uid())
  AND EXISTS (SELECT 1 FROM stickers WHERE id = sticker_id AND user_id = auth.uid())
);
CREATE POLICY "entry_stickers_delete_own" ON entry_stickers FOR DELETE USING (auth.uid() = user_id);

-- user_settings
CREATE POLICY "settings_select_own" ON user_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "settings_insert_own" ON user_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "settings_update_own" ON user_settings FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- AUTO-CREATE user_settings ON SIGNUP
-- ============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
