import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getSupabase, serializeSermon, type SermonSummary } from "@/lib/supabase";
import { validateYouTubeUrl, extractVideoId } from "@/lib/validators";
import { logger } from "@/lib/logger";

const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
];

const CACHE_TTL_DAYS = 14;

// ─── GET: public read of cached sermon ────────────────────────
export async function GET(req: NextRequest) {
  const videoId = req.nextUrl.searchParams.get("v");
  if (!videoId) {
    return NextResponse.json({ error: "Missing ?v= parameter" }, { status: 400 });
  }

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("sermon_summaries")
    .select("*")
    .eq("video_id", videoId)
    .single<SermonSummary>();

  if (error || !data) {
    return NextResponse.json({ error: "Sermon not found" }, { status: 404 });
  }

  if (new Date(data.expires_at) < new Date()) {
    return NextResponse.json({ error: "This summary has expired." }, { status: 410 });
  }

  return NextResponse.json(serializeSermon(data, true));
}

// ─── POST: process a new sermon (requires auth) ──────────────
export async function POST(req: NextRequest) {
  const start = Date.now();
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Please sign in to process sermons." }, { status: 401 });
  }

  let body: { youtubeUrl?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { youtubeUrl } = body;
  if (!youtubeUrl || typeof youtubeUrl !== "string") {
    return NextResponse.json({ error: "Please enter a valid YouTube URL." }, { status: 400 });
  }

  // Validate domain
  const url = validateYouTubeUrl(youtubeUrl);
  if (!url) {
    return NextResponse.json({ error: "Please enter a valid YouTube URL." }, { status: 400 });
  }

  // Extract videoId
  const videoId = extractVideoId(youtubeUrl);
  if (!videoId) {
    return NextResponse.json({ error: "Could not extract video ID from URL." }, { status: 400 });
  }

  // Cache check
  const supabase = getSupabase();
  const { data: cached } = await supabase
    .from("sermon_summaries")
    .select("*")
    .eq("video_id", videoId)
    .single<SermonSummary>();

  if (cached && new Date(cached.expires_at) > new Date()) {
    logger.info({ videoId, fromCache: true, durationMs: Date.now() - start }, "cache hit");
    return NextResponse.json(serializeSermon(cached, true));
  }

  // Delete stale record if exists
  if (cached) {
    await supabase.from("sermon_summaries").delete().eq("video_id", videoId);
  }

  // Parallel fetch: oEmbed title + transcript
  const [titleResult, transcriptResult] = await Promise.allSettled([
    fetchYouTubeTitle(videoId),
    fetchTranscript(videoId),
  ]);

  if (transcriptResult.status === "rejected" || !transcriptResult.value) {
    const msg = transcriptResult.status === "rejected"
      ? transcriptResult.reason?.message
      : "empty";
    logger.error({ videoId, error: msg }, "transcript fetch failed");
    return NextResponse.json(
      { error: "Couldn't extract the transcript. Please try again later.", detail: msg },
      { status: 502 },
    );
  }

  const youtubeTitle =
    titleResult.status === "fulfilled" && titleResult.value
      ? titleResult.value
      : "Unknown Title";
  const transcript = transcriptResult.value;

  if (!transcript || transcript.length < 100) {
    return NextResponse.json(
      { error: "No captions available for this video. Try a different sermon." },
      { status: 422 },
    );
  }

  // Upload transcript to Gemini Files API + generate content
  let analysisResult: GeminiAnalysis | null = null;
  let modelUsed = "";

  for (const model of GEMINI_MODELS) {
    try {
      analysisResult = await callGemini(transcript, youtubeTitle, model);
      modelUsed = model;
      break;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      logger.warn({ model, error: message }, "gemini model failed, trying next");
    }
  }

  if (!analysisResult) {
    logger.error({ videoId }, "all gemini models failed");
    return NextResponse.json(
      { error: "Processing is temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }

  // Persist to Supabase
  const expiresAt = new Date(Date.now() + CACHE_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const row = {
    video_id: videoId,
    youtube_title: youtubeTitle,
    title: analysisResult.title,
    summary: analysisResult.summary,
    key_quotes: analysisResult.keyQuotes,
    bible_verses: analysisResult.bibleVerses,
    prayer_points: analysisResult.prayerPoints,
    prophetic_declarations: analysisResult.propheticDeclarations,
    transcript_length: transcript.length,
    model: modelUsed,
    expires_at: expiresAt,
  };

  const { data: inserted, error: insertError } = await supabase
    .from("sermon_summaries")
    .insert(row)
    .select()
    .single<SermonSummary>();

  if (insertError || !inserted) {
    logger.error({ videoId, error: insertError?.message }, "db insert failed");
    return NextResponse.json(
      { error: "We couldn't process this sermon. Please try again." },
      { status: 500 },
    );
  }

  logger.info(
    { videoId, model: modelUsed, transcriptLength: transcript.length, durationMs: Date.now() - start },
    "sermon processed",
  );

  return NextResponse.json(serializeSermon(inserted, false));
}

// ─── Helpers ──────────────────────────────────────────────────

async function fetchYouTubeTitle(videoId: string): Promise<string> {
  const res = await fetch(
    `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (!res.ok) throw new Error(`oEmbed ${res.status}`);
  const data = await res.json();
  return data.title || "Unknown Title";
}

async function fetchTranscript(videoId: string): Promise<string> {
  const apiKey = process.env.SUPADATA_API_KEY;
  if (!apiKey) throw new Error("SUPADATA_API_KEY not configured");

  const url = `https://api.supadata.ai/v1/youtube/transcript?videoId=${videoId}`;
  const res = await fetch(url, {
    headers: { "x-api-key": apiKey },
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Supadata ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  // Supadata returns { content: string } or array of { text, offset, duration }
  if (typeof data.content === "string") return data.content;
  if (Array.isArray(data.content)) {
    return data.content.map((c: { text: string }) => c.text).join(" ");
  }
  // Direct array response (no content wrapper)
  if (Array.isArray(data)) {
    return data.map((c: { text: string }) => c.text).join(" ");
  }
  return "";
}

interface GeminiAnalysis {
  title: string;
  summary: string;
  keyQuotes: string[];
  bibleVerses: { reference: string; text: string }[];
  prayerPoints: { point: string; reference: string }[];
  propheticDeclarations: { declaration: string; reference: string }[];
}

async function callGemini(
  transcript: string,
  youtubeTitle: string,
  model: string,
): Promise<GeminiAnalysis> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  // Step 1: Upload transcript as file
  const fileUri = await uploadToGeminiFiles(transcript, apiKey);

  // Step 2: Generate content
  const prompt = `You are a sermon analysis assistant. The attached file is a sermon transcript titled "${youtubeTitle}".
Return ONLY valid JSON (no markdown) with this exact structure:
{
  "title": "sermon title",
  "summary": "3-5 paragraph summary",
  "keyQuotes": ["5-8 direct quotes from the transcript"],
  "bibleVerses": [{"reference": "Book Ch:V", "text": "verse text or how it was used"}],
  "prayerPoints": [{"point": "prayer point text", "reference": "Bible ref or empty string"}],
  "propheticDeclarations": [{"declaration": "I declare...", "reference": "Bible ref or empty string"}]
}
- prayerPoints: 7-10 specific Spirit-led prayer points from the sermon
- propheticDeclarations: 7-10 bold faith declarations rooted in the sermon`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { fileData: { mimeType: "text/plain", fileUri } },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(120000),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini ${model} ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

  if (!text) throw new Error(`Gemini ${model}: empty response`);

  // Strip markdown code fences if present
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");

  try {
    return JSON.parse(cleaned) as GeminiAnalysis;
  } catch {
    // Gemini sometimes emits literal control characters inside JSON strings.
    // Walk through the text, and escape any control chars that appear inside
    // quoted string values so JSON.parse can succeed.
    const repaired = repairJsonControlChars(cleaned);
    return JSON.parse(repaired) as GeminiAnalysis;
  }
}

/**
 * Escape literal control characters (newlines, tabs, etc.) that appear
 * inside JSON string values. Uses a simple state machine tracking whether
 * we are currently inside a quoted string.
 */
function repairJsonControlChars(json: string): string {
  let out = "";
  let inStr = false;
  let esc = false;

  for (let i = 0; i < json.length; i++) {
    const ch = json[i];

    if (esc) {
      out += ch;
      esc = false;
      continue;
    }

    if (ch === "\\" && inStr) {
      out += ch;
      esc = true;
      continue;
    }

    if (ch === '"') {
      inStr = !inStr;
      out += ch;
      continue;
    }

    if (inStr) {
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        // Replace control characters with their JSON escape sequences
        if (ch === "\n") { out += "\\n"; continue; }
        if (ch === "\r") { out += "\\r"; continue; }
        if (ch === "\t") { out += "\\t"; continue; }
        out += "\\u" + code.toString(16).padStart(4, "0");
        continue;
      }
    }

    out += ch;
  }

  return out;
}

async function uploadToGeminiFiles(
  transcript: string,
  apiKey: string,
): Promise<string> {
  // Start resumable upload
  const initRes = await fetch(
    `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "X-Goog-Upload-Protocol": "resumable",
        "X-Goog-Upload-Command": "start",
        "X-Goog-Upload-Header-Content-Length": String(
          new TextEncoder().encode(transcript).byteLength,
        ),
        "X-Goog-Upload-Header-Content-Type": "text/plain",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        file: { displayName: "sermon-transcript.txt" },
      }),
      signal: AbortSignal.timeout(30000),
    },
  );

  const uploadUrl = initRes.headers.get("x-goog-upload-url");
  if (!uploadUrl) throw new Error("Failed to get Gemini upload URL");

  // Upload the bytes
  const uploadRes = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      "X-Goog-Upload-Command": "upload, finalize",
      "X-Goog-Upload-Offset": "0",
      "Content-Type": "text/plain",
    },
    body: transcript,
    signal: AbortSignal.timeout(60000),
  });

  if (!uploadRes.ok) throw new Error(`Gemini file upload: ${uploadRes.status}`);
  const uploadData = await uploadRes.json();
  const fileUri: string = uploadData?.file?.uri;
  if (!fileUri) throw new Error("Missing file URI from Gemini upload");

  // Poll until file is ACTIVE
  const fileName: string = uploadData.file.name;
  let attempts = 0;
  while (attempts < 10) {
    const checkRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${apiKey}`,
      { signal: AbortSignal.timeout(10000) },
    );
    const checkData = await checkRes.json();
    if (checkData?.state === "ACTIVE") return checkData.uri;
    await new Promise((r) => setTimeout(r, 2000));
    attempts++;
  }

  // Return the URI anyway and let generateContent handle any issues
  return fileUri;
}
