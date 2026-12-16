import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRight,
  Calendar,
  Clock,
  Trash2,
} from "lucide-react";
import type { Journey } from "@/lib/docko";
import {
  journeyStatusMeta,
  journeyTypeLabels,
  categoryColorMap,
} from "@/lib/docko";
import { deleteJourney, journeyProgressPercent } from "@/lib/journeys";
import { ProgressBar } from "@/components/docko/bento";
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
import { cn } from "@/lib/utils";

type Props = {
  journey: Journey;
  /** Show compact variant for dashboard previews */
  compact?: boolean;
  className?: string;
};

export function JourneyCard({ journey, compact = false, className }: Props) {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: () => deleteJourney(journey.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });
      toast.success(`Journey "${journey.name}" deleted.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const meta = journeyStatusMeta[journey.status];
  const logCount = journey._log_count ?? 0;
  const totalHours = journey._total_hours ?? 0;
  const activeDays = journey._active_days ?? 0;
  const progress = journeyProgressPercent(
    logCount,
    journey.status,
    journey.milestones,
    journey.target_activities,
  );
  const colors = journey.category
    ? categoryColorMap[journey.category.color] ?? categoryColorMap["gray"]!
    : categoryColorMap["gray"]!;
  const latestAt = journey._latest_log_at
    ? new Date(journey._latest_log_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : null;

  if (compact) {
    return (
      <Link
        to="/app/journeys/$id"
        params={{ id: journey.id }}
        className={cn(
          "press flex items-center justify-between gap-3 rounded-2xl border border-border bg-white dark:bg-card hover:bg-accent/40 p-3.5 transition-all group shadow-xs",
          className,
        )}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold truncate">{journey.name}</p>
          <ProgressBar value={progress} />
          <p className="text-[11px] text-muted-foreground">
            {logCount} {logCount === 1 ? "log" : "logs"}
            {activeDays > 0 && ` · ${activeDays}d active`}
          </p>
        </div>
        <ArrowRight className="size-4 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
      </Link>
    );
  }

  return (
    <>
      <Link
        to="/app/journeys/$id"
        params={{ id: journey.id }}
        className={cn(
          "press relative flex flex-col gap-4 overflow-hidden rounded-3xl border border-border bg-white dark:bg-card hover:shadow-[var(--raise-1)] transition-all p-4 sm:p-5 group shadow-xs",
          className,
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground truncate">{journey.name}</p>
            <p className={cn("text-xs truncate mt-0.5", colors.text)}>
              {journeyTypeLabels[journey.type]}
              {journey.category && ` · ${journey.category.name}`}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={cn(
                "text-[10px] font-semibold rounded-full px-2 py-0.5 whitespace-nowrap",
                meta.chip,
              )}
            >
              {meta.label}
            </span>

            {/* Quick delete button */}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setConfirmDelete(true);
              }}
              className="press size-7 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity"
              title="Delete journey"
              aria-label={`Delete ${journey.name}`}
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-semibold text-foreground">{progress}%</span>
          </div>
          <ProgressBar value={progress} />
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-muted/40 px-2 py-2">
            <p className="text-sm font-bold tabular-nums">{logCount}</p>
            <p className="text-[10px] text-muted-foreground">Logs</p>
          </div>
          <div className="rounded-xl bg-muted/40 px-2 py-2">
            <p className="text-sm font-bold tabular-nums">{totalHours}h</p>
            <p className="text-[10px] text-muted-foreground">Hours</p>
          </div>
          <div className="rounded-xl bg-muted/40 px-2 py-2">
            <p className="text-sm font-bold tabular-nums">{activeDays}</p>
            <p className="text-[10px] text-muted-foreground">Days</p>
          </div>
        </div>

        {/* What's next */}
        {journey.what_next && (
          <div className="rounded-xl bg-primary-soft/50 border border-primary/20 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-primary mb-0.5">
              Next step
            </p>
            <p className="text-xs text-foreground leading-relaxed line-clamp-2">
              {journey.what_next}
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between mt-auto pt-1 border-t border-border/60">
          {latestAt && (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Calendar className="size-3" />
              Last: {latestAt}
            </span>
          )}
          <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-primary group-hover:gap-2 transition-all">
            View journey <ArrowRight className="size-3.5" />
          </span>
        </div>
      </Link>

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Journey</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{journey.name}</strong>?
              Your field logs will not be deleted; they will simply be unlinked from this journey.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={(e) => {
                e.stopPropagation();
                setConfirmDelete(false);
              }}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.stopPropagation();
                deleteMutation.mutate();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Journey"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
