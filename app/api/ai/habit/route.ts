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
 * If OPENAI_API_KEY is set, a real model generates the plan (model from
 * OPENAI_MODEL, default "gpt-4o-mini"). The key is read server-side only
 * and never reaches the browser. On any failure — or when no key is
 * configured — the built-in suggestion engine answers instead, so the
 * public demo works for everyone out of the box.
 */

const DEFAULT_MODEL = "gpt-4o-mini";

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
      model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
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

function asString(v: unknown, fallback: string, max = 300): string {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;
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
Be warm, concrete, and brief. Never shame missed days.`;

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const mode = body.mode === "coach" ? "coach" : "habit";

  if (mode === "coach") {
    const stats = (body.stats ?? {}) as CoachStats;
    if (process.env.OPENAI_API_KEY) {
      try {
        const raw = (await callOpenAI(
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
      } catch {
        // Fall through to the local coach.
      }
    }
    return NextResponse.json(localCoachInsights(stats));
  }

  const goal = asString(body.goal, "", 500);
  if (!goal) {
    return NextResponse.json({ error: "Please describe your goal." }, { status: 400 });
  }
  const minutes = typeof body.minutes === "number" ? body.minutes : undefined;
  const experience = asString(body.experience, "", 40) || undefined;

  if (process.env.OPENAI_API_KEY) {
    try {
      const userPrompt = [
        `Goal: ${goal}`,
        minutes ? `Time available: about ${minutes} minutes a day.` : "",
        experience ? `Experience level: ${experience}.` : "",
      ]
        .filter(Boolean)
        .join("\n");
      const raw = (await callOpenAI(HABIT_SYSTEM_PROMPT, userPrompt)) as Record<string, unknown>;
      const suggestions = (Array.isArray(raw.suggestions) ? raw.suggestions : [])
        .map(sanitizeSuggestion)
        .filter((s): s is HabitSuggestion => s !== null)
        .slice(0, 3);
      if (suggestions.length) {
        return NextResponse.json({ source: "ai", suggestions });
      }
    } catch {
      // Fall through to the local engine.
    }
  }

  return NextResponse.json({
    source: "local",
    suggestions: localHabitSuggestions({ goal, minutes, experience }),
  });
}
