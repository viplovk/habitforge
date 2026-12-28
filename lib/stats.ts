import type { Checkins, Habit } from "./types";
import { addDays, isScheduledOn, parseKey, toKey, todayKey } from "./dates";

export function isDone(checkins: Checkins, habitId: string, key: string): boolean {
  return (checkins[key] ?? []).includes(habitId);
}

/**
 * Current streak in scheduled days. Today not being done yet does not
 * break the streak — it only breaks once a scheduled day is missed.
 */
export function currentStreak(habit: Habit, checkins: Checkins): number {
  let streak = 0;
  let cursor = new Date();
  // If today is scheduled but not done yet, start counting from yesterday.
  if (isScheduledOn(habit, cursor) && !isDone(checkins, habit.id, toKey(cursor))) {
    cursor = addDays(cursor, -1);
  }
  for (let i = 0; i < 730; i++) {
    if (toKey(cursor) < habit.startDate) break;
    if (isScheduledOn(habit, cursor)) {
      if (isDone(checkins, habit.id, toKey(cursor))) streak++;
      else break;
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function bestStreak(habit: Habit, checkins: Checkins): number {
  let best = 0;
  let run = 0;
  let cursor = parseKey(habit.startDate);
  const today = new Date();
  while (toKey(cursor) <= toKey(today)) {
    if (isScheduledOn(habit, cursor)) {
      if (isDone(checkins, habit.id, toKey(cursor))) {
        run++;
        best = Math.max(best, run);
      } else if (toKey(cursor) !== todayKey()) {
        run = 0;
      }
    }
    cursor = addDays(cursor, 1);
  }
  return best;
}

/** Completion rate over the last `windowDays` scheduled days (0–100). */
export function completionRate(habit: Habit, checkins: Checkins, windowDays = 30): number {
  let scheduled = 0;
  let done = 0;
  let cursor = new Date();
  for (let i = 0; i < windowDays; i++) {
    if (toKey(cursor) >= habit.startDate && isScheduledOn(habit, cursor)) {
      scheduled++;
      if (isDone(checkins, habit.id, toKey(cursor))) done++;
    }
    cursor = addDays(cursor, -1);
  }
  return scheduled === 0 ? 0 : Math.round((done / scheduled) * 100);
}

export function totalCompletions(habits: Habit[], checkins: Checkins): number {
  const ids = new Set(habits.map((h) => h.id));
  return Object.values(checkins).reduce(
    (sum, dayIds) => sum + dayIds.filter((id) => ids.has(id)).length,
    0
  );
}

/** XP: 10/20/35 by difficulty, +25 bonus for a perfect scheduled day. */
export function totalXp(habits: Habit[], checkins: Checkins): number {
  const byId = new Map(habits.map((h) => [h.id, h]));
  const xpFor = (d: number) => (d === 3 ? 35 : d === 2 ? 20 : 10);
  let xp = 0;
  for (const [key, dayIds] of Object.entries(checkins)) {
    const date = parseKey(key);
    for (const id of dayIds) {
      const habit = byId.get(id);
      if (habit) xp += xpFor(habit.difficulty);
    }
    const scheduled = habits.filter((h) => !h.archived && isScheduledOn(h, date));
    if (
      scheduled.length > 0 &&
      scheduled.every((h) => dayIds.includes(h.id)) &&
      key <= todayKey()
    ) {
      xp += 25;
    }
  }
  return xp;
}

export interface LevelInfo {
  level: number;
  title: string;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number; // 0–1
}

const LEVEL_TITLES = [
  "Spark", "Starter", "Builder", "Rhythm Keeper", "Momentum Maker",
  "Focus Pro", "Streak Master", "Habit Architect", "Forge Legend", "Unstoppable",
];

/** Level thresholds grow quadratically: level n needs 100·n·(n−1)/2 cumulative XP. */
export function levelInfo(xp: number): LevelInfo {
  let level = 1;
  while (100 * ((level + 1) * level) / 2 <= xp) level++;
  const floor = (100 * level * (level - 1)) / 2;
  const ceil = (100 * (level + 1) * level) / 2;
  return {
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    xpIntoLevel: xp - floor,
    xpForNext: ceil - floor,
    progress: ceil === floor ? 1 : (xp - floor) / (ceil - floor),
  };
}

export interface Badge {
  id: string;
  icon: string;
  name: string;
  description: string;
  earned: boolean;
}

export function computeBadges(habits: Habit[], checkins: Checkins): Badge[] {
  const active = habits.filter((h) => !h.archived);
  const completions = totalCompletions(habits, checkins);
  const bestAnyStreak = habits.reduce((m, h) => Math.max(m, bestStreak(h, checkins)), 0);
  const xp = totalXp(habits, checkins);

  // Perfect days (all scheduled habits done), and whether any full Mon–Sun week was perfect.
  let perfectDays = 0;
  for (const [key, dayIds] of Object.entries(checkins)) {
    const scheduled = active.filter((h) => isScheduledOn(h, parseKey(key)));
    if (scheduled.length > 0 && scheduled.every((h) => dayIds.includes(h.id))) perfectDays++;
  }
  let perfectWeek = false;
  outer: for (let offset = 0; offset < 365; offset++) {
    const start = addDays(new Date(), -offset);
    if (start.getDay() !== 1) continue; // Mondays only
    let scheduledTotal = 0;
    for (let i = 0; i < 7; i++) {
      const day = addDays(start, i);
      if (toKey(day) > todayKey()) continue outer;
      const scheduled = active.filter((h) => isScheduledOn(h, day));
      scheduledTotal += scheduled.length;
      if (!scheduled.every((h) => isDone(checkins, h.id, toKey(day)))) continue outer;
    }
    if (scheduledTotal > 0) {
      perfectWeek = true;
      break;
    }
  }

  const categories = new Set(active.map((h) => h.category)).size;

  return [
    { id: "first", icon: "🌱", name: "First Step", description: "Complete your first habit", earned: completions >= 1 },
    { id: "ten", icon: "🔟", name: "Getting Warm", description: "10 total completions", earned: completions >= 10 },
    { id: "fifty", icon: "⚡", name: "Momentum", description: "50 total completions", earned: completions >= 50 },
    { id: "hundred", icon: "💯", name: "Century Club", description: "100 total completions", earned: completions >= 100 },
    { id: "streak3", icon: "🔥", name: "On Fire", description: "Reach a 3-day streak", earned: bestAnyStreak >= 3 },
    { id: "streak7", icon: "🏆", name: "Week Warrior", description: "Reach a 7-day streak", earned: bestAnyStreak >= 7 },
    { id: "streak30", icon: "👑", name: "Month Master", description: "Reach a 30-day streak", earned: bestAnyStreak >= 30 },
    { id: "perfect-day", icon: "✨", name: "Perfect Day", description: "Finish every habit in a day", earned: perfectDays >= 1 },
    { id: "perfect-week", icon: "🌟", name: "Perfect Week", description: "Finish every habit for a full week", earned: perfectWeek },
    { id: "balanced", icon: "🧭", name: "Well Rounded", description: "Track habits in 4+ categories", earned: categories >= 4 },
    { id: "xp500", icon: "🎖️", name: "XP Hunter", description: "Earn 500 XP", earned: xp >= 500 },
    { id: "level5", icon: "🚀", name: "Level 5", description: "Reach level 5", earned: levelInfo(xp).level >= 5 },
  ];
}

/** Overall consistency: share of scheduled habit-days completed in the last 30 days. */
export function consistencyScore(habits: Habit[], checkins: Checkins): number {
  const active = habits.filter((h) => !h.archived);
  let scheduled = 0;
  let done = 0;
  let cursor = new Date();
  for (let i = 0; i < 30; i++) {
    for (const h of active) {
      if (isScheduledOn(h, cursor)) {
        scheduled++;
        if (isDone(checkins, h.id, toKey(cursor))) done++;
      }
    }
    cursor = addDays(cursor, -1);
  }
  return scheduled === 0 ? 0 : Math.round((done / scheduled) * 100);
}

export interface DayStat {
  key: string;
  label: string;
  scheduled: number;
  done: number;
  pct: number;
}

/** Last 7 days (oldest → today) for the weekly chart. */
export function lastSevenDays(habits: Habit[], checkins: Checkins): DayStat[] {
  const active = habits.filter((h) => !h.archived);
  const out: DayStat[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = addDays(new Date(), -i);
    const key = toKey(day);
    const scheduled = active.filter((h) => isScheduledOn(h, day));
    const done = scheduled.filter((h) => isDone(checkins, h.id, key)).length;
    out.push({
      key,
      label: day.toLocaleDateString(undefined, { weekday: "narrow" }),
      scheduled: scheduled.length,
      done,
      pct: scheduled.length === 0 ? 0 : Math.round((done / scheduled.length) * 100),
    });
  }
  return out;
}
