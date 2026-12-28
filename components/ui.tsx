"use client";

import type { Habit } from "@/lib/types";
import { frequencyLabel } from "@/lib/dates";

export function ProgressRing({ pct, done, total }: { pct: number; done: number; total: number }) {
  const r = 54;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (Math.min(pct, 100) / 100) * circumference;
  return (
    <div className="ring-wrap" role="img" aria-label={`${pct}% of today's habits complete`}>
      <svg width="128" height="128" viewBox="0 0 128 128">
        <defs>
          <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7c5cff" />
            <stop offset="55%" stopColor="#ff5c8a" />
            <stop offset="100%" stopColor="#ffb020" />
          </linearGradient>
        </defs>
        <circle className="ring-bg" cx="64" cy="64" r={r} fill="none" strokeWidth="11" />
        <circle
          className="ring-fg"
          cx="64"
          cy="64"
          r={r}
          fill="none"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="ring-center">
        <b>{pct}%</b>
        <span>
          {done}/{total} today
        </span>
      </div>
    </div>
  );
}

interface HabitRowProps {
  habit: Habit;
  done: boolean;
  streak: number;
  onToggle: (habit: Habit) => void;
  onEdit?: (habit: Habit) => void;
  onArchive?: (habit: Habit) => void;
  onDelete?: (habit: Habit) => void;
  showActions?: boolean;
}

export function HabitRow({
  habit,
  done,
  streak,
  onToggle,
  onEdit,
  onArchive,
  onDelete,
  showActions = false,
}: HabitRowProps) {
  const meta: string[] = [frequencyLabel(habit)];
  if (habit.target) meta.push(`🎯 ${habit.target}`);
  if (habit.cue) meta.push(`⚓ ${habit.cue}`);
  if (habit.reminder) meta.push(`⏰ ${habit.reminder}`);

  return (
    <div
      className={`habit-row${done ? " done" : ""}`}
      style={{ "--habit-color": habit.color } as React.CSSProperties}
    >
      <button
        type="button"
        className="habit-check"
        onClick={() => onToggle(habit)}
        aria-pressed={done}
        aria-label={done ? `Mark ${habit.name} as not done` : `Mark ${habit.name} as done`}
      >
        {done ? "✓" : ""}
      </button>
      <div className="habit-icon" aria-hidden="true">
        {habit.icon}
      </div>
      <div className="habit-main">
        <div className="habit-name">{habit.name}</div>
        <div className="habit-meta">
          {meta.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </div>
      <span className={`streak${streak === 0 ? " cold" : ""}`} title="Current streak">
        🔥 {streak}
      </span>
      {showActions && (
        <div className="row-actions">
          {onEdit && (
            <button type="button" className="mini-btn" onClick={() => onEdit(habit)} aria-label={`Edit ${habit.name}`}>
              ✏️
            </button>
          )}
          {onArchive && (
            <button
              type="button"
              className="mini-btn"
              onClick={() => onArchive(habit)}
              aria-label={habit.archived ? `Restore ${habit.name}` : `Archive ${habit.name}`}
              title={habit.archived ? "Restore" : "Archive"}
            >
              {habit.archived ? "↩️" : "🗄️"}
            </button>
          )}
          {onDelete && (
            <button type="button" className="mini-btn danger" onClick={() => onDelete(habit)} aria-label={`Delete ${habit.name}`}>
              🗑️
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  actionLabel,
  onAction,
}: {
  icon: string;
  title: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">
        {icon}
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {actionLabel && onAction && (
        <button type="button" className="btn" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
