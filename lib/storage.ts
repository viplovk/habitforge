import type { AppState, Habit } from "./types";
import { uid } from "./types";
import { addDays, toKey, todayKey } from "./dates";
import { STARTER_PACKS, type TemplateHabit } from "./templates";

export const STORAGE_KEY = "habitforge:v1";
export const STATE_VERSION = 1;

export function emptyState(): AppState {
  return { version: STATE_VERSION, habits: [], checkins: {}, onboarded: false, theme: "dark" };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      version: STATE_VERSION,
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      checkins: parsed.checkins && typeof parsed.checkins === "object" ? parsed.checkins : {},
      onboarded: Boolean(parsed.onboarded),
      theme: parsed.theme === "light" ? "light" : "dark",
    };
  } catch {
    return emptyState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable — the app keeps working in-memory.
  }
}

export function habitFromTemplate(t: TemplateHabit, startDate = todayKey()): Habit {
  return {
    id: uid(),
    name: t.name,
    description: t.description,
    category: t.category,
    icon: t.icon,
    color: t.color,
    frequency: t.frequency,
    days: [...t.days],
    target: t.target,
    cue: t.cue,
    reminder: "",
    difficulty: t.difficulty,
    startDate,
    archived: false,
    createdAt: Date.now(),
  };
}

/** Generic demo data with ~3 weeks of believable history. */
export function demoState(theme: "dark" | "light"): AppState {
  const pack = STARTER_PACKS.find((p) => p.id === "balanced") ?? STARTER_PACKS[0];
  const start = addDays(new Date(), -21);
  const habits = pack.habits.map((t) => habitFromTemplate(t, toKey(start)));
  const checkins: Record<string, string[]> = {};

  // Deterministic pseudo-random so the demo looks the same for everyone.
  let seed = 42;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };

  for (let offset = 21; offset >= 1; offset--) {
    const day = addDays(new Date(), -offset);
    const key = toKey(day);
    const done: string[] = [];
    habits.forEach((habit, i) => {
      const dow = day.getDay();
      const scheduled =
        habit.frequency === "daily" ||
        (habit.frequency === "weekdays" && dow >= 1 && dow <= 5) ||
        (habit.frequency === "custom" && habit.days.includes(dow));
      // Consistency improves over time, like a real habit journey.
      const probability = 0.45 + (21 - offset) * 0.02 - i * 0.03;
      if (scheduled && rand() < probability) done.push(habit.id);
    });
    if (done.length) checkins[key] = done;
  }

  return { version: STATE_VERSION, habits, checkins, onboarded: true, theme };
}

export function exportState(state: AppState): string {
  return JSON.stringify(
    { app: "habitforge", exportedAt: new Date().toISOString(), ...state },
    null,
    2
  );
}

export function importState(json: string): AppState | null {
  try {
    const parsed = JSON.parse(json) as Partial<AppState>;
    if (!Array.isArray(parsed.habits) || typeof parsed.checkins !== "object" || !parsed.checkins) {
      return null;
    }
    return {
      version: STATE_VERSION,
      habits: parsed.habits,
      checkins: parsed.checkins,
      onboarded: true,
      theme: parsed.theme === "light" ? "light" : "dark",
    };
  } catch {
    return null;
  }
}
