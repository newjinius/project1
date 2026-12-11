-- CHAGOK — 사진 첨부 (attachments + Storage)
-- Supabase SQL Editor에서 1회 실행

-- ============================================================
-- ATTACHMENTS (기록 첨부 사진)
-- ============================================================
CREATE TABLE IF NOT EXISTS attachments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id      UUID REFERENCES entries(id) ON DELETE CASCADE NOT NULL,
  user_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  storage_path  TEXT NOT NULL,            -- entry-photos 버킷 내 경로
  width         INTEGER,
  height        INTEGER,
  byte_size     INTEGER,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_attachments_entry ON attachments(entry_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_attachments_user ON attachments(user_id);

ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "attachments_select_own" ON attachments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "attachments_insert_own" ON attachments FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM entries WHERE id = entry_id AND user_id = auth.uid())
);
CREATE POLICY "attachments_delete_own" ON attachments FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- STORAGE BUCKET (private)
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('entry-photos', 'entry-photos', false)
ON CONFLICT (id) DO NOTHING;

-- 경로 규칙: {user_id}/{entry_id}/{uuid}.webp
-- 첫 폴더 세그먼트(= user_id)가 본인일 때만 CRUD 허용

CREATE POLICY "entry_photos_select_own" ON storage.objects FOR SELECT
  USING (bucket_id = 'entry-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "entry_photos_insert_own" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'entry-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "entry_photos_delete_own" ON storage.objects FOR DELETE
  USING (bucket_id = 'entry-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
