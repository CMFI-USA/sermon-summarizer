"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import AuthButton from "@/components/AuthButton";
import SermonForm from "@/components/SermonForm";
import SermonSummary, { type SermonData } from "@/components/SermonSummary";
import ProgressStepper from "@/components/ProgressStepper";

export default function HomeClient() {
  const searchParams = useSearchParams();
  const defaultVideoId = searchParams.get("v") || "";
  const authError = searchParams.get("error") || "";
  const defaultUrl = defaultVideoId
    ? `https://www.youtube.com/watch?v=${defaultVideoId}`
    : "";

  const [sermon, setSermon] = useState<SermonData | null>(null);
  const [processing, setProcessing] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);

  const loadCached = useCallback(async (videoId: string) => {
    try {
      const res = await fetch(`/api/process-sermon?v=${videoId}`);
      if (res.status === 410) {
        setExpired(true);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setSermon(data);
    } catch {
      // silent fail on load
    }
  }, []);

  useEffect(() => {
    if (defaultVideoId) {
      loadCached(defaultVideoId);
    }
  }, [defaultVideoId, loadCached]);

  async function handleSubmit(url: string) {
    setProcessing(true);
    setError("");
    setSermon(null);
    setExpired(false);
    setStep(0);

    try {
      // Step 0: "Extracting transcript…"
      setStep(0);

      const res = await fetch("/api/process-sermon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ youtubeUrl: url }),
      });

      // Move to step 1 after request is sent (analysis happening server-side)
      setStep(1);

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: "Something went wrong." }));
        setError(data.error || "Something went wrong.");
        return;
      }

      // Step 2: Done
      setStep(2);
      const data: SermonData = await res.json();
      setSermon(data);

      // Update URL without full reload
      window.history.replaceState(null, "", `?v=${data.videoId}`);
    } catch {
      setError("Connection timed out. Please check your internet and try again.");
    } finally {
      setProcessing(false);
    }
  }

  function handleUpdate(updated: Partial<SermonData>) {
    setSermon((prev) => (prev ? { ...prev, ...updated } : prev));
  }

  return (
    <>
      {/* Header */}
      <header className="border-b border-gray-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">✝️</span>
            <span className="text-lg font-bold text-gray-900">Sermon Summarizer</span>
          </div>
          <AuthButton />
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {/* Hero */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">
            Sermon Summarizer
          </h1>
          <p className="mt-2 text-gray-500">
            Paste a YouTube sermon link and get an AI-powered theological summary
          </p>
        </div>

        {/* Form */}
        <SermonForm
          onSubmit={handleSubmit}
          isProcessing={processing}
          defaultUrl={defaultUrl}
        />

        {/* Auth error from OAuth redirect */}
        {authError && !error && (
          <div className="mx-auto mt-6 max-w-2xl rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {authError === "OAuthSignin" || authError === "OAuthCallback"
              ? "Google sign-in failed. Please check that OAuth credentials are configured."
              : `Authentication error: ${authError}`}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mx-auto mt-6 max-w-2xl rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
            <button
              onClick={() => setError("")}
              className="ml-2 font-medium underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Expired shared link */}
        {expired && !processing && !sermon && (
          <div className="mx-auto mt-6 max-w-2xl rounded-lg bg-amber-50 px-4 py-3 text-center text-sm text-amber-700">
            This summary has expired.
            <button
              onClick={() => {
                setExpired(false);
                handleSubmit(defaultUrl);
              }}
              className="ml-2 rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
            >
              Reprocess
            </button>
          </div>
        )}

        {/* Progress stepper */}
        {processing && <ProgressStepper currentStep={step} />}

        {/* Results */}
        {sermon && !processing && (
          <div className="mt-8">
            <SermonSummary sermon={sermon} onUpdate={handleUpdate} />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 py-4 text-center text-xs text-gray-400">
        Sermon Summarizer &middot; AI-powered sermon analysis
      </footer>
    </>
  );
}
