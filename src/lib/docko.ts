/** Shared Docko domain helpers — browser-safe, no side effects. */

export type EntryStatus = "pending" | "verified" | "rejected";
export type AppRole =
  | "student"
  | "mentor"
  | "admin"
  | "institution"
  | "pending"
  | "leader"
  | "co_leader";

// ─── Category System ────────────────────────────────────────────────────────

export type LogCategory = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  color: string;
  evidence_rule: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  requires_photos?: boolean;
};

/** Maps category color name → Tailwind classes for bg + text */
export const categoryColorMap: Record<
  string,
  { bg: string; text: string; border: string; softBg: string }
> = {
  blue:   { bg: "bg-primary",     text: "text-primary",     border: "border-primary/30",     softBg: "bg-primary-soft" },
  purple: { bg: "bg-[oklch(0.6_0.18_290)]",  text: "text-[oklch(0.52_0.18_290)]",  border: "border-[oklch(0.6_0.18_290)/30]",  softBg: "bg-[oklch(0.94_0.05_290)]" },
  green:  { bg: "bg-success",     text: "text-success",     border: "border-success/30",     softBg: "bg-success-soft" },
  yellow: { bg: "bg-warning",     text: "text-warning-foreground", border: "border-warning/30", softBg: "bg-warning-soft" },
  cyan:   { bg: "bg-sky",         text: "text-[oklch(0.45_0.09_220)]", border: "border-sky/30", softBg: "bg-[oklch(0.94_0.04_225)]" },
  slate:  { bg: "bg-secondary",   text: "text-secondary-foreground", border: "border-border",  softBg: "bg-secondary" },
  orange: { bg: "bg-clay",        text: "text-[oklch(0.48_0.09_40)]", border: "border-clay/30", softBg: "bg-[oklch(0.95_0.04_40)]" },
  gray:   { bg: "bg-muted",       text: "text-muted-foreground",      border: "border-border",  softBg: "bg-muted" },
};

/** Fallback category colors when category_id is null but category text is set */
export function getCategoryColor(slug: string | null | undefined) {
  return categoryColorMap[slug ?? "gray"] ?? categoryColorMap["gray"]!;
}

// ─── Journey System ──────────────────────────────────────────────────────────

export type JourneyType =
  | "learning"
  | "skill"
  | "project"
  | "research"
  | "competition"
  | "experiment"
  | "personal"
  | "other";

export type JourneyStatus = "active" | "completed" | "paused" | "archived";

export const journeyTypeLabels: Record<JourneyType, string> = {
  learning:    "Learning",
  skill:       "Skill Development",
  project:     "Project",
  research:    "Research",
  competition: "Competition",
  experiment:  "Experiment",
  personal:    "Personal Development",
  other:       "Other",
};

export const journeyStatusMeta: Record<
  JourneyStatus,
  { label: string; dot: string; chip: string }
> = {
  active:    { label: "In Progress", dot: "bg-primary",     chip: "bg-primary-soft text-primary" },
  completed: { label: "Completed",   dot: "bg-success",     chip: "bg-success-soft text-success" },
  paused:    { label: "Paused",      dot: "bg-warning",     chip: "bg-warning-soft text-warning-foreground" },
  archived:  { label: "Archived",    dot: "bg-muted-foreground", chip: "bg-muted text-muted-foreground" },
};

export type JourneyMilestone = {
  id: string;
  journey_id: string;
  title: string;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
};

export type Journey = {
  id: string;
  name: string;
  description: string | null;
  type: JourneyType;
  owner_id: string;
  team_id: string | null;
  category_id: string | null;
  status: JourneyStatus;
  what_next: string | null;
  target_activities?: number | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  category?: LogCategory | null;
  milestones?: JourneyMilestone[];
  _log_count?: number;
  _total_hours?: number;
  _active_days?: number;
  _latest_log_at?: string | null;
};

// ─── Engagement / XP System ─────────────────────────────────────────────────

export const XP_PER_LOG = 25;
export const XP_PER_VERIFIED_LOG = 50;
export const XP_STREAK_BONUS = 10; // per streak day

export const LEVEL_THRESHOLDS = [
  0, 100, 250, 500, 1000, 1750, 2750, 4000, 5500, 7500, 10000,
] as const;

export function calculateXP(entries: Pick<Entry, "status">[]): number {
  if (!Array.isArray(entries)) return 0;
  return entries.reduce((total, e) => {
    if (e.status === "verified") return total + XP_PER_VERIFIED_LOG;
    if (e.status === "pending") return total + XP_PER_LOG;
    return total; // rejected = no XP
  }, 0);
}

export function calculateLevel(xp: number): number {
  let level = 1;
  for (let i = 1; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]!) level = i + 1;
    else break;
  }
  return level;
}

export function xpForLevel(level: number): number {
  return LEVEL_THRESHOLDS[Math.min(level - 1, LEVEL_THRESHOLDS.length - 1)] ?? 0;
}

export function xpToNextLevel(xp: number): { current: number; needed: number; percent: number } {
  const level = calculateLevel(xp);
  const currentLevelXP = xpForLevel(level);
  const nextLevelXP = LEVEL_THRESHOLDS[level] ?? LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]!;
  const rangeSize = nextLevelXP - currentLevelXP;
  const progress = xp - currentLevelXP;
  return {
    current: progress,
    needed: rangeSize,
    percent: rangeSize > 0 ? Math.round((progress / rangeSize) * 100) : 100,
  };
}

export const LEVEL_NAMES = [
  "Beginner", "Explorer", "Builder", "Engineer", "Innovator",
  "Architect", "Expert", "Specialist", "Master", "Pioneer", "Legend",
];

export function getLevelName(level: number): string {
  return LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)] ?? "Legend";
}


export type Entry = {
  id: string;
  student_id: string;
  team_id: string | null;
  assigned_mentor_ids?: string[] | null;
  assigned_mentors?: string[] | null;
  title: string;
  category: string | null;           // legacy free-text (kept for backward compat)
  category_id: string;               // FK to log_categories
  note: string | null;
  start_photo_path: string | null;
  end_photo_path: string | null;
  hours: number;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  captured_at: string;
  status: EntryStatus;
  review_note: string | null;
  reviewed_at: string | null;
  journey_id: string | null;         // FK to journeys
  what_next: string | null;          // student's planned next step
  contextual_fields: Record<string, string> | null; // category-specific fields
  // Joined
  category_ref?: LogCategory | null;
  journey?: Journey | null;
};


export const statusMeta: Record<
  EntryStatus,
  { label: string; dot: string; chip: string }
> = {
  pending: {
    label: "Awaiting review",
    dot: "bg-warning",
    chip: "bg-warning-soft text-warning-foreground",
  },
  verified: {
    label: "Verified",
    dot: "bg-success",
    chip: "bg-success-soft text-success",
  },
  rejected: {
    label: "Needs changes",
    dot: "bg-destructive",
    chip: "bg-destructive-soft text-destructive",
  },
};

export function dayKey(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (!d || isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDay(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function sumHours(
  entries: (Pick<Entry, "hours"> | null | undefined)[],
): number {
  if (!Array.isArray(entries)) return 0;
  return (
    Math.round(
      entries.reduce((total, e) => total + Number(e?.hours ?? 0), 0) * 10,
    ) / 10
  );
}

/** Consecutive days (ending today or yesterday) that have at least one log. */
export function currentStreak(
  entries: (Pick<Entry, "captured_at"> | null | undefined)[],
): number {
  if (!Array.isArray(entries)) return 0;
  const days = new Set(
    entries
      .filter((e): e is Pick<Entry, "captured_at"> => Boolean(e?.captured_at))
      .map((e) => dayKey(e.captured_at))
      .filter(Boolean),
  );
  if (days.size === 0) return 0;
  const cursor = new Date();
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Logs per day for the last `days` days, oldest first. */
export function weeklyActivity(
  entries: (Pick<Entry, "captured_at" | "hours"> | null | undefined)[],
  days = 7,
): {
  label: string;
  fullLabel: string;
  logs: number;
  hours: number;
  isToday: boolean;
  dateStr: string;
}[] {
  const buckets: {
    label: string;
    fullLabel: string;
    logs: number;
    hours: number;
    isToday: boolean;
    dateStr: string;
  }[] = [];
  const safeEntries = Array.isArray(entries)
    ? entries.filter((e): e is Pick<Entry, "captured_at" | "hours"> =>
        Boolean(e?.captured_at),
      )
    : [];
  const todayKey = dayKey(new Date());
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    const matched = safeEntries.filter((e) => dayKey(e.captured_at) === key);
    buckets.push({
      label: d.toLocaleDateString(undefined, { weekday: "narrow" }),
      fullLabel: d.toLocaleDateString(undefined, { weekday: "short" }),
      logs: matched.length,
      hours: sumHours(matched),
      isToday: key === todayKey,
      dateStr: key,
    });
  }
  return buckets;
}

export function initials(name: string | null | undefined): string {
  if (!name) return "D";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
