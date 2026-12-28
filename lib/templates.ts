import type { Difficulty, Frequency } from "./types";

export interface TemplateHabit {
  name: string;
  description: string;
  category: string;
  icon: string;
  color: string;
  frequency: Frequency;
  days: number[];
  target: string;
  cue: string;
  difficulty: Difficulty;
}

export interface StarterPack {
  id: string;
  icon: string;
  name: string;
  tagline: string;
  gradient: string;
  habits: TemplateHabit[];
}

const h = (partial: Partial<TemplateHabit> & Pick<TemplateHabit, "name" | "category" | "icon" | "color">): TemplateHabit => ({
  description: "",
  frequency: "daily",
  days: [1, 2, 3, 4, 5],
  target: "",
  cue: "",
  difficulty: 1,
  ...partial,
});

export const STARTER_PACKS: StarterPack[] = [
  {
    id: "student",
    icon: "🎓",
    name: "Student",
    tagline: "Focus deeply, remember more, procrastinate less.",
    gradient: "linear-gradient(135deg,#7c5cff,#4f8cff)",
    habits: [
      h({ name: "Deep study block", description: "Phone in another room. One subject, full attention.", category: "Focus", icon: "📚", color: "#7c5cff", frequency: "weekdays", target: "50 minutes", cue: "after breakfast", difficulty: 2 }),
      h({ name: "Recall review", description: "Close the book and write 5 points you remember.", category: "Learning", icon: "🧠", color: "#4f8cff", target: "10 minutes", cue: "after your last study block" }),
      h({ name: "Plan tomorrow tonight", description: "Write tomorrow's top 3 tasks before bed.", category: "Focus", icon: "✍️", color: "#00c2a8", target: "5 minutes", cue: "before bed" }),
      h({ name: "No phone first hour", description: "Start the day on your terms, not the feed's.", category: "Focus", icon: "📵", color: "#ff7a59", difficulty: 2 }),
      h({ name: "Weekly revision", description: "Revisit the week's notes and fix weak spots.", category: "Learning", icon: "🎯", color: "#ffb020", frequency: "custom", days: [0], target: "1 hour", cue: "Sunday morning", difficulty: 2 }),
    ],
  },
  {
    id: "fitness",
    icon: "💪",
    name: "Fitness",
    tagline: "Move daily, get stronger, feel the energy shift.",
    gradient: "linear-gradient(135deg,#ff7a59,#ff5c8a)",
    habits: [
      h({ name: "Morning walk", description: "Sunlight + steps to kick-start the day.", category: "Fitness", icon: "🚶", color: "#ff7a59", target: "20 minutes", cue: "after waking up" }),
      h({ name: "Strength training", description: "Weights or bodyweight — progressive overload.", category: "Fitness", icon: "🏋️", color: "#ff5c8a", frequency: "custom", days: [1, 3, 5], target: "45 minutes", difficulty: 3 }),
      h({ name: "10,000 steps", description: "Walk after meals to make it effortless.", category: "Health", icon: "🏃", color: "#3ddc84", target: "10k steps", difficulty: 2 }),
      h({ name: "Protein at every meal", description: "Anchor each plate around a protein source.", category: "Health", icon: "🥗", color: "#00c2a8" }),
      h({ name: "Stretch & mobility", description: "Hips, back, shoulders — future you says thanks.", category: "Fitness", icon: "🧘", color: "#b45cff", target: "10 minutes", cue: "before bed" }),
    ],
  },
  {
    id: "coding",
    icon: "💻",
    name: "Coding",
    tagline: "Ship small things daily. Compound into a career.",
    gradient: "linear-gradient(135deg,#00c2a8,#4f8cff)",
    habits: [
      h({ name: "Code for 45 minutes", description: "Build, don't just watch tutorials.", category: "Learning", icon: "💻", color: "#00c2a8", target: "45 minutes", cue: "after dinner", difficulty: 2 }),
      h({ name: "One DSA problem", description: "Solve it, then read the editorial.", category: "Learning", icon: "🧠", color: "#7c5cff", frequency: "weekdays", target: "1 problem", difficulty: 2 }),
      h({ name: "Commit to GitHub", description: "Even a tiny commit keeps the chain alive.", category: "Creativity", icon: "🎯", color: "#4f8cff" }),
      h({ name: "Read tech for 15 minutes", description: "Docs, blogs, or a good engineering book.", category: "Learning", icon: "📖", color: "#ffb020", target: "15 minutes" }),
      h({ name: "Weekly project session", description: "One longer session on your side project.", category: "Creativity", icon: "🎨", color: "#ff5c8a", frequency: "custom", days: [6], target: "2 hours", difficulty: 3 }),
    ],
  },
  {
    id: "mindfulness",
    icon: "🧘",
    name: "Mindfulness",
    tagline: "Calmer mind, clearer days, less autopilot.",
    gradient: "linear-gradient(135deg,#b45cff,#ff5c8a)",
    habits: [
      h({ name: "Meditate", description: "Sit, breathe, notice. That's the whole job.", category: "Mindfulness", icon: "🧘", color: "#b45cff", target: "10 minutes", cue: "after waking up" }),
      h({ name: "Gratitude journal", description: "Three specific things from today.", category: "Mindfulness", icon: "🙏", color: "#ffb020", target: "3 lines", cue: "before bed" }),
      h({ name: "Single-tasking block", description: "One thing at a time, notifications off.", category: "Focus", icon: "🎯", color: "#7c5cff", target: "30 minutes", difficulty: 2 }),
      h({ name: "Evening walk, no phone", description: "Let your mind wander on purpose.", category: "Mindfulness", icon: "🚶", color: "#3ddc84", target: "15 minutes", cue: "after dinner" }),
    ],
  },
  {
    id: "sleep",
    icon: "🌙",
    name: "Sleep & Energy",
    tagline: "Fix your nights and your days fix themselves.",
    gradient: "linear-gradient(135deg,#4f8cff,#7c5cff)",
    habits: [
      h({ name: "Same wake-up time", description: "Consistency beats duration for energy.", category: "Sleep", icon: "🌅", color: "#ffb020", difficulty: 2 }),
      h({ name: "Screens off before bed", description: "Dim lights, book or stretch instead.", category: "Sleep", icon: "📵", color: "#4f8cff", target: "30 minutes", difficulty: 2 }),
      h({ name: "Morning sunlight", description: "Outside light within an hour of waking.", category: "Health", icon: "☀️", color: "#ff7a59", target: "10 minutes", cue: "after breakfast" }),
      h({ name: "No caffeine after 2 PM", description: "Protects deep sleep more than you'd think.", category: "Health", icon: "💧", color: "#00c2a8" }),
      h({ name: "Wind-down routine", description: "Shower, tidy, plan tomorrow, lights low.", category: "Sleep", icon: "🌙", color: "#7c5cff", target: "20 minutes" }),
    ],
  },
  {
    id: "balanced",
    icon: "🧭",
    name: "Balanced 2027",
    tagline: "One habit each for body, mind, work and life.",
    gradient: "linear-gradient(135deg,#ffb020,#ff7a59)",
    habits: [
      h({ name: "Move your body", description: "Walk, run, lift, dance — anything counts.", category: "Fitness", icon: "🏃", color: "#ff7a59", target: "30 minutes", difficulty: 2 }),
      h({ name: "Deep work block", description: "Your most important task, phone away.", category: "Focus", icon: "🎯", color: "#7c5cff", frequency: "weekdays", target: "90 minutes", difficulty: 3 }),
      h({ name: "Read 10 pages", description: "Small pages, big library by December.", category: "Learning", icon: "📖", color: "#4f8cff", target: "10 pages", cue: "before bed" }),
      h({ name: "Drink enough water", description: "Keep a bottle where you can see it.", category: "Health", icon: "💧", color: "#00c2a8", target: "2 litres" }),
      h({ name: "Message someone you care about", description: "Relationships compound like everything else.", category: "Social", icon: "❤️", color: "#ff5c8a", frequency: "custom", days: [0, 3] }),
      h({ name: "Weekly review", description: "What worked, what didn't, what's next.", category: "Focus", icon: "✍️", color: "#ffb020", frequency: "custom", days: [0], target: "15 minutes", cue: "Sunday evening", difficulty: 2 }),
    ],
  },
];
