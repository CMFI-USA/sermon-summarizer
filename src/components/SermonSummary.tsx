"use client";

import Section from "./Section";
import EditableText from "./EditableText";
import QuoteCard from "./QuoteCard";
import ShareModal from "./ShareModal";

export interface SermonData {
  id: string;
  videoId: string;
  youtubeTitle: string;
  title: string;
  summary: string;
  keyQuotes: string[];
  bibleVerses: { reference: string; text: string }[];
  prayerPoints: { point: string; reference: string }[];
  propheticDeclarations: { declaration: string; reference: string }[];
  transcriptLength: number;
  model: string;
  expiresAt: string;
  fromCache: boolean;
}

interface Props {
  sermon: SermonData;
  onUpdate: (updated: Partial<SermonData>) => void;
}

export default function SermonSummary({ sermon, onUpdate }: Props) {
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}?v=${sermon.videoId}`
      : "";

  function exportTxt() {
    const lines = [
      sermon.title,
      "",
      `YouTube: ${sermon.youtubeTitle}`,
      "",
      "=== SUMMARY ===",
      sermon.summary,
      "",
      "=== KEY QUOTES ===",
      ...sermon.keyQuotes.map((q, i) => `${i + 1}. "${q}"`),
      "",
      "=== BIBLE VERSES ===",
      ...sermon.bibleVerses.map((v) => `${v.reference}: ${v.text}`),
      "",
      "=== PRAYER POINTS ===",
      ...sermon.prayerPoints.map((p, i) => `${i + 1}. ${p.point}${p.reference ? ` (${p.reference})` : ""}`),
      "",
      "=== PROPHETIC DECLARATIONS ===",
      ...sermon.propheticDeclarations.map((d, i) => `${i + 1}. ${d.declaration}${d.reference ? ` (${d.reference})` : ""}`),
    ];
    download(lines.join("\n"), `${sermon.title}.txt`, "text/plain");
  }

  function exportDoc() {
    const html = `<html><head><meta charset="utf-8"></head><body>
      <h1>${esc(sermon.title)}</h1>
      <p><em>${esc(sermon.youtubeTitle)}</em></p>
      <h2>Summary</h2>
      ${sermon.summary.split("\n").map((p) => `<p>${esc(p)}</p>`).join("")}
      <h2>Key Quotes</h2>
      <ul>${sermon.keyQuotes.map((q) => `<li>&ldquo;${esc(q)}&rdquo;</li>`).join("")}</ul>
      <h2>Bible Verses</h2>
      <table border="1" cellpadding="6"><tr><th>Reference</th><th>Text</th></tr>
      ${sermon.bibleVerses.map((v) => `<tr><td>${esc(v.reference)}</td><td>${esc(v.text)}</td></tr>`).join("")}
      </table>
      <h2>Prayer Points</h2>
      <ol>${sermon.prayerPoints.map((p) => `<li>${esc(p.point)}${p.reference ? ` <em>(${esc(p.reference)})</em>` : ""}</li>`).join("")}</ol>
      <h2>Prophetic Declarations</h2>
      <ol>${sermon.propheticDeclarations.map((d) => `<li>${esc(d.declaration)}${d.reference ? ` <em>(${esc(d.reference)})</em>` : ""}</li>`).join("")}</ol>
    </body></html>`;
    download(html, `${sermon.title}.doc`, "application/msword");
  }

  function exportPdf() {
    const html = `<html><head><meta charset="utf-8"><title>${esc(sermon.title)}</title>
      <style>body{font-family:Georgia,serif;max-width:800px;margin:0 auto;padding:40px}
      h1{color:#1a1a2e}h2{color:#c9a84c;border-bottom:1px solid #eee;padding-bottom:8px}
      table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:8px;text-align:left}
      th{background:#f8f8f8}.quote{font-style:italic;color:#555}</style></head><body>
      <h1>${esc(sermon.title)}</h1>
      <p><em>${esc(sermon.youtubeTitle)}</em></p>
      <h2>Summary</h2>
      ${sermon.summary.split("\n").map((p) => `<p>${esc(p)}</p>`).join("")}
      <h2>Key Quotes</h2>
      <ul>${sermon.keyQuotes.map((q) => `<li class="quote">&ldquo;${esc(q)}&rdquo;</li>`).join("")}</ul>
      <h2>Bible Verses</h2>
      <table><tr><th>Reference</th><th>Text</th></tr>
      ${sermon.bibleVerses.map((v) => `<tr><td>${esc(v.reference)}</td><td>${esc(v.text)}</td></tr>`).join("")}
      </table>
      <h2>Prayer Points</h2>
      <ol>${sermon.prayerPoints.map((p) => `<li>${esc(p.point)}${p.reference ? ` <em>(${esc(p.reference)})</em>` : ""}</li>`).join("")}</ol>
      <h2>Prophetic Declarations</h2>
      <ol>${sermon.propheticDeclarations.map((d) => `<li>${esc(d.declaration)}${d.reference ? ` <em>(${esc(d.reference)})</em>` : ""}</li>`).join("")}</ol>
    </body></html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
      w.print();
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            <EditableText
              value={sermon.title}
              sermonId={sermon.id}
              field="title"
              onSaved={(v) => onUpdate({ title: v })}
            />
          </h1>
          <p className="mt-1 text-sm text-gray-500">{sermon.youtubeTitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ShareModal videoId={sermon.videoId} />
          <button onClick={exportTxt} className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-100">.txt</button>
          <button onClick={exportDoc} className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-100">.doc</button>
          <button onClick={exportPdf} className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-100">PDF</button>
        </div>
      </div>

      {sermon.fromCache && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
          Loaded from cache · Processed with {sermon.model}
        </p>
      )}

      {/* Summary */}
      <Section title="Summary">
        <EditableText
          value={sermon.summary}
          sermonId={sermon.id}
          field="summary"
          multiline
          onSaved={(v) => onUpdate({ summary: v })}
        />
      </Section>

      {/* Key Quotes */}
      <Section title="Key Quotes">
        <div className="grid gap-3 sm:grid-cols-2">
          {sermon.keyQuotes.map((q, i) => (
            <QuoteCard
              key={i}
              quote={q}
              sermonTitle={sermon.title}
              shareUrl={shareUrl}
            />
          ))}
        </div>
      </Section>

      {/* Bible Verses */}
      <Section title="Bible Verses">
        <div className="space-y-2">
          {sermon.bibleVerses.map((v, i) => (
            <div key={i} className="rounded-lg bg-gray-50 p-3">
              <span className="font-semibold text-amber-700">{v.reference}</span>
              <p className="mt-1 text-sm text-gray-700">{v.text}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Prayer Points */}
      <Section title="Prayer Points">
        <ol className="list-inside list-decimal space-y-2">
          {sermon.prayerPoints.map((p, i) => (
            <li key={i} className="text-sm text-gray-700">
              {p.point}
              {p.reference && (
                <span className="ml-1 text-xs text-amber-600">({p.reference})</span>
              )}
            </li>
          ))}
        </ol>
      </Section>

      {/* Prophetic Declarations */}
      <Section title="Prophetic Declarations">
        <ol className="list-inside list-decimal space-y-2">
          {sermon.propheticDeclarations.map((d, i) => (
            <li key={i} className="text-sm text-gray-700">
              {d.declaration}
              {d.reference && (
                <span className="ml-1 text-xs text-amber-600">({d.reference})</span>
              )}
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}

function download(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
