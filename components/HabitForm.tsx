"use client";

import { useState } from "react";
import {
  CATEGORIES,
  DAY_LABELS,
  HABIT_COLORS,
  HABIT_ICONS,
  uid,
  type Difficulty,
  type Frequency,
  type Habit,
} from "@/lib/types";
import { todayKey } from "@/lib/dates";

export type HabitDraft = Omit<Habit, "id" | "createdAt" | "archived">;

export function blankDraft(): HabitDraft {
  return {
    name: "",
    description: "",
    category: "Focus",
    icon: "🎯",
    color: HABIT_COLORS[0],
    frequency: "daily",
    days: [1, 2, 3, 4, 5],
    target: "",
    cue: "",
    reminder: "",
    difficulty: 1,
    startDate: todayKey(),
  };
}

interface Props {
  initial: HabitDraft;
  title: string;
  submitLabel: string;
  onSubmit: (draft: HabitDraft) => void;
  onClose: () => void;
}

export default function HabitForm({ initial, title, submitLabel, onSubmit, onClose }: Props) {
  const [draft, setDraft] = useState<HabitDraft>(initial);
  const set = <K extends keyof HabitDraft>(key: K, value: HabitDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const toggleDay = (day: number) =>
    set(
      "days",
      draft.days.includes(day)
        ? draft.days.filter((d) => d !== day)
        : [...draft.days, day].sort((a, b) => a - b)
    );

  const valid = draft.name.trim().length > 0 && (draft.frequency !== "custom" || draft.days.length > 0);

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h3>{title}</h3>
        <p className="modal-sub">Small, specific, and attached to a cue — that&apos;s a habit that sticks.</p>

        <div className="field">
          <label htmlFor="habit-name">Habit name</label>
          <input
            id="habit-name"
            type="text"
            placeholder="e.g. Read 10 pages"
            value={draft.name}
            maxLength={80}
            autoFocus
            onChange={(e) => set("name", e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="habit-desc">Description (optional)</label>
          <textarea
            id="habit-desc"
            placeholder="Why it matters, or exactly what counts as done…"
            value={draft.description}
            maxLength={300}
            onChange={(e) => set("description", e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="habit-category">Category</label>
            <select
              id="habit-category"
              value={draft.category}
              onChange={(e) => set("category", e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="habit-target">Target (optional)</label>
            <input
              id="habit-target"
              type="text"
              placeholder="20 minutes, 10 pages…"
              value={draft.target}
              maxLength={60}
              onChange={(e) => set("target", e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label>Icon</label>
          <div className="icon-picker" role="radiogroup" aria-label="Habit icon">
            {HABIT_ICONS.map((icon) => (
              <button
                key={icon}
                type="button"
                role="radio"
                aria-checked={draft.icon === icon}
                aria-label={`Icon ${icon}`}
                className={`icon-pick${draft.icon === icon ? " active" : ""}`}
                onClick={() => set("icon", icon)}
              >
                {icon}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Colour</label>
          <div className="color-picker" role="radiogroup" aria-label="Habit colour">
            {HABIT_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                role="radio"
                aria-checked={draft.color === color}
                aria-label={`Colour ${color}`}
                className={`color-pick${draft.color === color ? " active" : ""}`}
                style={{ background: color }}
                onClick={() => set("color", color)}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <label>Frequency</label>
          <div className="chip-row" role="radiogroup" aria-label="Frequency">
            {(
              [
                ["daily", "Every day"],
                ["weekdays", "Weekdays"],
                ["weekends", "Weekends"],
                ["custom", "Specific days"],
              ] as [Frequency, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={draft.frequency === value}
                className={`chip${draft.frequency === value ? " active" : ""}`}
                onClick={() => set("frequency", value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {draft.frequency === "custom" && (
          <div className="field">
            <label>Days</label>
            <div className="day-picker">
              {DAY_LABELS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={draft.days.includes(i)}
                  className={`day-pick${draft.days.includes(i) ? " active" : ""}`}
                  onClick={() => toggleDay(i)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="form-row">
          <div className="field">
            <label htmlFor="habit-cue">Cue / habit stack</label>
            <input
              id="habit-cue"
              type="text"
              placeholder="after breakfast…"
              value={draft.cue}
              maxLength={80}
              onChange={(e) => set("cue", e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="habit-reminder">Reminder time</label>
            <input
              id="habit-reminder"
              type="time"
              value={draft.reminder}
              onChange={(e) => set("reminder", e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label>Difficulty (XP reward)</label>
            <div className="chip-row" role="radiogroup" aria-label="Difficulty">
              {(
                [
                  [1, "Easy · 10 XP"],
                  [2, "Medium · 20 XP"],
                  [3, "Hard · 35 XP"],
                ] as [Difficulty, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={draft.difficulty === value}
                  className={`chip${draft.difficulty === value ? " active" : ""}`}
                  onClick={() => set("difficulty", value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="habit-start">Start date</label>
            <input
              id="habit-start"
              type="date"
              value={draft.startDate}
              onChange={(e) => set("startDate", e.target.value || todayKey())}
            />
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn"
            disabled={!valid}
            onClick={() => onSubmit({ ...draft, name: draft.name.trim() })}
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function draftToHabit(draft: HabitDraft): Habit {
  return { ...draft, id: uid(), archived: false, createdAt: Date.now() };
}
