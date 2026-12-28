import { NextResponse } from "next/server";
import {
  localCoachInsights,
  localHabitSuggestions,
  type CoachStats,
} from "@/lib/ai-fallback";
import { CATEGORIES, HABIT_COLORS, HABIT_ICONS, type HabitSuggestion } from "@/lib/types";

/**
 * POST /api/ai/habit
 *
 * Body (habit mode):  { mode: "habit", goal: string, minutes?: number, experience?: string }
 * Body (coach mode):  { mode: "coach", stats: CoachStats }
 *
 * Provider priority: Gemini (GEMINI_API_KEY, model from GEMINI_MODEL,
 * default "gemini-3.5-flash-lite", with automatic fallback to other free Flash models on 429/503/timeout) → OpenAI (OPENAI_API_KEY, model from
 * OPENAI_MODEL, default "gpt-4o-mini") → built-in suggestion engine.
 * Keys are read server-side only and never reach the browser. On any
 * provider failure — or when no key is configured — the built-in engine
 * answers instead, so the public demo works for everyone out of the box.
 *
 * Rate limited to ~10 requests/minute per IP (best-effort, in-memory —
 * see below) regardless of provider, since real-AI calls spend the
 * site owner's API quota.
 */

const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
// Free-tier Flash models tried in order when the primary is overloaded
// (503 "high demand" is common on the newest Flash model).
const GEMINI_FALLBACK_MODELS = ["gemini-3.6-flash", "gemini-3.1-flash-lite"];

/* ---------- best-effort rate limiting ----------
 * In-memory sliding window, ~10 requests/minute per IP. On serverless
 * this is per-instance and resets on cold starts, so it blunts casual
 * abuse rather than guaranteeing a hard cap — good enough for v1.
 * For a strict limit, move this to a shared store (e.g. Upstash Redis).
 */
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;
const rateLimitHits = new Map<string, number[]>();

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Returns seconds to wait if the caller is over the limit, else null. */
function rateLimitRetryAfter(request: Request): number | null {
  const now = Date.now();
  const ip = clientIp(request);
  const recent = (rateLimitHits.get(ip) ?? []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= RATE_LIMIT_MAX) {
    rateLimitHits.set(ip, recent);
    return Math.max(1, Math.ceil((recent[0] + RATE_LIMIT_WINDOW_MS - now) / 1000));
  }
  recent.push(now);
  rateLimitHits.set(ip, recent);
  // Occasionally prune expired entries so the map can't grow unbounded.
  if (rateLimitHits.size > 1000) {
    for (const [key, hits] of rateLimitHits) {
      if (hits.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) {
        rateLimitHits.delete(key);
      }
    }
  }
  return null;
}

async function callOpenAI(system: string, user: string): Promise<unknown> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) throw new Error(`OpenAI API error: ${res.status}`);
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty model response");
  return JSON.parse(content);
}

async function callGeminiModel(
  apiKey: string,
  model: string,
  system: string,
  user: string
): Promise<unknown> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature: 0.7, responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(20_000),
    }
  );

  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new Error(`Gemini API error: ${res.status} (model ${model}) ${detail}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const content = (data.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("");
  if (!content.trim()) throw new Error(`Empty model response (model ${model})`);
  return JSON.parse(content);
}

async function callGemini(system: string, user: string): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const configured = process.env.GEMINI_MODEL?.trim();
  const primary =
    configured && /^[a-z0-9.\-]+$/i.test(configured) ? configured : DEFAULT_GEMINI_MODEL;
  const models = [...new Set([primary, ...GEMINI_FALLBACK_MODELS])];

  let lastError: unknown;
  for (const model of models) {
    try {
      return await callGeminiModel(apiKey, model, system, user);
    } catch (err) {
      lastError = err;
      console.error(`[habitforge] Gemini model ${model} failed, trying next:`, err);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("All Gemini models failed");
}

/** True when a real-AI provider is configured (Gemini first, then OpenAI). */
function hasAiProvider(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}

/** Dispatch to the configured provider: Gemini → OpenAI. Throws if none. */
async function callModel(system: string, user: string): Promise<unknown> {
  if (process.env.GEMINI_API_KEY) return callGemini(system, user);
  if (process.env.OPENAI_API_KEY) return callOpenAI(system, user);
  throw new Error("No AI provider configured");
}

function asString(v: unknown, fallback: string, max = 300): string {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;
}

function asClampedNumber(v: unknown, min: number, max: number, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback;
}

/** Whitelist + clamp coach stats so the payload stays small and sane. */
function sanitizeCoachStats(raw: unknown): CoachStats {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = (v: unknown) => {
    const s = asString(v, "", 80);
    return s || undefined;
  };
  return {
    consistency: asClampedNumber(r.consistency, 0, 100),
    totalCompletions: asClampedNumber(r.totalCompletions, 0, 1_000_000),
    daysTracked:
      r.daysTracked === undefined ? undefined : asClampedNumber(r.daysTracked, 0, 30),
    bestHabitName: name(r.bestHabitName),
    bestHabitRate:
      r.bestHabitRate === undefined ? undefined : asClampedNumber(r.bestHabitRate, 0, 100),
    atRiskHabitName: name(r.atRiskHabitName),
    atRiskStreak:
      r.atRiskStreak === undefined ? undefined : asClampedNumber(r.atRiskStreak, 0, 3650),
    todayDone: asClampedNumber(r.todayDone, 0, 1000),
    todayTotal: asClampedNumber(r.todayTotal, 0, 1000),
    level: asClampedNumber(r.level, 1, 1000, 1),
  };
}

function sanitizeSuggestion(raw: unknown): HabitSuggestion | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = asString(r.name, "", 80);
  if (!name) return null;

  const frequency = ["daily", "weekdays", "weekends", "custom"].includes(String(r.frequency))
    ? (r.frequency as HabitSuggestion["frequency"])
    : "daily";
  const days = Array.isArray(r.days)
    ? [...new Set(r.days.filter((d): d is number => typeof d === "number" && d >= 0 && d <= 6))]
    : [1, 2, 3, 4, 5];
  const difficulty = r.difficulty === 3 ? 3 : r.difficulty === 2 ? 2 : 1;
  const ramp = Array.isArray(r.ramp)
    ? r.ramp
        .slice(0, 4)
        .map((step, i) => ({
          week: i + 1,
          focus: asString((step as Record<string, unknown>)?.focus ?? step, `Week ${i + 1}`, 160),
        }))
    : [];

  return {
    name,
    description: asString(r.description, "A small daily rep toward your goal."),
    tinyVersion: asString(r.tinyVersion, "Do the smallest possible version for 2 minutes."),
    category: (CATEGORIES as readonly string[]).includes(String(r.category))
      ? String(r.category)
      : "Other",
    icon: (HABIT_ICONS as readonly string[]).includes(String(r.icon)) ? String(r.icon) : "🎯",
    color: (HABIT_COLORS as readonly string[]).includes(String(r.color))
      ? String(r.color)
      : HABIT_COLORS[0],
    frequency,
    days: days.length ? days : [1, 2, 3, 4, 5],
    target: asString(r.target, "", 60),
    cue: asString(r.cue, "", 80),
    difficulty: difficulty as HabitSuggestion["difficulty"],
    ramp: ramp.length
      ? ramp
      : [1, 2, 3, 4].map((week) => ({ week, focus: `Week ${week}: keep showing up daily.` })),
    obstaclePlan: asString(r.obstaclePlan, "If I miss a day, then I restart the next morning without guilt."),
    motivationTip: asString(r.motivationTip, "Small reps, every day, beat occasional heroics."),
  };
}

const HABIT_SYSTEM_PROMPT = `You are HabitForge's habit-design coach. Given a user's goal, design 1-3 concrete, sustainable habits based on behaviour science (tiny starts, habit stacking, implementation intentions).

Reply with ONLY a JSON object of this exact shape:
{
  "suggestions": [
    {
      "name": "short habit name",
      "description": "1-2 sentences on what to do and why it works",
      "tinyVersion": "the 2-minute starter version for hard days",
      "category": one of ${JSON.stringify(CATEGORIES)},
      "icon": one emoji from ${JSON.stringify(HABIT_ICONS)},
      "color": one hex from ${JSON.stringify(HABIT_COLORS)},
      "frequency": "daily" | "weekdays" | "weekends" | "custom",
      "days": [0-6, 0=Sunday] (used when frequency is "custom"),
      "target": "e.g. 20 minutes, 10 pages, or empty string",
      "cue": "habit-stack cue like 'after breakfast'",
      "difficulty": 1 | 2 | 3,
      "ramp": [{"week":1,"focus":"..."},{"week":2,"focus":"..."},{"week":3,"focus":"..."},{"week":4,"focus":"..."}],
      "obstaclePlan": "If <obstacle>, then I <response>.",
      "motivationTip": "one encouraging, specific sentence"
    }
  ]
}
Keep habits realistic for the time available. Never suggest anything unsafe or medical.`;

const COACH_SYSTEM_PROMPT = `You are HabitForge's encouraging habit coach. Given a user's habit statistics as JSON, reply with ONLY:
{"headline": "one short encouraging headline", "insights": ["2-4 specific, actionable insights referencing their numbers"]}
Be warm, concrete, and brief. Never shame missed days. Be honest about sample size: "consistency" is measured over the last 30 days, but "daysTracked" says how many of those days have history — if daysTracked is under 7 (or totalCompletions is small), describe it as a strong/early start based on the days so far, never as a 30-day record or "elite" achievement.`;

export async function POST(request: Request) {
  const retryAfter = rateLimitRetryAfter(request);
  if (retryAfter !== null) {
    return NextResponse.json(
      { error: "Too many requests — please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 16_384) {
    return NextResponse.json({ error: "Request too large." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const mode = body.mode === "coach" ? "coach" : "habit";

  if (mode === "coach") {
    const stats = sanitizeCoachStats(body.stats);
    if (hasAiProvider()) {
      try {
        const raw = (await callModel(
          COACH_SYSTEM_PROMPT,
          `My habit stats: ${JSON.stringify(stats)}`
        )) as Record<string, unknown>;
        const insights = Array.isArray(raw.insights)
          ? raw.insights.filter((i): i is string => typeof i === "string").slice(0, 4)
          : [];
        if (insights.length) {
          return NextResponse.json({
            source: "ai",
            headline: asString(raw.headline, "Keep forging."),
            insights,
          });
        }
      } catch (err) {
        // Fall through to the local coach; log for Vercel function logs.
        console.error("[habitforge] AI coach provider failed:", err);
      }
    }
    return NextResponse.json(localCoachInsights(stats));
  }

  const goal = asString(body.goal, "", 500);
  if (!goal) {
    return NextResponse.json({ error: "Please describe your goal." }, { status: 400 });
  }
  const minutes =
    typeof body.minutes === "number" && Number.isFinite(body.minutes)
      ? Math.min(1440, Math.max(1, Math.round(body.minutes)))
      : undefined;
  const experience = asString(body.experience, "", 40) || undefined;

  if (hasAiProvider()) {
    try {
      const userPrompt = [
        `Goal: ${goal}`,
        minutes ? `Time available: about ${minutes} minutes a day.` : "",
        experience ? `Experience level: ${experience}.` : "",
      ]
        .filter(Boolean)
        .join("\n");
      const raw = (await callModel(HABIT_SYSTEM_PROMPT, userPrompt)) as Record<string, unknown>;
      const suggestions = (Array.isArray(raw.suggestions) ? raw.suggestions : [])
        .map(sanitizeSuggestion)
        .filter((s): s is HabitSuggestion => s !== null)
        .slice(0, 3);
      if (suggestions.length) {
        return NextResponse.json({ source: "ai", suggestions });
      }
    } catch (err) {
      // Fall through to the local engine; log for Vercel function logs.
      console.error("[habitforge] AI habit provider failed:", err);
    }
  }

  return NextResponse.json({
    source: "local",
    suggestions: localHabitSuggestions({ goal, minutes, experience }),
  });
}
