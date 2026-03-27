import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Providers from "@/components/Providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sermon Summarizer",
  description:
    "AI-powered sermon analysis — get structured summaries, key quotes, prayer points, and prophetic declarations from any YouTube sermon.",
  openGraph: {
    title: "Sermon Summarizer",
    description: "AI-powered sermon analysis from YouTube sermons.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-gray-50 text-gray-900">
        <Providers>{children}</Providers>
        <SpeedInsights />
      </body>
    </html>
  );
}
