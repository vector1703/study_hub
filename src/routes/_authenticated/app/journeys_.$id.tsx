import { CategoryIcon } from "@/components/docko/category-icon";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Flame,
  Milestone,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/docko/app-shell";
import {
  BentoCard,
  EmptyState,
  SkeletonTile,
  StatusChip,
} from "@/components/docko/bento";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Journey, JourneyStatus } from "@/lib/docko";
import {
  journeyStatusMeta,
  journeyTypeLabels,
  categoryColorMap,
  sumHours,
  currentStreak,
} from "@/lib/docko";
import {
  addJourneyMilestone,
  deleteJourney,
  deleteJourneyMilestone,
  journeyProgressPercent,
  toggleJourneyMilestone,
  updateJourney,
} from "@/lib/journeys";
import { journeyDetailQuery, journeyEntriesQuery, photoUrlsQuery } from "@/lib/queries";
import { deleteEntry } from "@/lib/entries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/journeys_/$id")({
  head: () => ({
    meta: [{ title: "Journey · Docko" }],
  }),
  loader: ({ context: { queryClient }, params: { id } }) => {
    queryClient.ensureQueryData(journeyDetailQuery(id));
    queryClient.ensureQueryData(journeyEntriesQuery(id));
  },
  component: JourneyDetailPage,
});

function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className="h-full rounded-full bg-primary transition-all duration-700"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

function StatusPicker({
  current,
  onChange,
}: {
  current: JourneyStatus;
  onChange: (s: JourneyStatus) => void;
}) {
  const statuses: JourneyStatus[] = ["active", "completed", "paused", "archived"];
  return (
    <div className="flex flex-wrap gap-2">
      {statuses.map((s) => {
        const meta = journeyStatusMeta[s];
        return (
          <button
            key={s}
            type="button"
            onClick={() => onChange(s)}
            className={cn(
              "press rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all",
              current === s
                ? cn("border-primary bg-primary-soft text-primary shadow-xs")
                : "border-border hover:bg-accent text-muted-foreground",
            )}
          >
            <span className={cn("size-1.5 rounded-full inline-block mr-1.5", meta.dot)} />
            {meta.label}
          </button>
        );
      })}
    </div>
  );
}

function JourneyDetailPage() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: journey, isLoading: journeyLoading } = useQuery(journeyDetailQuery(id));
  const { data: entries = [], isLoading: entriesLoading } = useQuery(journeyEntriesQuery(id));

  const [editingWhatNext, setEditingWhatNext] = useState(false);
  const [whatNextDraft, setWhatNextDraft] = useState("");
  const [editingStatus, setEditingStatus] = useState(false);

  const { data: photos } = useQuery(
    photoUrlsQuery(
      entries
        .flatMap((e) => [e.start_photo_path, e.end_photo_path])
        .filter((p): p is string => Boolean(p)),
    ),
  );

  const deleteEntryMutation = useMutation({
    mutationFn: (entryId: string) => deleteEntry(entryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["entries", "journey", id] });
      toast.success("Log removed from journey.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Parameters<typeof updateJourney>[1]) =>
      updateJourney(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journey", id] });
      queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });
      setEditingWhatNext(false);
      toast.success("Journey next step updated!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [confirmDeleteJourney, setConfirmDeleteJourney] = useState(false);

  const deleteJourneyMutation = useMutation({
    mutationFn: () => deleteJourney(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["journey", id] });
      toast.success(`Journey "${journey?.name}" deleted.`);
      navigate({ to: "/app/journeys" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [milestoneDraft, setMilestoneDraft] = useState("");
  const [addingMilestone, setAddingMilestone] = useState(false);

  const addMilestoneMutation = useMutation({
    mutationFn: (title: string) => addJourneyMilestone(id, title),
    onSuccess: (newMilestone) => {
      queryClient.invalidateQueries({ queryKey: ["journey", id] });
      queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });
      setAddingMilestone(false);
      setMilestoneDraft("");
      toast.success(`Milestone "${newMilestone.title}" added!`);
    },
    onError: (e: Error) => toast.error(`Failed to add milestone: ${e.message}`),
  });

  const handleSaveMilestone = () => {
    const trimmed = milestoneDraft.trim();
    if (!trimmed || addMilestoneMutation.isPending) return;
    addMilestoneMutation.mutate(trimmed);
  };

  const toggleMilestoneMutation = useMutation({
    mutationFn: ({ milestoneId, completed }: { milestoneId: string; completed: boolean }) =>
      toggleJourneyMilestone(id, milestoneId, completed),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["journey", id] });
      queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });
      toast.success(variables.completed ? "Milestone completed! 🎉" : "Milestone reopened.");
    },
    onError: (e: Error) => toast.error(`Failed to update milestone: ${e.message}`),
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: (milestoneId: string) => deleteJourneyMilestone(id, milestoneId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journey", id] });
      queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });
      toast.success("Milestone removed.");
    },
    onError: (e: Error) => toast.error(`Failed to delete milestone: ${e.message}`),
  });

  if (journeyLoading) {
    return (
      <AppShell title="Journey" subtitle="Loading…">
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonTile className="h-48" />
          <SkeletonTile className="h-48" />
        </div>
      </AppShell>
    );
  }

  if (!journey) {
    return (
      <AppShell title="Journey not found">
        <EmptyState
          icon={<BookOpen className="size-5" />}
          title="Journey not found"
          body="This journey doesn't exist or you don't have access to it."
          action={
            <Button asChild className="press rounded-2xl">
              <Link to="/app/journeys">Back to Journeys</Link>
            </Button>
          }
        />
      </AppShell>
    );
  }

  const logCount = entries.length;
  const totalHours = sumHours(entries);
  const activeDays = new Set(
    entries.map((e) => new Date(e.captured_at).toDateString()),
  ).size;
  const streakCount = currentStreak(entries);
  const progress = journeyProgressPercent(
    logCount,
    journey.status,
    journey.milestones,
    journey.target_activities,
  );
  const colors = journey.category
    ? categoryColorMap[journey.category.color] ?? categoryColorMap["gray"]!
    : categoryColorMap["gray"]!;
  const meta = journeyStatusMeta[journey.status];

  return (
    <AppShell
      title={journey.name}
      subtitle={`${journeyTypeLabels[journey.type]}${journey.category ? ` · ${journey.category.name}` : ""}`}
      actions={
        <div className="flex items-center gap-2">
          <Button
            asChild
            size="sm"
            className="press rounded-xl sm:rounded-2xl gap-1 text-xs sm:text-sm font-semibold h-8 sm:h-9 px-2.5 sm:px-3"
          >
            <Link to="/app/log" search={{ journeyId: id } as any}>
              <Plus className="size-3.5 sm:size-4" />
              <span>Add log</span>
            </Link>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmDeleteJourney(true)}
            className="press rounded-xl sm:rounded-2xl gap-1 text-xs sm:text-sm font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/20 h-8 sm:h-9 px-2.5 sm:px-3"
            title="Delete Journey"
          >
            <Trash2 className="size-3.5 sm:size-4" />
            <span className="hidden sm:inline">Delete</span>
          </Button>
        </div>
      }
    >
      {/* Back link */}
      <Link
        to="/app/journeys"
        className="press mb-3 sm:mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="size-3.5" />
        All journeys
      </Link>

      <div className="grid gap-4 sm:gap-5 grid-cols-1 lg:grid-cols-3 items-start">
        {/* ── Left: progress + meta ─────────────────────────────────────────── */}
        <div className="lg:col-span-1 space-y-4">

          {/* Journey overview card */}
          <BentoCard className="p-4 sm:p-5 space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className={cn("text-[11px] font-semibold rounded-full px-2.5 py-0.5", colors.softBg, colors.text)}>
                  {journeyTypeLabels[journey.type]}
                  {journey.category && ` · ${journey.category.name}`}
                </span>
              </div>
              <h2 className="font-bold text-foreground text-base sm:text-lg leading-tight">{journey.name}</h2>
              {journey.description && (
                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                  {journey.description}
                </p>
              )}
            </div>

            {/* Status */}
            <div className="flex items-center justify-between pt-1">
              <span className={cn("rounded-full text-xs font-semibold px-3 py-1", meta.chip)}>
                <span className={cn("size-1.5 rounded-full inline-block mr-1.5", meta.dot)} />
                {meta.label}
              </span>
              <button
                type="button"
                onClick={() => setEditingStatus((v) => !v)}
                className="press text-xs font-medium text-primary hover:underline"
              >
                Change status
              </button>
            </div>

            {editingStatus && (
              <div className="space-y-2 rise rounded-2xl p-3 border border-border">
                <p className="text-xs font-semibold">Update status</p>
                <StatusPicker
                  current={journey.status}
                  onChange={(s) => {
                    updateMutation.mutate({
                      status: s,
                      completed_at: s === "completed" ? new Date().toISOString() : null,
                    });
                    setEditingStatus(false);
                  }}
                />
              </div>
            )}

            {/* Progress bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-semibold">{progress}%</span>
              </div>
              <ProgressBar value={progress} />
              <p className="text-[11px] text-muted-foreground leading-snug">
                {journey.status === "completed"
                  ? "Journey marked as completed (100%) 🎉"
                  : journey.milestones && journey.milestones.length > 0
                    ? `${journey.milestones.filter((m) => m.is_completed).length} of ${journey.milestones.length} milestones completed (${progress}%)`
                    : journey.target_activities && journey.target_activities > 0
                      ? `${logCount} of ${journey.target_activities} target logs recorded (${progress}%)`
                      : `${logCount} of 10 logs towards milestone (${progress}%)`}
              </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
              <div className="rounded-xl bg-muted/40 p-2 sm:p-2.5 text-center">
                <p className="text-base sm:text-lg font-bold tabular-nums">{logCount}</p>
                <p className="text-[10px] sm:text-[11px] text-muted-foreground">Logs</p>
              </div>
              <div className="rounded-xl bg-muted/40 p-2 sm:p-2.5 text-center">
                <p className="text-base sm:text-lg font-bold tabular-nums">{totalHours}h</p>
                <p className="text-[10px] sm:text-[11px] text-muted-foreground">Hours</p>
              </div>
              <div className="rounded-xl bg-muted/40 p-2 sm:p-2.5 text-center">
                <p className="text-base sm:text-lg font-bold tabular-nums">{activeDays}</p>
                <p className="text-[10px] sm:text-[11px] text-muted-foreground">Days active</p>
              </div>
              <div className="rounded-xl bg-muted/40 p-2 sm:p-2.5 text-center">
                <p className="text-base sm:text-lg font-bold tabular-nums">{streakCount}</p>
                <p className="text-[10px] sm:text-[11px] text-muted-foreground flex items-center justify-center gap-0.5">
                  <Flame className="size-3 text-primary" /> Streak
                </p>
              </div>
            </div>
          </BentoCard>

          {/* What's Next card */}
          <BentoCard className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">What's next?</span>
              <button
                type="button"
                onClick={() => {
                  setWhatNextDraft(journey.what_next ?? "");
                  setEditingWhatNext((v) => !v);
                }}
                className="press text-xs font-medium text-primary hover:underline"
              >
                {editingWhatNext ? "Cancel" : journey.what_next ? "Edit" : "Add"}
              </button>
            </div>

            {editingWhatNext ? (
              <div className="space-y-2">
                <textarea
                  value={whatNextDraft}
                  onChange={(e) => setWhatNextDraft(e.target.value)}
                  placeholder="What do you plan to work on next?"
                  rows={3}
                  autoFocus
                  className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={updateMutation.isPending}
                    onClick={() => {
                      updateMutation.mutate({ what_next: whatNextDraft.trim() || null });
                    }}
                    className="press rounded-xl h-8 text-xs font-semibold"
                  >
                    {updateMutation.isPending ? "Saving…" : "Save"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingWhatNext(false)}
                    className="press rounded-xl h-8 text-xs"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : journey.what_next ? (
              <p className="text-sm text-foreground leading-relaxed">
                {journey.what_next}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Add your next planned step to stay on track.
              </p>
            )}
          </BentoCard>

          {/* Milestones card */}
          <BentoCard className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">Milestones</span>
              <button
                type="button"
                onClick={() => setAddingMilestone((v) => !v)}
                className="press text-xs font-medium text-primary hover:underline"
              >
                {addingMilestone ? "Cancel" : "Add"}
              </button>
            </div>

            <div className="space-y-2">
              {journey.milestones?.map((m) => (
                <div key={m.id} className="flex items-start gap-2 group">
                  <button
                    type="button"
                    onClick={() => toggleMilestoneMutation.mutate({ milestoneId: m.id, completed: !m.is_completed })}
                    className={cn(
                      "press mt-0.5 shrink-0 rounded-full border flex items-center justify-center transition-colors size-5",
                      m.is_completed ? "bg-primary border-primary text-primary-foreground" : "border-border hover:border-primary"
                    )}
                    aria-label={`Toggle ${m.title}`}
                  >
                    {m.is_completed && <CheckCircle2 className="size-3.5" />}
                  </button>
                  <span className={cn("text-sm flex-1 leading-snug", m.is_completed ? "text-muted-foreground line-through" : "text-foreground")}>
                    {m.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteMilestoneMutation.mutate(m.id)}
                    className="press opacity-60 sm:opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive p-1 rounded-md transition-opacity"
                    aria-label="Delete milestone"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
              
              {(!journey.milestones || journey.milestones.length === 0) && !addingMilestone && (
                <div className="space-y-2 pt-0.5">
                  <p className="text-xs text-muted-foreground">
                    Break down your journey into smaller, achievable milestones to drive your progress bar to 100%.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAddingMilestone(true)}
                    className="press rounded-xl text-xs h-8 gap-1 w-full text-primary border-primary/30 hover:bg-primary-soft/50 font-semibold"
                  >
                    <Plus className="size-3" />
                    Add your first milestone
                  </Button>
                </div>
              )}

              {addingMilestone && (
                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center mt-2">
                  <Input
                    value={milestoneDraft}
                    onChange={(e) => setMilestoneDraft(e.target.value)}
                    placeholder="e.g. Finish Chapter 1"
                    className="h-8 text-xs sm:text-sm flex-1"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveMilestone();
                      }
                    }}
                  />
                  <div className="flex gap-1.5 self-end sm:self-auto">
                    <Button
                      size="sm"
                      disabled={!milestoneDraft.trim() || addMilestoneMutation.isPending}
                      onClick={handleSaveMilestone}
                      className="press h-8 text-xs px-3 rounded-xl font-semibold"
                    >
                      {addMilestoneMutation.isPending ? "Adding..." : "Add"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAddingMilestone(false);
                        setMilestoneDraft("");
                      }}
                      className="press h-8 text-xs px-2.5 rounded-xl"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </BentoCard>

          {/* Danger zone / Delete card */}
          <BentoCard className="p-4 border-destructive/20 bg-destructive/5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-destructive">Delete journey</p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Unlinks all logs and removes this journey.
                </p>
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmDeleteJourney(true)}
                className="press rounded-xl h-8 text-xs font-semibold shrink-0"
              >
                <Trash2 className="size-3.5 mr-1" />
                Delete
              </Button>
            </div>
          </BentoCard>
        </div>

        {/* ── Right: log timeline ───────────────────────────────────────────── */}
        <div className="lg:col-span-2">
          <BentoCard className="p-4 sm:p-5">
            {/* Integrated Card Header */}
            <div className="mb-4 flex items-center justify-between pb-3 border-b border-border/60">
              <h3 className="text-sm font-bold text-foreground">
                Logs in this journey ({logCount})
              </h3>
              <Button asChild size="sm" className="press rounded-xl h-8 gap-1.5 text-xs font-semibold">
                <Link to="/app/log" search={{ journeyId: id } as any}>
                  <Plus className="size-3.5" />
                  Add log
                </Link>
              </Button>
            </div>

            {entriesLoading ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <SkeletonTile className="h-40" />
                <SkeletonTile className="h-40" />
              </div>
            ) : entries.length === 0 ? (
              <EmptyState
                icon={<PenLine className="size-5" />}
                title="No logs yet"
                body="Start logging your progress to build this journey. Each log adds to your portfolio."
                action={
                  <Button asChild className="press rounded-2xl">
                    <Link to="/app/log" search={{ journeyId: id } as any}>Add first log</Link>
                  </Button>
                }
              />
            ) : (
            /* Day-grouped chronological timeline */
            (() => {
              // Group by day
              const dayMap = new Map<string, typeof entries>();
              for (const entry of entries) {
                const key = new Date(entry.captured_at).toDateString();
                dayMap.set(key, [...(dayMap.get(key) ?? []), entry]);
              }
              const days = [...dayMap.entries()].reverse(); // oldest first
              const latestEntryId = entries[0]?.id;

              return (
                <div className="space-y-8">
                  {days.map(([dayLabel, dayEntries]) => (
                    <section key={dayLabel} className="relative pl-6">
                      {/* Timeline spine */}
                      <div className="absolute left-2 top-0 bottom-0 w-px bg-border" />

                      {/* Day header */}
                      <div className="mb-3 flex items-center gap-2">
                        <div className="absolute left-0 size-4 rounded-full border-2 border-primary bg-background" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">
                          {new Date(dayEntries[0]!.captured_at).toLocaleDateString(undefined, {
                            weekday: "long",
                            month: "short",
                            day: "numeric",
                          })}
                        </h3>
                        <span className="h-px flex-1 bg-border/50" />
                        <span className="text-[10px] font-medium text-muted-foreground">
                          {dayEntries.length} log{dayEntries.length > 1 ? "s" : ""}
                        </span>
                      </div>

                      {/* Compact timeline entries for this day */}
                      <div className="space-y-2.5">
                        {dayEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="relative ml-2 flex gap-3 rounded-2xl border border-border/60 bg-white dark:bg-card hover:bg-accent/40 p-3 transition-colors group shadow-xs"
                          >
                            {/* Live dot on latest entry */}
                            {entry.id === latestEntryId && (
                              <span className="absolute -left-5 top-1/2 -translate-y-1/2">
                                <span className="relative flex size-3">
                                  <span className="timeline-dot-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                                  <span className="relative inline-flex size-3 rounded-full bg-primary" />
                                </span>
                              </span>
                            )}

                            {/* Category icon */}
                            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted/60 text-base">
                              <CategoryIcon icon={entry.category_ref?.icon} className="size-4" />
                            </span>

                            {/* Content */}
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold truncate text-foreground">{entry.title}</p>
                              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                <span className="text-[10px] text-muted-foreground">
                                  {new Date(entry.captured_at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                                </span>
                                <span className="text-[10px] font-medium text-foreground">
                                  <Clock className="size-2.5 inline mr-0.5 text-primary" />
                                  {Number(entry.hours)}h
                                </span>
                                {entry.category_ref?.name && (
                                  <span className="text-[10px] text-muted-foreground">
                                    {entry.category_ref.name}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Status + delete */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <StatusChip status={entry.status} className="text-[10px] px-1.5 py-0.5" />
                              <button
                                type="button"
                                onClick={() => deleteEntryMutation.mutate(entry.id)}
                                className="press opacity-0 group-hover:opacity-100 transition-opacity size-6 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                aria-label="Delete log"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              );
            })()
          )}
          </BentoCard>
        </div>
      </div>

      {/* Delete Journey Confirmation Dialog */}
      <AlertDialog open={confirmDeleteJourney} onOpenChange={setConfirmDeleteJourney}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Journey</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{journey.name}</strong>?
              Your field logs will NOT be deleted; they will simply be unlinked from this journey so your logged hours and progress are preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setConfirmDeleteJourney(false)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteJourneyMutation.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteJourneyMutation.isPending ? "Deleting..." : "Delete Journey"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
