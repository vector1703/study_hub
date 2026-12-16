import { useState } from "react";
import { Plus, BookOpen, ChevronRight, Loader2 } from "lucide-react";
import type { Journey, LogCategory, JourneyType } from "@/lib/docko";
import { journeyStatusMeta, journeyTypeLabels } from "@/lib/docko";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  value: string | null;
  onChange: (id: string | null, journey: Journey | null) => void;
  journeys: Journey[];
  selectedCategory: LogCategory | null;
  onCreateJourney: (name: string, type: JourneyType) => Promise<Journey>;
  disabled?: boolean;
};

const JOURNEY_TYPE_OPTIONS: { value: JourneyType; label: string; icon: string }[] = [
  { value: "learning",    label: "Learning",     icon: "📚" },
  { value: "project",     label: "Project",      icon: "🔨" },
  { value: "research",    label: "Research",     icon: "🔬" },
  { value: "skill",       label: "Skill",        icon: "⚡" },
  { value: "competition", label: "Competition",  icon: "🏆" },
  { value: "experiment",  label: "Experiment",   icon: "🧪" },
  { value: "personal",    label: "Personal",     icon: "🌱" },
  { value: "other",       label: "Other",        icon: "📌" },
];

function JourneyRow({
  journey,
  selected,
  onClick,
}: {
  journey: Journey;
  selected: boolean;
  onClick: () => void;
}) {
  const meta = journeyStatusMeta[journey.status];
  const logCount = journey._log_count ?? 0;
  const activeDays = journey._active_days ?? 0;
  const latestAt = journey._latest_log_at
    ? new Date(journey._latest_log_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })
    : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "press w-full flex items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border p-3 sm:p-3.5 text-left transition-all min-w-0 max-w-full overflow-hidden",
        selected
          ? "border-primary bg-primary-soft shadow-xs"
          : "border-border hover:bg-accent/60 bg-white dark:bg-card shadow-xs",
      )}
      aria-pressed={selected}
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        <p className={cn("text-xs sm:text-sm font-semibold truncate", selected ? "text-primary" : "text-foreground")}>
          {journey.name}
        </p>
        <p className="text-[10px] sm:text-[11px] text-muted-foreground truncate mt-0.5">
          {logCount} {logCount === 1 ? "log" : "logs"}
          {activeDays > 0 ? ` · ${activeDays} active ${activeDays === 1 ? "day" : "days"}` : ""}
          {latestAt ? ` · Last: ${latestAt}` : ""}
        </p>
      </div>
      <span className={cn("shrink-0 text-[10px] font-semibold rounded-full px-2 py-0.5 whitespace-nowrap", meta.chip)}>
        {meta.label}
      </span>
    </button>
  );
}

export function JourneySelector({
  value,
  onChange,
  journeys,
  selectedCategory,
  onCreateJourney,
  disabled,
}: Props) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<JourneyType>("learning");
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // Filter journeys by selected category if possible, fall back to all
  const categoryFiltered = selectedCategory
    ? journeys.filter((j) => j.category_id === selectedCategory.id || j.category_id === null)
    : journeys;

  const activeJourneys = categoryFiltered.filter((j) => j.status === "active");
  const otherJourneys = categoryFiltered.filter((j) => j.status !== "active");

  const displayed = showAll ? categoryFiltered : activeJourneys.slice(0, 5);

  async function handleCreate() {
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const journey = await onCreateJourney(newName.trim(), newType);
      onChange(journey.id, journey);
      setCreating(false);
      setNewName("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2 w-full max-w-full min-w-0">
      <p className="text-xs text-muted-foreground -mt-1">
        Group related logs together into a learning track or project.
      </p>

      {/* Clear selection */}
      {value && (
        <button
          type="button"
          onClick={() => onChange(null, null)}
          className="text-[11px] text-primary hover:underline"
        >
          × Clear journey selection
        </button>
      )}

      {journeys.length === 0 && !creating ? (
        <div className="rounded-2xl border border-dashed border-border p-4 text-center space-y-2">
          <p className="text-sm text-muted-foreground">No journeys yet.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setCreating(true)}
            className="press rounded-xl gap-1.5 text-xs"
          >
            <Plus className="size-3.5" />
            Create your first Journey
          </Button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {displayed.map((j) => (
            <JourneyRow
              key={j.id}
              journey={j}
              selected={value === j.id}
              onClick={() => onChange(value === j.id ? null : j.id, value === j.id ? null : j)}
            />
          ))}

          {/* Show more / less */}
          {!showAll && (activeJourneys.length > 5 || otherJourneys.length > 0) && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="w-full text-center text-xs text-muted-foreground hover:text-foreground py-1 flex items-center justify-center gap-1"
            >
              Show {activeJourneys.length - 5 + otherJourneys.length} more
              <ChevronRight className="size-3" />
            </button>
          )}

          {/* Create new */}
          {!creating && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              disabled={disabled}
              className="press w-full flex items-center gap-2 rounded-2xl border border-dashed border-border p-3 text-sm text-muted-foreground hover:bg-accent/50 transition-colors bg-white/50 dark:bg-card/50"
            >
              <Plus className="size-4 shrink-0 text-primary" />
              <span>Create new Journey</span>
            </button>
          )}
        </div>
      )}

      {/* New journey form */}
      {creating && (
        <div className="rounded-2xl border border-primary/30 bg-primary-soft/30 p-3 space-y-3 rise">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-primary shrink-0" />
            <span className="text-sm font-semibold text-primary">New Journey</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-journey-name" className="text-xs">Journey name *</Label>
            <Input
              id="new-journey-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. ROS2 Learning, Autonomous Robot"
              className="rounded-xl text-sm h-9"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void handleCreate(); } }}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Journey type</Label>
            <div className="flex flex-wrap gap-1.5">
              {JOURNEY_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setNewType(opt.value)}
                  className={cn(
                    "press rounded-xl border px-2.5 py-1 text-xs font-medium transition-all",
                    newType === opt.value
                      ? "border-primary bg-primary-soft text-primary shadow-xs"
                      : "border-border hover:bg-accent",
                  )}
                >
                  {opt.icon} {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              onClick={handleCreate}
              disabled={saving || !newName.trim()}
              className="press rounded-xl text-xs h-8 gap-1.5"
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              Create Journey
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => { setCreating(false); setNewName(""); }}
              className="press rounded-xl text-xs h-8"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
