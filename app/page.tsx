"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import HabitForm, { blankDraft, draftToHabit, type HabitDraft } from "@/components/HabitForm";
import { EmptyState, HabitRow, ProgressRing } from "@/components/ui";
import { greeting, isScheduledOn, parseKey, prettyDate, toKey, todayKey } from "@/lib/dates";
import { STARTER_PACKS, type StarterPack } from "@/lib/templates";
import {
  demoState,
  emptyState,
  exportState,
  habitFromTemplate,
  importState,
  loadState,
  saveState,
} from "@/lib/storage";
import {
  bestStreak,
  completionRate,
  computeBadges,
  consistencyScore,
  currentStreak,
  isDone,
  lastSevenDays,
  levelInfo,
  totalCompletions,
  totalXp,
} from "@/lib/stats";
import { localCoachInsights, type CoachStats } from "@/lib/ai-fallback";
import type {
  AiHabitResponse,
  AppState,
  CoachResponse,
  Habit,
  HabitSuggestion,
} from "@/lib/types";

type View = "today" | "habits" | "ai" | "packs" | "stats";

const GOAL_EXAMPLES = [
  "I want to study consistently for exams",
  "Get fit and build strength",
  "Learn coding every day",
  "Sleep better and wake up early",
  "Read more books",
  "Feel less stressed",
  "Save more money",
];

const CONFETTI_COLORS = ["#7c5cff", "#ff5c8a", "#ffb020", "#00c2a8", "#4f8cff"];

export default function Home() {
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<AppState>(emptyState);
  const [view, setView] = useState<View>("today");
  const [toast, setToast] = useState<string | null>(null);
  const [confetti, setConfetti] = useState(false);
  const [form, setForm] = useState<{ title: string; submitLabel: string; draft: HabitDraft; habitId?: string; suggestionKey?: string } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; actionLabel: string; run: () => void } | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [showArchived, setShowArchived] = useState(false);
  const [monthOffset, setMonthOffset] = useState(0);

  // AI builder
  const [goal, setGoal] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [experience, setExperience] = useState("beginner");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiHabitResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [addedSuggestions, setAddedSuggestions] = useState<Set<string>>(new Set());

  // AI coach
  const [coach, setCoach] = useState<CoachResponse | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const notifiedRef = useRef<Set<string>>(new Set());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---------- persistence & theme ---------- */
  useEffect(() => {
    const stored = loadState();
    if (!localStorage.getItem("habitforge:v1")) {
      stored.theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    setState(stored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    document.documentElement.dataset.theme = state.theme;
    saveState(state);
  }, [state, loaded]);

  /* ---------- reminders (while the tab is open) ---------- */
  useEffect(() => {
    if (!loaded) return;
    const check = () => {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const today = todayKey();
      for (const habit of state.habits) {
        const key = `${habit.id}:${today}`;
        if (
          !habit.archived &&
          habit.reminder === hhmm &&
          isScheduledOn(habit, now) &&
          !isDone(state.checkins, habit.id, today) &&
          !notifiedRef.current.has(key)
        ) {
          notifiedRef.current.add(key);
          new Notification(`HabitForge: ${habit.name}`, {
            body: habit.cue ? `Cue: ${habit.cue}. You've got this.` : "Time for your habit. You've got this.",
            icon: "/favicon.svg",
          });
        }
      }
    };
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, [state, loaded]);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3400);
  };

  /* ---------- derived data ---------- */
  const activeHabits = useMemo(() => state.habits.filter((h) => !h.archived), [state.habits]);
  const today = todayKey();
  const todayHabits = useMemo(
    () => activeHabits.filter((h) => isScheduledOn(h, new Date())),
    [activeHabits]
  );
  const doneToday = todayHabits.filter((h) => isDone(state.checkins, h.id, today)).length;
  const todayPct = todayHabits.length === 0 ? 0 : Math.round((doneToday / todayHabits.length) * 100);
  const xp = useMemo(() => totalXp(state.habits, state.checkins), [state]);
  const level = levelInfo(xp);
  const badges = useMemo(() => computeBadges(state.habits, state.checkins), [state]);
  const consistency = useMemo(() => consistencyScore(state.habits, state.checkins), [state]);
  const week = useMemo(() => lastSevenDays(state.habits, state.checkins), [state]);
  const completions = useMemo(() => totalCompletions(state.habits, state.checkins), [state]);
  const bestCurrentStreak = activeHabits.reduce(
    (m, h) => Math.max(m, currentStreak(h, state.checkins)),
    0
  );

  const coachStats: CoachStats = useMemo(() => {
    const ranked = activeHabits
      .map((h) => ({ h, rate: completionRate(h, state.checkins), streak: currentStreak(h, state.checkins) }))
      .sort((a, b) => b.rate - a.rate);
    const atRisk = ranked.find(
      (r) => r.streak >= 3 && isScheduledOn(r.h, new Date()) && !isDone(state.checkins, r.h.id, today)
    );
    // Days of history behind the consistency score (capped at the 30-day
    // window), so coach copy can stay honest for brand-new users.
    const earliestStart = activeHabits.reduce<string | null>(
      (min, h) => (min === null || h.startDate < min ? h.startDate : min),
      null
    );
    const daysTracked = earliestStart
      ? Math.min(
          30,
          Math.max(1, Math.floor((parseKey(today).getTime() - parseKey(earliestStart).getTime()) / 86_400_000) + 1)
        )
      : 0;
    return {
      consistency,
      totalCompletions: completions,
      daysTracked,
      bestHabitName: ranked[0]?.h.name,
      bestHabitRate: ranked[0]?.rate,
      atRiskHabitName: atRisk?.h.name,
      atRiskStreak: atRisk?.streak,
      todayDone: doneToday,
      todayTotal: todayHabits.length,
      level: level.level,
    };
  }, [activeHabits, state.checkins, consistency, completions, doneToday, todayHabits.length, level.level, today]);

  const localCoach = useMemo(() => localCoachInsights(coachStats), [coachStats]);
  const shownCoach = coach ?? localCoach;

  /* ---------- habit actions ---------- */
  const toggleHabit = (habit: Habit) => {
    const wasDone = isDone(state.checkins, habit.id, today);
    setState((s) => {
      const dayIds = new Set(s.checkins[today] ?? []);
      if (wasDone) dayIds.delete(habit.id);
      else dayIds.add(habit.id);
      return { ...s, checkins: { ...s.checkins, [today]: [...dayIds] } };
    });
    if (!wasDone) {
      const xpGain = habit.difficulty === 3 ? 35 : habit.difficulty === 2 ? 20 : 10;
      const completesDay = todayHabits.length > 0 && doneToday + 1 === todayHabits.length;
      if (completesDay) {
        setConfetti(true);
        setTimeout(() => setConfetti(false), 2800);
        showToast("✨ Perfect day! +25 bonus XP. See you tomorrow, champion.");
      } else {
        const streak = currentStreak(habit, state.checkins) + 1;
        showToast(`✅ ${habit.name} done · +${xpGain} XP${streak >= 2 ? ` · 🔥 ${streak}-day streak` : ""}`);
      }
    }
  };

  const saveForm = (draft: HabitDraft) => {
    if (form?.suggestionKey && addedSuggestions.has(form.suggestionKey)) {
      showToast(`✓ "${draft.name}" is already in your habits.`);
      setForm(null);
      return;
    }
    if (form?.habitId) {
      setState((s) => ({
        ...s,
        habits: s.habits.map((h) => (h.id === form.habitId ? { ...h, ...draft } : h)),
      }));
      showToast("✏️ Habit updated.");
    } else {
      setState((s) => ({ ...s, habits: [...s.habits, draftToHabit(draft)], onboarded: true }));
      if (form?.suggestionKey) {
        const key = form.suggestionKey;
        setAddedSuggestions((prev) => new Set(prev).add(key));
      }
      showToast(`🌱 "${draft.name}" added. Day one starts now.`);
    }
    setForm(null);
  };

  const archiveHabit = (habit: Habit) => {
    setState((s) => ({
      ...s,
      habits: s.habits.map((h) => (h.id === habit.id ? { ...h, archived: !h.archived } : h)),
    }));
    showToast(habit.archived ? `↩️ "${habit.name}" restored.` : `🗄️ "${habit.name}" archived. History kept.`);
  };

  const deleteHabit = (habit: Habit) =>
    setConfirm({
      title: `Delete "${habit.name}"?`,
      text: "The habit and its check-in history will be permanently removed. Archiving keeps your history instead.",
      actionLabel: "Delete habit",
      run: () => {
        setState((s) => ({
          ...s,
          habits: s.habits.filter((h) => h.id !== habit.id),
          checkins: Object.fromEntries(
            Object.entries(s.checkins).map(([k, ids]) => [k, ids.filter((id) => id !== habit.id)])
          ),
        }));
        showToast(`🗑️ "${habit.name}" deleted.`);
      },
    });

  const addPack = (pack: StarterPack) => {
    const existing = new Set(state.habits.map((h) => h.name.toLowerCase()));
    const fresh = pack.habits.filter((t) => !existing.has(t.name.toLowerCase()));
    if (fresh.length === 0) {
      showToast(`You already have every habit in the ${pack.name} pack.`);
      return;
    }
    setState((s) => ({
      ...s,
      habits: [...s.habits, ...fresh.map((t) => habitFromTemplate(t))],
      onboarded: true,
    }));
    showToast(`${pack.icon} ${pack.name} pack added — ${fresh.length} habit${fresh.length > 1 ? "s" : ""} ready for today.`);
    setView("today");
  };

  /* ---------- AI actions ---------- */
  const runAiBuilder = async () => {
    if (!goal.trim()) {
      setAiError("Describe your goal first — a sentence is enough.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    setAddedSuggestions(new Set());
    try {
      const res = await fetch("/api/ai/habit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "habit", goal: goal.trim(), minutes, experience }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || "Something went wrong generating your plan. Please try again.");
      }
      setAiResult((await res.json()) as AiHabitResponse);
    } catch (err) {
      setAiError(
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong generating your plan. Please try again."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const suggestionToDraft = (s: HabitSuggestion): HabitDraft => ({
    name: s.name,
    description: s.description,
    category: s.category,
    icon: s.icon,
    color: s.color,
    frequency: s.frequency,
    days: s.days,
    target: s.target,
    cue: s.cue,
    reminder: "",
    difficulty: s.difficulty,
    startDate: today,
  });

  const suggestionKey = (s: HabitSuggestion, index: number) =>
    `${index}:${s.name.trim().toLowerCase()}`;

  const acceptSuggestion = (s: HabitSuggestion, index: number) => {
    const key = suggestionKey(s, index);
    if (addedSuggestions.has(key)) {
      showToast(`✓ "${s.name}" is already in your habits.`);
      return;
    }
    setAddedSuggestions((prev) => new Set(prev).add(key));
    setState((prev) => ({
      ...prev,
      habits: [...prev.habits, draftToHabit(suggestionToDraft(s))],
      onboarded: true,
    }));
    showToast(`🔥 "${s.name}" added to your habits. Start with the tiny version today.`);
  };

  const refreshCoach = async () => {
    setCoachLoading(true);
    try {
      const res = await fetch("/api/ai/habit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "coach", stats: coachStats }),
      });
      if (res.status === 429) {
        setCoach(localCoach);
        showToast("Coach is taking a breather — showing local insights. Try again in a minute.");
        return;
      }
      if (!res.ok) throw new Error("Request failed");
      setCoach((await res.json()) as CoachResponse);
    } catch {
      setCoach(localCoach);
      showToast("Coach is running on local insights right now.");
    } finally {
      setCoachLoading(false);
    }
  };

  /* ---------- data actions ---------- */
  const exportData = () => {
    const blob = new Blob([exportState(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `habitforge-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("⬇️ Backup downloaded. Your data, your file.");
  };

  const importData = (file: File) => {
    file.text().then((text) => {
      const imported = importState(text);
      if (!imported) {
        showToast("⚠️ That file doesn't look like a HabitForge backup.");
        return;
      }
      setConfirm({
        title: "Replace your current data?",
        text: `The backup contains ${imported.habits.length} habits. Importing replaces everything currently in HabitForge on this device.`,
        actionLabel: "Import backup",
        run: () => {
          setState(imported);
          showToast("⬆️ Backup imported. Welcome back.");
        },
      });
    });
  };

  const enableReminders = async () => {
    if (!("Notification" in window)) {
      showToast("This browser doesn't support notifications.");
      return;
    }
    const permission = await Notification.requestPermission();
    showToast(
      permission === "granted"
        ? "⏰ Reminders on — we'll nudge you at each habit's reminder time while HabitForge is open."
        : "Notifications were blocked. You can allow them in your browser settings."
    );
  };

  /* ---------- views ---------- */
  if (!loaded) {
    return (
      <main className="app">
        <div className="loading-bar" aria-label="Loading HabitForge" />
      </main>
    );
  }

  const header = (
    <header className="header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">🔥</div>
        <div>
          <h1>
            Habit<span className="forge">Forge</span>
          </h1>
          <p>Forge better days · 2027</p>
        </div>
      </div>
      <div className="header-actions">
        <button
          type="button"
          className="icon-btn"
          aria-label={state.theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          onClick={() => setState((s) => ({ ...s, theme: s.theme === "dark" ? "light" : "dark" }))}
        >
          {state.theme === "dark" ? "☀️" : "🌙"}
        </button>
      </div>
    </header>
  );

  const packCard = (pack: StarterPack) => (
    <button
      key={pack.id}
      type="button"
      className="pack-card"
      style={{ "--pack-grad": pack.gradient } as React.CSSProperties}
      onClick={() => addPack(pack)}
      aria-label={`Add the ${pack.name} starter pack`}
    >
      <span className="pack-icon" aria-hidden="true">{pack.icon}</span>
      <h4>{pack.name}</h4>
      <p>{pack.tagline}</p>
      <div className="pack-habits">
        {pack.habits.map((h) => (
          <span key={h.name}>{h.icon} {h.name}</span>
        ))}
      </div>
    </button>
  );

  if (!state.onboarded) {
    return (
      <main className="app">
        {header}
        <section className="card ai-hero view-enter">
          <h2>Welcome to HabitForge 🔥</h2>
          <p>
            Build habits that actually stick — with streaks, XP, badges and an AI habit
            builder. Pick a starter pack to begin in one tap, describe a goal and let AI
            design your habits, or start from a blank slate. No account needed; your data
            never leaves this browser.
          </p>
          <div className="chip-row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setState((s) => ({ ...s, onboarded: true }));
                setView("ai");
              }}
            >
              ✨ Build my habits with AI
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setState((s) => ({ ...demoState(s.theme) }))}
            >
              👀 Explore with demo data
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setState((s) => ({ ...s, onboarded: true }))}
            >
              Start blank
            </button>
          </div>
        </section>
        <h3 className="section-title">Or pick a starter pack</h3>
        <div className="pack-grid">{STARTER_PACKS.map(packCard)}</div>
        <p className="footer-note">
          Free forever · Private by design · Works offline after first load
        </p>
      </main>
    );
  }

  const todayView = (
    <div className="view-enter">
      <section className="card hero" aria-label="Today's progress">
        <div className="hero-text">
          <h2>{greeting()} 👋</h2>
          <p>{prettyDate(new Date())}</p>
          <div className="hero-stats">
            <div className="hero-stat">
              <b>🔥 {bestCurrentStreak}</b>
              <span>Best streak</span>
            </div>
            <div className="hero-stat">
              <b>⭐ {xp} XP</b>
              <span>Level {level.level} · {level.title}</span>
            </div>
            <div className="hero-stat">
              <b>{consistency}%</b>
              <span>Consistency</span>
            </div>
          </div>
          <div className="xp-bar" aria-label={`${level.xpIntoLevel} of ${level.xpForNext} XP to level ${level.level + 1}`}>
            <div className="xp-fill" style={{ width: `${Math.round(level.progress * 100)}%` }} />
          </div>
          <p className="small muted" style={{ marginTop: 6 }}>
            {level.xpForNext - level.xpIntoLevel} XP to level {level.level + 1}
          </p>
        </div>
        <ProgressRing pct={todayPct} done={doneToday} total={todayHabits.length} />
      </section>

      <h3 className="section-title">Today&apos;s habits</h3>
      {todayHabits.length === 0 ? (
        <EmptyState
          icon="🌱"
          title={activeHabits.length === 0 ? "No habits yet" : "Nothing scheduled today"}
          text={
            activeHabits.length === 0
              ? "Add your first habit, pick a starter pack, or let the AI builder design one from your goal."
              : "Enjoy the rest day — or add a daily habit to keep the momentum going."
          }
          actionLabel="✨ Build a habit with AI"
          onAction={() => setView("ai")}
        />
      ) : (
        <div className="habit-list">
          {todayHabits.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              done={isDone(state.checkins, habit.id, today)}
              streak={currentStreak(habit, state.checkins)}
              onToggle={toggleHabit}
            />
          ))}
        </div>
      )}

      <h3 className="section-title">AI Coach</h3>
      <section className="card coach-card" aria-label="AI coach insights">
        <h3>{shownCoach.headline}</h3>
        <ul className="coach-insights">
          {shownCoach.insights.map((insight) => (
            <li key={insight}>{insight}</li>
          ))}
        </ul>
        <div style={{ display: "flex", gap: 10, marginTop: 16, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={refreshCoach} disabled={coachLoading}>
            {coachLoading ? "Thinking…" : "✨ Refresh coach insights"}
          </button>
          <span className="source-badge">
            <span className="dot" aria-hidden="true" />
            {shownCoach.source === "ai" ? "Powered by AI" : "Smart local coach"}
          </span>
        </div>
      </section>
    </div>
  );

  const categories = ["All", ...new Set(state.habits.map((h) => h.category))];
  const visibleHabits = state.habits.filter((h) => {
    if (!showArchived && h.archived) return false;
    if (categoryFilter !== "All" && h.category !== categoryFilter) return false;
    const q = search.trim().toLowerCase();
    return !q || h.name.toLowerCase().includes(q) || h.description.toLowerCase().includes(q);
  });

  const habitsView = (
    <div className="view-enter">
      <div className="search-wrap">
        <input
          className="search-bar"
          type="search"
          placeholder="Search habits…"
          aria-label="Search habits"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="chip-row" style={{ marginBottom: 16 }} role="group" aria-label="Filter by category">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className={`chip${categoryFilter === c ? " active" : ""}`}
            aria-pressed={categoryFilter === c}
            onClick={() => setCategoryFilter(c)}
          >
            {c}
          </button>
        ))}
        <button
          type="button"
          className={`chip${showArchived ? " active" : ""}`}
          aria-pressed={showArchived}
          onClick={() => setShowArchived((v) => !v)}
        >
          🗄️ Archived
        </button>
      </div>

      {visibleHabits.length === 0 ? (
        <EmptyState
          icon="🔍"
          title="No habits found"
          text="Try a different search or category — or create a brand-new habit."
          actionLabel="＋ New habit"
          onAction={() => setForm({ title: "New habit", submitLabel: "Add habit", draft: blankDraft() })}
        />
      ) : (
        <div className="habit-list">
          {visibleHabits.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              done={isDone(state.checkins, habit.id, today)}
              streak={currentStreak(habit, state.checkins)}
              onToggle={toggleHabit}
              showActions
              onEdit={(h) =>
                setForm({
                  title: "Edit habit",
                  submitLabel: "Save changes",
                  habitId: h.id,
                  draft: { ...h },
                })
              }
              onArchive={archiveHabit}
              onDelete={deleteHabit}
            />
          ))}
        </div>
      )}
    </div>
  );

  const aiView = (
    <div className="view-enter">
      <section className="card ai-hero">
        <h2>✨ AI Habit Builder</h2>
        <p>
          Describe your goal in plain words. HabitForge designs 1–3 habits around it —
          with a tiny starter version, a cue to attach it to, a 4-week ramp, and an
          if-then plan for the days motivation disappears.
        </p>
        <div className="field">
          <label htmlFor="ai-goal">Your goal</label>
          <textarea
            id="ai-goal"
            placeholder="e.g. I want to study consistently for exams without burning out…"
            value={goal}
            maxLength={500}
            onChange={(e) => setGoal(e.target.value)}
          />
        </div>
        <div className="goal-examples" aria-label="Example goals">
          {GOAL_EXAMPLES.map((example) => (
            <button key={example} type="button" className="chip" onClick={() => setGoal(example)}>
              {example}
            </button>
          ))}
        </div>
        <div className="form-row" style={{ marginTop: 14 }}>
          <div className="field">
            <label htmlFor="ai-minutes">Time available per day</label>
            <select id="ai-minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              <option value={10}>10 minutes</option>
              <option value={20}>20 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>1 hour</option>
              <option value={90}>90 minutes</option>
              <option value={120}>2 hours</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="ai-experience">Experience level</label>
            <select id="ai-experience" value={experience} onChange={(e) => setExperience(e.target.value)}>
              <option value="beginner">Complete beginner</option>
              <option value="some">Some experience</option>
              <option value="experienced">Experienced, want consistency</option>
            </select>
          </div>
        </div>
        <button type="button" className="btn btn-block" onClick={runAiBuilder} disabled={aiLoading}>
          {aiLoading ? "Forging your plan…" : "✨ Design my habits"}
        </button>
        {aiError && (
          <p role="alert" style={{ color: "var(--danger)", fontSize: 14, marginTop: 12 }}>
            {aiError}
          </p>
        )}
      </section>

      {aiLoading && (
        <div aria-label="Generating your habit plan">
          <div className="loading-bar" />
          <div className="loading-bar" style={{ width: "72%" }} />
          <div className="loading-bar" style={{ width: "48%" }} />
        </div>
      )}

      {aiResult && (
        <>
          <h3 className="section-title">
            Your plan{" "}
            <span className="source-badge" style={{ marginLeft: 8, textTransform: "none", letterSpacing: 0 }}>
              <span className="dot" aria-hidden="true" />
              {aiResult.source === "ai" ? "Generated by AI" : "Smart local engine"}
            </span>
          </h3>
          <div className="grid">
            {aiResult.suggestions.map((s, index) => (
              <article key={suggestionKey(s, index)} className="card suggestion-card">
                <div className="suggestion-head">
                  <div
                    className="habit-icon"
                    style={{ "--habit-color": s.color } as React.CSSProperties}
                    aria-hidden="true"
                  >
                    {s.icon}
                  </div>
                  <div>
                    <h4>{s.name}</h4>
                    <p>{s.description}</p>
                    <p className="small" style={{ marginTop: 6 }}>
                      {s.category} · {s.target || "flexible target"}
                      {s.cue ? ` · ⚓ ${s.cue}` : ""} · {"⭐".repeat(s.difficulty)}
                    </p>
                  </div>
                </div>

                <div className="detail-box">
                  <b>🌱 Tiny starter version</b>
                  {s.tinyVersion}
                </div>

                <div className="ramp" aria-label="4-week ramp">
                  {s.ramp.map((step) => (
                    <div key={step.week} className="ramp-step">
                      <span className="week">Week {step.week}</span>
                      <span>{step.focus}</span>
                    </div>
                  ))}
                </div>

                <div className="detail-box">
                  <b>🛡️ Obstacle plan</b>
                  {s.obstaclePlan}
                </div>
                <div className="detail-box">
                  <b>💡 Coach tip</b>
                  {s.motivationTip}
                </div>

                <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={addedSuggestions.has(suggestionKey(s, index))}
                    aria-pressed={addedSuggestions.has(suggestionKey(s, index))}
                    onClick={() => acceptSuggestion(s, index)}
                  >
                    {addedSuggestions.has(suggestionKey(s, index)) ? "Added ✓" : "＋ Add this habit"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={addedSuggestions.has(suggestionKey(s, index))}
                    onClick={() =>
                      setForm({
                        title: "Customise habit",
                        submitLabel: "Add habit",
                        draft: suggestionToDraft(s),
                        suggestionKey: suggestionKey(s, index),
                      })
                    }
                  >
                    ✏️ Edit before adding
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );

  const packsView = (
    <div className="view-enter">
      <section className="card ai-hero">
        <h2>🎒 Starter packs</h2>
        <p>
          One tap adds a whole set of proven habits. Duplicates are skipped automatically,
          and you can edit or archive anything afterwards.
        </p>
      </section>
      <div className="pack-grid" style={{ marginTop: 16 }}>
        {STARTER_PACKS.map(packCard)}
      </div>
    </div>
  );

  /* ----- stats helpers ----- */
  const heatMonth = (() => {
    const base = new Date();
    base.setDate(1);
    base.setMonth(base.getMonth() + monthOffset);
    return base;
  })();
  const heatCells = (() => {
    const year = heatMonth.getFullYear();
    const month = heatMonth.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: ({ key: string; day: number; pct: number; scheduled: number } | null)[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const key = toKey(date);
      const scheduled = activeHabits.filter((h) => isScheduledOn(h, date));
      const done = scheduled.filter((h) => isDone(state.checkins, h.id, key)).length;
      cells.push({
        key,
        day: d,
        scheduled: scheduled.length,
        pct: scheduled.length === 0 ? 0 : done / scheduled.length,
      });
    }
    return cells;
  })();

  const earnedBadges = badges.filter((b) => b.earned).length;

  const statsView = (
    <div className="view-enter">
      <div className="stat-tiles">
        <div className="card stat-tile">
          <span className="tile-icon" aria-hidden="true">🔥</span>
          <b>{bestCurrentStreak}</b>
          <span>Best streak</span>
        </div>
        <div className="card stat-tile">
          <span className="tile-icon" aria-hidden="true">✅</span>
          <b>{completions}</b>
          <span>Completions</span>
        </div>
        <div className="card stat-tile">
          <span className="tile-icon" aria-hidden="true">📈</span>
          <b>{consistency}%</b>
          <span>30-day consistency</span>
        </div>
        <div className="card stat-tile">
          <span className="tile-icon" aria-hidden="true">🏅</span>
          <b>{earnedBadges}/{badges.length}</b>
          <span>Badges earned</span>
        </div>
      </div>

      <h3 className="section-title">Last 7 days</h3>
      <section className="card" aria-label="Weekly completion chart">
        <div className="week-chart">
          {week.map((day) => (
            <div key={day.key} className={`week-col${day.key === today ? " today" : ""}`}>
              <span className="day-pct">{day.scheduled ? `${day.pct}%` : "—"}</span>
              <div className="week-bar-track">
                <div
                  className="week-bar"
                  style={{ height: `${day.done > 0 ? Math.max(day.pct, 3) : 0}%` }}
                />
              </div>
              <span className="day-label">{day.label}</span>
            </div>
          ))}
        </div>
      </section>

      <h3 className="section-title">Month view</h3>
      <section className="card" aria-label="Monthly heatmap">
        <div className="month-head">
          <button type="button" className="mini-btn" aria-label="Previous month" onClick={() => setMonthOffset((m) => m - 1)}>
            ←
          </button>
          <h4>
            {heatMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </h4>
          <button
            type="button"
            className="mini-btn"
            aria-label="Next month"
            disabled={monthOffset >= 0}
            onClick={() => setMonthOffset((m) => Math.min(m + 1, 0))}
          >
            →
          </button>
        </div>
        <div className="heatmap">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <div key={i} className="dow">{d}</div>
          ))}
          {heatCells.map((cell, i) =>
            cell === null ? (
              <div key={`empty-${i}`} className="heat-cell empty" />
            ) : (
              <div
                key={cell.key}
                role="img"
                aria-label={
                  cell.key > today
                    ? `${cell.key} · upcoming${cell.scheduled ? ` · ${cell.scheduled} scheduled` : " · nothing scheduled"}`
                    : `${cell.key}${cell.scheduled ? ` · ${Math.round(cell.pct * 100)}% complete` : " · nothing scheduled"}`
                }
                title={
                  cell.key > today
                    ? `${cell.key} · upcoming${cell.scheduled ? ` · ${cell.scheduled} scheduled` : " · nothing scheduled"}`
                    : `${cell.key}${cell.scheduled ? ` · ${Math.round(cell.pct * 100)}% complete` : " · nothing scheduled"}`
                }
                className={`heat-cell${cell.key <= today && cell.pct >= 1 ? " heat-3" : cell.key <= today && cell.pct >= 0.5 ? " heat-2" : cell.key <= today && cell.pct > 0 ? " heat-1" : ""}${cell.key === today ? " today" : ""}${cell.key > today ? " future" : ""}`}
              >
                {cell.day}
              </div>
            )
          )}
        </div>
      </section>

      <h3 className="section-title">Per-habit performance</h3>
      <section className="card" aria-label="Per-habit statistics">
        {activeHabits.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            Add a habit and your stats will start building here.
          </p>
        ) : (
          activeHabits.map((habit) => {
            const rate = completionRate(habit, state.checkins);
            return (
              <div key={habit.id} className="habit-stat-row">
                <div
                  className="habit-icon"
                  style={{ "--habit-color": habit.color } as React.CSSProperties}
                  aria-hidden="true"
                >
                  {habit.icon}
                </div>
                <div className="habit-main">
                  <div className="habit-name">{habit.name}</div>
                  <div className="rate-bar">
                    <div className="rate-fill" style={{ width: `${rate}%`, background: habit.color }} />
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <b>{rate}%</b>
                  <div className="small muted">
                    🔥 {currentStreak(habit, state.checkins)} · best {bestStreak(habit, state.checkins)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      <h3 className="section-title">Badges</h3>
      <div className="badge-grid">
        {badges.map((badge) => (
          <div key={badge.id} className={`badge ${badge.earned ? "earned" : "locked"}`}>
            <span className="badge-icon" aria-hidden="true">{badge.icon}</span>
            <b>{badge.name}</b>
            <span>{badge.description}</span>
          </div>
        ))}
      </div>

      <h3 className="section-title">Your data</h3>
      <section className="card" aria-label="Data and settings">
        <p className="muted small" style={{ marginTop: 0, lineHeight: 1.6 }}>
          HabitForge stores everything locally in your browser — no account, no tracking,
          nothing leaves your device. Export a backup before switching browsers.
        </p>
        <div className="chip-row">
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportData}>
            ⬇️ Export backup (JSON)
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileInputRef.current?.click()}>
            ⬆️ Import backup
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={enableReminders}>
            ⏰ Enable reminders
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              setConfirm({
                title: "Reset everything?",
                text: "All habits, streaks, XP and badges on this device will be permanently deleted. Consider exporting a backup first.",
                actionLabel: "Reset all data",
                run: () => {
                  setState({ ...emptyState(), theme: state.theme });
                  setView("today");
                  showToast("🧹 Fresh slate. 2027 is yours to forge.");
                },
              })
            }
          >
            🧹 Reset all data
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          aria-label="Import HabitForge backup file"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) importData(file);
            e.target.value = "";
          }}
        />
      </section>
    </div>
  );

  const navItems: { id: View; icon: string; label: string }[] = [
    { id: "today", icon: "🏠", label: "Today" },
    { id: "habits", icon: "🎯", label: "Habits" },
    { id: "ai", icon: "✨", label: "AI Builder" },
    { id: "packs", icon: "🎒", label: "Packs" },
    { id: "stats", icon: "📊", label: "Stats" },
  ];

  return (
    <main className="app">
      {header}

      {view === "today" && todayView}
      {view === "habits" && habitsView}
      {view === "ai" && aiView}
      {view === "packs" && packsView}
      {view === "stats" && statsView}

      <p className="footer-note">
        HabitForge · Small reps, every day · Your data stays in your browser
        <br />
        Level {level.level} {level.title} · {xp} XP · {earnedBadges} badges
      </p>

      <button
        type="button"
        className="fab"
        aria-label="Add a new habit"
        onClick={() => setForm({ title: "New habit", submitLabel: "Add habit", draft: blankDraft() })}
      >
        ＋
      </button>

      <nav className="nav" aria-label="Main navigation">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-btn${view === item.id ? " active" : ""}`}
            aria-current={view === item.id ? "page" : undefined}
            onClick={() => setView(item.id)}
          >
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      {form && (
        <HabitForm
          title={form.title}
          submitLabel={form.submitLabel}
          initial={form.draft}
          onSubmit={saveForm}
          onClose={() => setForm(null)}
        />
      )}

      {confirm && (
        <div className="modal-backdrop" onClick={() => setConfirm(null)} role="presentation">
          <div
            className="modal"
            role="alertdialog"
            aria-modal="true"
            aria-label={confirm.title}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>{confirm.title}</h3>
            <p className="modal-sub">{confirm.text}</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setConfirm(null)}>
                Keep my data
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  confirm.run();
                  setConfirm(null);
                }}
              >
                {confirm.actionLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {confetti &&
        Array.from({ length: 42 }).map((_, i) => (
          <span
            key={i}
            className="confetti-piece"
            aria-hidden="true"
            style={{
              left: `${(i * 37) % 100}%`,
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              animationDelay: `${(i % 12) * 0.09}s`,
              transform: `rotate(${(i * 53) % 360}deg)`,
            }}
          />
        ))}
    </main>
  );
}
