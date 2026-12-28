import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HabitForge — 2027 Habit Tracker",
  description:
    "Forge better days. HabitForge is a beautiful, AI-powered habit tracker with streaks, XP, badges, starter packs and an AI habit builder. Your data stays in your browser.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "HabitForge — 2027 Habit Tracker",
    description:
      "AI-powered habit building: streaks, XP, badges, starter packs and an AI coach. Free, private, no account needed.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0b14" },
    { media: "(prefers-color-scheme: light)", color: "#f6f6fb" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
