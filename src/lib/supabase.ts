import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let _supabase: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!_supabase) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    }
    _supabase = createClient(url, key);
  }
  return _supabase;
}

export interface SermonSummary {
  id: string;
  video_id: string;
  youtube_title: string;
  title: string;
  summary: string;
  key_quotes: string[];
  bible_verses: { reference: string; text: string }[];
  prayer_points: { point: string; reference: string }[];
  prophetic_declarations: { declaration: string; reference: string }[];
  transcript_length: number;
  model: string;
  expires_at: string;
  created_at: string;
}

/** Convert snake_case DB row to camelCase for the client */
export function serializeSermon(row: SermonSummary, fromCache: boolean) {
  return {
    id: row.id,
    videoId: row.video_id,
    youtubeTitle: row.youtube_title,
    title: row.title,
    summary: row.summary,
    keyQuotes: row.key_quotes,
    bibleVerses: row.bible_verses,
    prayerPoints: row.prayer_points,
    propheticDeclarations: row.prophetic_declarations,
    transcriptLength: row.transcript_length,
    model: row.model,
    expiresAt: row.expires_at,
    fromCache,
  };
}
