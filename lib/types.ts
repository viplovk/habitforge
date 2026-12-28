export type Frequency = "daily" | "weekdays" | "weekends" | "custom";
export type Difficulty = 1 | 2 | 3;

export interface Habit {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  color: string;
  frequency: Frequency;
  /** Day-of-week indexes (0 = Sunday … 6 = Saturday). Used when frequency is "custom". */
  days: number[];
  /** Optional free-form target, e.g. "20 minutes" or "10 pages". */
  target: string;
  /** Habit-stack cue, e.g. "after breakfast". */
  cue: string;
  /** Optional reminder time, "HH:MM" 24-hour. */
  reminder: string;
  difficulty: Difficulty;
  /** ISO date (YYYY-MM-DD) the habit starts counting from. */
  startDate: string;
  archived: boolean;
  createdAt: number;
}

/** Map of ISO date (YYYY-MM-DD) → habit ids completed that day. */
export type Checkins = Record<string, string[]>;

export interface AppState {
  version: number;
  habits: Habit[];
  checkins: Checkins;
  onboarded: boolean;
  theme: "dark" | "light";
}

export interface HabitSuggestion {
  name: string;
  description: string;
  tinyVersion: string;
  category: string;
  icon: string;
  color: string;
  frequency: Frequency;
  days: number[];
  target: string;
  cue: string;
  difficulty: Difficulty;
  ramp: { week: number; focus: string }[];
  obstaclePlan: string;
  motivationTip: string;
}

export interface AiHabitResponse {
  source: "ai" | "local";
  suggestions: HabitSuggestion[];
}

export interface CoachResponse {
  source: "ai" | "local";
  headline: string;
  insights: string[];
}

export const CATEGORIES = [
  "Focus",
  "Health",
  "Fitness",
  "Learning",
  "Mindfulness",
  "Sleep",
  "Money",
  "Creativity",
  "Social",
  "Other",
] as const;

export const HABIT_ICONS = [
  "🎯", "📚", "💪", "🏃", "🧘", "💻", "✍️", "🌅", "🌙", "💧",
  "🥗", "🎸", "🧠", "💰", "📵", "🚶", "🏋️", "📖", "🎨", "❤️",
  "🦷", "🧹", "🙏", "☀️",
] as const;

export const HABIT_COLORS = [
  "#7c5cff", "#00c2a8", "#ff7a59", "#ffb020",
  "#4f8cff", "#ff5c8a", "#3ddc84", "#b45cff",
] as const;

export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}
