"use client";
import { generateQuoteImage } from "@/lib/canvas";

interface Props {
  quote: string;
  sermonTitle: string;
  shareUrl: string;
}

export default function QuoteCard({ quote, sermonTitle, shareUrl }: Props) {
  function handleDownload() {
    const dataUrl = generateQuoteImage(quote, sermonTitle);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `sermon-quote-${Date.now()}.png`;
    a.click();
  }

  function handleFacebookShare() {
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(quote)}`;
    window.open(url, "_blank", "width=600,height=400");
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
      <p className="mb-3 text-sm italic text-gray-700">&ldquo;{quote}&rdquo;</p>
      <div className="flex gap-2">
        <button
          onClick={handleDownload}
          className="rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
        >
          📷 Download Image
        </button>
        <button
          onClick={handleFacebookShare}
          className="rounded bg-blue-700 px-3 py-1 text-xs font-medium text-white hover:bg-blue-800"
        >
          Facebook
        </button>
      </div>
    </div>
  );
}
