const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "m.youtube.com",
]);

const VIDEO_ID_PATTERNS = [
  /[?&]v=([a-zA-Z0-9_-]{11})/,            // watch?v=
  /youtu\.be\/([a-zA-Z0-9_-]{11})/,        // youtu.be/
  /\/embed\/([a-zA-Z0-9_-]{11})/,          // /embed/
  /\/shorts\/([a-zA-Z0-9_-]{11})/,         // /shorts/
];

/**
 * Validate that a URL is from an allowed YouTube domain.
 * Returns null if invalid.
 */
export function validateYouTubeUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!ALLOWED_HOSTS.has(url.hostname)) return null;
  return url;
}

/**
 * Extract the 11-character video ID from a YouTube URL.
 * Returns null if no valid ID is found.
 */
export function extractVideoId(urlString: string): string | null {
  for (const pattern of VIDEO_ID_PATTERNS) {
    const match = urlString.match(pattern);
    if (match) return match[1];
  }
  return null;
}
