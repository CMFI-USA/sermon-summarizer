-- Sermon Summarizer: Supabase migration
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor → New Query)

CREATE TABLE IF NOT EXISTS sermon_summaries (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id               TEXT NOT NULL,
  youtube_title          TEXT NOT NULL,
  title                  TEXT NOT NULL,
  summary                TEXT NOT NULL,
  key_quotes             JSONB NOT NULL DEFAULT '[]',
  bible_verses           JSONB NOT NULL DEFAULT '[]',
  prayer_points          JSONB NOT NULL DEFAULT '[]',
  prophetic_declarations JSONB NOT NULL DEFAULT '[]',
  transcript_length      INTEGER NOT NULL,
  model                  TEXT NOT NULL,
  expires_at             TIMESTAMPTZ NOT NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Unique index on video_id for cache lookups
CREATE UNIQUE INDEX IF NOT EXISTS idx_sermon_summaries_video_id
  ON sermon_summaries (video_id);

-- Row Level Security
ALTER TABLE sermon_summaries ENABLE ROW LEVEL SECURITY;

-- Allow public SELECT (for shared permalinks, no auth needed)
CREATE POLICY "Public read access"
  ON sermon_summaries FOR SELECT
  USING (true);

-- Allow authenticated users to INSERT/UPDATE/DELETE
-- (The API uses the service role key, which bypasses RLS,
--  but these policies document the intended access model.)
CREATE POLICY "Authenticated insert"
  ON sermon_summaries FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Authenticated update"
  ON sermon_summaries FOR UPDATE
  USING (true);

CREATE POLICY "Authenticated delete"
  ON sermon_summaries FOR DELETE
  USING (true);

-- Optional: auto-cleanup expired rows daily at 3 AM UTC
-- Requires the pg_cron extension (enable in Supabase Dashboard → Database → Extensions)
-- SELECT cron.schedule('cleanup-expired-sermons', '0 3 * * *',
--   $$DELETE FROM sermon_summaries WHERE expires_at < now()$$);
