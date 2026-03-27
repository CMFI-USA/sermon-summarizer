"use client";
import { useState, FormEvent } from "react";
import { useSession, signIn } from "next-auth/react";

interface Props {
  onSubmit: (url: string) => void;
  isProcessing: boolean;
  defaultUrl?: string;
}

const YT_URL_RE =
  /^https?:\/\/(www\.|m\.)?youtube\.com\/(watch\?v=|embed\/|shorts\/)|^https?:\/\/youtu\.be\//;

export default function SermonForm({ onSubmit, isProcessing, defaultUrl }: Props) {
  const { data: session } = useSession();
  const [url, setUrl] = useState(defaultUrl || "");
  const [error, setError] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!session) {
      signIn("google");
      return;
    }
    const trimmed = url.trim();
    if (!trimmed || !YT_URL_RE.test(trimmed)) {
      setError("Please enter a valid YouTube URL.");
      return;
    }
    setError("");
    onSubmit(trimmed);
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full max-w-2xl">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError("");
          }}
          placeholder="Paste a YouTube sermon URL…"
          className="flex-1 rounded-lg border border-gray-300 px-4 py-3 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          disabled={isProcessing}
        />
        <button
          type="submit"
          disabled={isProcessing}
          className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
        >
          {isProcessing ? "Processing…" : session ? "Summarize" : "Sign in to Summarize"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  );
}
