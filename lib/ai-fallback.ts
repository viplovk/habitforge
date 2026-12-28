import type { CoachResponse, HabitSuggestion } from "./types";

/**
 * Built-in smart suggestion engine.
 *
 * This powers the AI Habit Builder and AI Coach whenever no
 * OPENAI_API_KEY is configured (or the API call fails), so HabitForge
 * is fully useful for everyone out of the box — no key, no account,
 * no cost. When a key is present, the API route asks a real model
 * first and only falls back to this engine on error.
 */

interface TopicPlan {
  keywords: string[];
  suggestions: HabitSuggestion[];
}

const ramp = (a: string, b: string, c: string, d: string) => [
  { week: 1, focus: a },
  { week: 2, focus: b },
  { week: 3, focus: c },
  { week: 4, focus: d },
];

const TOPICS: TopicPlan[] = [
  {
    keywords: ["study", "exam", "learn", "school", "college", "revision", "marks", "grade", "focus", "procrastinat"],
    suggestions: [
      {
        name: "Focused study block",
        description: "One subject, phone in another room, timer on. Depth beats duration.",
        tinyVersion: "Open your notes and study for just 10 minutes.",
        category: "Focus", icon: "📚", color: "#7c5cff",
        frequency: "weekdays", days: [1, 2, 3, 4, 5],
        target: "50 minutes", cue: "after breakfast", difficulty: 2,
        ramp: ramp("10–15 min blocks, same time daily", "25 min blocks with a 5-min break", "50 min blocks, one subject per block", "Two blocks a day + past-paper practice"),
        obstaclePlan: "If I feel like scrolling, then I put my phone in another room and set a 10-minute timer first.",
        motivationTip: "You don't need motivation to start — you need a start so small it feels silly to skip.",
      },
      {
        name: "Recall review",
        description: "Close the book and write everything you remember. Retrieval is where learning sticks.",
        tinyVersion: "Write 3 points you remember from today's session.",
        category: "Learning", icon: "🧠", color: "#4f8cff",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "10 minutes", cue: "after your last study block", difficulty: 1,
        ramp: ramp("3 recall points a day", "5 points + mark the gaps", "Recall, then re-read only the gaps", "Teach one topic out loud from memory"),
        obstaclePlan: "If I'm too tired for a full review, then I do just 3 points in bed.",
        motivationTip: "Re-reading feels productive; recalling actually is. Trust the harder one.",
      },
      {
        name: "Plan tomorrow tonight",
        description: "Decide tomorrow's first topic before bed so the morning has zero friction.",
        tinyVersion: "Write one line: tomorrow's first topic.",
        category: "Focus", icon: "✍️", color: "#00c2a8",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "5 minutes", cue: "before bed", difficulty: 1,
        ramp: ramp("One line: first topic", "Top 3 tasks for tomorrow", "Top 3 + time blocks", "Weekly plan every Sunday"),
        obstaclePlan: "If I forget at night, then I plan while my morning drink brews.",
        motivationTip: "Procrastination loves ambiguity. A written first step removes it.",
      },
    ],
  },
  {
    keywords: ["fit", "gym", "workout", "run", "weight", "muscle", "exercise", "strength", "healthy", "body"],
    suggestions: [
      {
        name: "Morning movement",
        description: "Walk, jog or mobility work — sunlight and steps before screens.",
        tinyVersion: "Walk around the block for 5 minutes.",
        category: "Fitness", icon: "🏃", color: "#ff7a59",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "20 minutes", cue: "after waking up", difficulty: 1,
        ramp: ramp("10-min walk daily", "20-min walk, one brisk interval", "30 min or add a weekend run", "Daily walk + 3 strength sessions"),
        obstaclePlan: "If the weather is bad, then I do 10 minutes of indoor mobility instead.",
        motivationTip: "Show up at 50% effort on bad days. Consistency is the program.",
      },
      {
        name: "Strength training",
        description: "Full-body sessions with progressive overload. Track your lifts.",
        tinyVersion: "One set of push-ups, squats and rows.",
        category: "Fitness", icon: "🏋️", color: "#ff5c8a",
        frequency: "custom", days: [1, 3, 5],
        target: "45 minutes", cue: "after work or classes", difficulty: 3,
        ramp: ramp("2 short full-body sessions", "3 sessions, learn the main lifts", "Add weight when reps feel easy", "Follow a written program"),
        obstaclePlan: "If I can't get to the gym, then I do a 15-minute bodyweight circuit at home.",
        motivationTip: "You won't feel like it every time. Go anyway — feelings follow action.",
      },
      {
        name: "Protein at every meal",
        description: "Anchor each plate around a protein source to support recovery.",
        tinyVersion: "Add one protein source to breakfast.",
        category: "Health", icon: "🥗", color: "#3ddc84",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "3 meals", cue: "when plating food", difficulty: 1,
        ramp: ramp("Protein at breakfast", "Protein at 2 meals", "Protein at every meal", "Hit a daily protein target"),
        obstaclePlan: "If I'm eating out, then I choose the highest-protein option on the menu.",
        motivationTip: "Training breaks muscle down; food builds it back. Both are the workout.",
      },
    ],
  },
  {
    keywords: ["code", "coding", "program", "developer", "dsa", "software", "web", "app", "python", "javascript"],
    suggestions: [
      {
        name: "Code every day",
        description: "Build something small. Tutorials don't count unless you type along.",
        tinyVersion: "Open your editor and write code for 10 minutes.",
        category: "Learning", icon: "💻", color: "#00c2a8",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "45 minutes", cue: "after dinner", difficulty: 2,
        ramp: ramp("15 min daily, tiny scripts", "30 min, follow a project tutorial", "45 min building your own feature", "Ship one small project publicly"),
        obstaclePlan: "If I'm stuck on a bug for 20 minutes, then I write down the problem and search with fresh eyes.",
        motivationTip: "An hour a day for a year beats a 12-hour binge once a month.",
      },
      {
        name: "One problem a day",
        description: "A single DSA/algorithm problem, then read the editorial.",
        tinyVersion: "Read one problem and sketch an approach.",
        category: "Learning", icon: "🧠", color: "#7c5cff",
        frequency: "weekdays", days: [1, 2, 3, 4, 5],
        target: "1 problem", cue: "with morning coffee", difficulty: 2,
        ramp: ramp("Easy problems only", "Easy + one medium a week", "Mediums, timed at 30 min", "Revisit problems you failed"),
        obstaclePlan: "If I can't solve it in 30 minutes, then I study the editorial and re-code it from memory.",
        motivationTip: "Patterns, not memorisation. You're training recognition.",
      },
    ],
  },
  {
    keywords: ["meditat", "mindful", "stress", "anxious", "anxiety", "calm", "mental", "journal"],
    suggestions: [
      {
        name: "Morning meditation",
        description: "Sit, breathe, notice when the mind wanders, return. That return is the rep.",
        tinyVersion: "Three slow breaths with eyes closed.",
        category: "Mindfulness", icon: "🧘", color: "#b45cff",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "10 minutes", cue: "after waking up", difficulty: 1,
        ramp: ramp("3 minutes, guided if helpful", "5 minutes", "10 minutes", "10 minutes + one mindful walk a week"),
        obstaclePlan: "If my mind won't settle, then I count breaths from 1 to 10 and restart.",
        motivationTip: "A wandering mind isn't failure — noticing it is the exercise.",
      },
      {
        name: "Evening journal",
        description: "Three lines: what happened, what you felt, what you're grateful for.",
        tinyVersion: "Write one sentence about today.",
        category: "Mindfulness", icon: "✍️", color: "#ffb020",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "5 minutes", cue: "before bed", difficulty: 1,
        ramp: ramp("One sentence a day", "Three lines + gratitude", "Add tomorrow's intention", "Weekly reflection on Sundays"),
        obstaclePlan: "If I miss a night, then I write two sentences the next morning instead of quitting.",
        motivationTip: "You can't steer a day you never look at. Five minutes buys clarity.",
      },
    ],
  },
  {
    keywords: ["sleep", "wake", "morning", "energy", "tired", "routine", "early"],
    suggestions: [
      {
        name: "Fixed wake-up time",
        description: "Same wake time every day anchors your whole body clock.",
        tinyVersion: "Set tomorrow's alarm 15 minutes earlier than today.",
        category: "Sleep", icon: "🌅", color: "#ffb020",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "same time daily", cue: "alarm across the room", difficulty: 2,
        ramp: ramp("Wake within a 30-min window", "Exact time on weekdays", "Exact time every day", "Add morning sunlight within an hour"),
        obstaclePlan: "If I snooze, then I still get up and get sunlight — no guilt spiral.",
        motivationTip: "Fix the wake-up and bedtime fixes itself within a week.",
      },
      {
        name: "Screens-off wind-down",
        description: "Dim lights, no feeds. Book, stretch, plan tomorrow.",
        tinyVersion: "Put your phone to charge outside the bedroom tonight.",
        category: "Sleep", icon: "🌙", color: "#4f8cff",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "30 minutes", cue: "30 minutes before bed", difficulty: 2,
        ramp: ramp("Phone charges outside bedroom", "15-min wind-down", "30-min wind-down routine", "Same routine, same time nightly"),
        obstaclePlan: "If I need my phone as an alarm, then I use Do Not Disturb and place it face-down across the room.",
        motivationTip: "Sleep is the highest-leverage habit there is. Protect the last 30 minutes.",
      },
    ],
  },
  {
    keywords: ["read", "book", "reading"],
    suggestions: [
      {
        name: "Read 10 pages",
        description: "Ten pages a day is roughly 12 books a year.",
        tinyVersion: "Read 2 pages — stopping is allowed, skipping isn't.",
        category: "Learning", icon: "📖", color: "#4f8cff",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "10 pages", cue: "before bed", difficulty: 1,
        ramp: ramp("2 pages a day", "5 pages a day", "10 pages a day", "10 pages + 3-line summary"),
        obstaclePlan: "If the book bores me for 50 pages, then I switch books instead of quitting reading.",
        motivationTip: "Keep the book on your pillow. Environment beats willpower.",
      },
    ],
  },
  {
    keywords: ["money", "save", "saving", "budget", "finance", "spend", "invest"],
    suggestions: [
      {
        name: "Track every expense",
        description: "Log spending the moment it happens. Awareness first, budgets second.",
        tinyVersion: "Log just today's biggest expense.",
        category: "Money", icon: "💰", color: "#3ddc84",
        frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
        target: "2 minutes", cue: "after every purchase", difficulty: 1,
        ramp: ramp("Log expenses daily", "Categorise spending", "Set one spending cap", "Weekly money review"),
        obstaclePlan: "If I forget a purchase, then I check my bank/UPI history each Sunday and backfill.",
        motivationTip: "What gets measured gets managed — usually within two weeks.",
      },
      {
        name: "Pay yourself first",
        description: "Move a fixed amount to savings the day money arrives.",
        tinyVersion: "Transfer the smallest amount you won't miss, today.",
        category: "Money", icon: "🎯", color: "#ffb020",
        frequency: "custom", days: [1],
        target: "weekly transfer", cue: "Monday morning", difficulty: 2,
        ramp: ramp("Any amount, weekly", "Fixed small amount", "Increase by 10%", "Automate the transfer"),
        obstaclePlan: "If money is tight this week, then I transfer a token amount to keep the chain alive.",
        motivationTip: "Savings = income − spending, but only if you save first.",
      },
    ],
  },
];

const GENERAL: HabitSuggestion[] = [
  {
    name: "One focused block",
    description: "Ninety minutes (or your available window) on the single most important thing, phone away.",
    tinyVersion: "Work on it for 10 minutes with a timer.",
    category: "Focus", icon: "🎯", color: "#7c5cff",
    frequency: "weekdays", days: [1, 2, 3, 4, 5],
    target: "60 minutes", cue: "after breakfast", difficulty: 2,
    ramp: ramp("10-min starter blocks", "25-min blocks", "60-min blocks", "90-min deep work"),
    obstaclePlan: "If I get distracted, then I write the distraction down and return to the timer.",
    motivationTip: "Small daily reps beat occasional heroic efforts, every time.",
  },
  {
    name: "Daily review",
    description: "Two minutes at night: what did I do, what's next?",
    tinyVersion: "Tick today's habits in HabitForge.",
    category: "Focus", icon: "✍️", color: "#00c2a8",
    frequency: "daily", days: [0, 1, 2, 3, 4, 5, 6],
    target: "5 minutes", cue: "before bed", difficulty: 1,
    ramp: ramp("Tick habits nightly", "Add tomorrow's top task", "Add a one-line reflection", "Weekly review on Sundays"),
    obstaclePlan: "If I miss a night, then I review with morning coffee instead.",
    motivationTip: "The review is the habit that protects all the others.",
  },
];

export interface HabitRequest {
  goal: string;
  minutes?: number;
  experience?: string;
}

export function localHabitSuggestions(req: HabitRequest): HabitSuggestion[] {
  const goal = (req.goal || "").toLowerCase();
  const topic = TOPICS.find((t) => t.keywords.some((k) => goal.includes(k)));
  let suggestions = (topic ? topic.suggestions : GENERAL).map((s) => ({ ...s }));

  // Tailor the headline habit's target to the time the user actually has.
  if (req.minutes && req.minutes > 0 && suggestions[0]) {
    const mins = Math.min(Math.max(req.minutes, 5), 240);
    if (/minute/.test(suggestions[0].target)) {
      suggestions[0] = { ...suggestions[0], target: `${mins} minutes` };
    }
  }
  if (req.experience === "beginner") {
    suggestions = suggestions.map((s) => ({
      ...s,
      difficulty: 1 as const,
      description: `${s.description} Start embarrassingly small — week 1 is about showing up, not intensity.`,
    }));
  }
  return suggestions.slice(0, 3);
}

export interface CoachStats {
  consistency: number;
  totalCompletions: number;
  /** Days of history behind the 30-day consistency score (1–30). */
  daysTracked?: number;
  bestHabitName?: string;
  bestHabitRate?: number;
  atRiskHabitName?: string;
  atRiskStreak?: number;
  todayDone: number;
  todayTotal: number;
  level: number;
}

export function localCoachInsights(stats: CoachStats): CoachResponse {
  const insights: string[] = [];
  // With only a few days of history, percentages swing wildly — keep the
  // copy honest about the sample size instead of claiming a 30-day record.
  const daysTracked = stats.daysTracked;
  const smallSample =
    daysTracked !== undefined ? daysTracked < 7 : stats.totalCompletions < 10;
  const sampleNote =
    daysTracked !== undefined
      ? `across ${daysTracked} day${daysTracked === 1 ? "" : "s"} tracked so far`
      : `from your first ${stats.totalCompletions} completion${stats.totalCompletions === 1 ? "" : "s"}`;

  if (stats.todayTotal > 0 && stats.todayDone === stats.todayTotal) {
    insights.push("Perfect day in the bank. Protect tomorrow by planning its first habit tonight.");
  } else if (stats.todayTotal > 0 && stats.todayDone > 0) {
    insights.push(
      `You're ${stats.todayDone}/${stats.todayTotal} today — finish the easiest remaining habit next to build momentum.`
    );
  } else if (stats.todayTotal > 0) {
    insights.push("Nothing ticked yet today. Start with your smallest habit — two minutes counts.");
  }

  if (stats.bestHabitName && (stats.bestHabitRate ?? 0) >= 70) {
    insights.push(
      smallSample
        ? `"${stats.bestHabitName}" is off to a clean start. Once it has a few more reps, stack newer habits right after it.`
        : `"${stats.bestHabitName}" is your anchor at ${stats.bestHabitRate}% consistency. Stack newer habits right after it.`
    );
  }
  if (stats.atRiskHabitName && (stats.atRiskStreak ?? 0) >= 3) {
    insights.push(
      `Your ${stats.atRiskStreak}-day streak on "${stats.atRiskHabitName}" is at risk today — do the tiny version to keep the chain alive.`
    );
  }
  if (stats.consistency >= 80) {
    insights.push(
      smallSample
        ? `Strong start — ${stats.consistency}% consistency ${sampleNote}. Keep the reps coming and the 30-day picture will build itself.`
        : `Consistency is ${stats.consistency}% over 30 days — elite territory. Consider raising one habit's difficulty.`
    );
  } else if (stats.consistency >= 50) {
    insights.push(
      smallSample
        ? `You're at ${stats.consistency}% ${sampleNote} — early days, and showing up is the win. One fewer habit done daily beats five done occasionally.`
        : `Consistency is ${stats.consistency}%. One fewer habit done daily beats five done occasionally — consider archiving your weakest.`
    );
  } else if (stats.totalCompletions > 0) {
    insights.push(
      smallSample
        ? `Early days yet (${sampleNote}) — every rep counts. Shrink each habit to a 2-minute version until showing up feels automatic.`
        : `Consistency is ${stats.consistency}%. Shrink each habit to a 2-minute version until showing up feels automatic.`
    );
  }
  if (insights.length === 0) {
    insights.push("Add your first habit or pick a starter pack, then tick it off today. Momentum starts with one rep.");
  }

  return {
    source: "local",
    headline:
      stats.consistency >= 80 && !smallSample
        ? "You're in a strong rhythm."
        : stats.totalCompletions === 0
          ? "Let's forge your first streak."
          : stats.consistency >= 80
            ? "Strong start — keep it going."
            : "Small reps, every day.",
    insights: insights.slice(0, 4),
  };
}
