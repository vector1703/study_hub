import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  Filter,
  Milestone,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/docko/app-shell";
import {
  EmptyState,
  SectionTitle,
  SkeletonTile,
} from "@/components/docko/bento";
import { JourneyCard } from "@/components/docko/journey-card";
import { CategoryIcon } from "@/components/docko/category-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { JourneyStatus, JourneyType } from "@/lib/docko";
import { journeyTypeLabels, journeyStatusMeta } from "@/lib/docko";
import { createJourney } from "@/lib/journeys";
import {
  categoriesQuery,
  meQuery,
  myEntriesQuery,
  myJourneysQuery,
} from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/journeys")({
  head: () => ({
    meta: [
      { title: "Journeys · Docko" },
      {
        name: "description",
        content: "Track your learning paths, projects, and research journeys.",
      },
    ],
  }),
  loader: ({ context: { queryClient } }) => {
    queryClient.ensureQueryData(meQuery);
    queryClient.ensureQueryData(myJourneysQuery);
    queryClient.ensureQueryData(categoriesQuery);
    queryClient.ensureQueryData(myEntriesQuery);
  },
  component: JourneysPage,
});

const TYPE_OPTIONS: { value: JourneyType; icon: string }[] = [
  { value: "learning",    icon: "📚" },
  { value: "project",     icon: "🔨" },
  { value: "research",    icon: "🔬" },
  { value: "skill",       icon: "⚡" },
  { value: "competition", icon: "🏆" },
  { value: "experiment",  icon: "🧪" },
  { value: "personal",    icon: "🌱" },
  { value: "other",       icon: "📌" },
];

const STATUS_FILTERS: { key: JourneyStatus | "all"; label: string }[] = [
  { key: "all",       label: "All" },
  { key: "active",    label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "paused",    label: "Paused" },
];

function NewJourneyDialog({
  open,
  onOpenChange,
  categories,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  categories: any[];
  onCreated: (id: string) => void;
}) {
  const { data: me } = useQuery(meQuery);
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [type, setType] = useState<JourneyType>("learning");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [milestones, setMilestones] = useState<string[]>([]);
  const [milestoneDraft, setMilestoneDraft] = useState("");

  const handleAddMilestone = () => {
    const trimmed = milestoneDraft.trim();
    if (!trimmed) return;
    if (!milestones.includes(trimmed)) {
      setMilestones((prev) => [...prev, trimmed]);
    }
    setMilestoneDraft("");
  };

  const create = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("Not authenticated");
      if (!name.trim()) throw new Error("Journey name is required.");
      return createJourney(me.id, {
        name: name.trim(),
        type,
        categoryId: categoryId || null,
        description: description.trim() || null,
        milestones,
      });
    },
    onSuccess: (journey) => {
      queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });
      toast.success(`Journey "${journey.name}" created!`);
      onCreated(journey.id);
      onOpenChange(false);
      setName("");
      setDescription("");
      setCategoryId(null);
      setMilestones([]);
      setMilestoneDraft("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl max-w-md p-6 space-y-5">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <BookOpen className="size-4 text-primary" />
            New Journey
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="journey-name" className="text-xs font-semibold">Name *</Label>
            <Input
              id="journey-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. ROS2 Learning Path, Autonomous Robot Project"
              className="rounded-2xl"
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") create.mutate(); }}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Type</Label>
            <div className="flex flex-wrap gap-1.5">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setType(opt.value)}
                  className={cn(
                    "press rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all",
                    type === opt.value
                      ? "border-primary bg-primary-soft text-primary shadow-xs"
                      : "border-border hover:bg-accent",
                  )}
                >
                  {opt.icon} {journeyTypeLabels[opt.value]}
                </button>
              ))}
            </div>
          </div>

          {categories.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Primary category</Label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryId(null)}
                  className={cn(
                    "press rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all",
                    !categoryId ? "border-primary bg-primary-soft text-primary" : "border-border hover:bg-accent text-muted-foreground",
                  )}
                >
                  Any
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
                    className={cn(
                      "press rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all",
                      categoryId === c.id
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border hover:bg-accent text-muted-foreground",
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5"><CategoryIcon icon={c.icon} className="size-3.5" /> <span>{c.name}</span></span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="journey-desc" className="text-xs font-semibold">Description</Label>
            <textarea
              id="journey-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this journey about? What are you trying to achieve?"
              rows={2}
              className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>

          {/* Initial Milestones */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold flex items-center gap-1.5">
                <Milestone className="size-3.5 text-primary" />
                Milestones (Optional)
              </Label>
              <span className="text-[10px] text-muted-foreground">Goals to drive 100% progress</span>
            </div>
            <div className="flex gap-2">
              <Input
                value={milestoneDraft}
                onChange={(e) => setMilestoneDraft(e.target.value)}
                placeholder="e.g. Finish Chapter 1, First prototype"
                className="h-8 text-xs rounded-xl"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddMilestone();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddMilestone}
                className="press h-8 text-xs rounded-xl shrink-0 gap-1 text-primary border-primary/30 hover:bg-primary-soft/50"
              >
                <Plus className="size-3" />
                Add
              </Button>
            </div>
            {milestones.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {milestones.map((m, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 text-xs bg-muted/60 border border-border px-2.5 py-1 rounded-full text-foreground"
                  >
                    <span>{m}</span>
                    <button
                      type="button"
                      onClick={() => setMilestones((prev) => prev.filter((_, i) => i !== idx))}
                      className="press text-muted-foreground hover:text-destructive p-0.5 rounded-full"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 pt-1">
          <Button
            onClick={() => create.mutate()}
            disabled={create.isPending || !name.trim()}
            className="press flex-1 rounded-2xl font-semibold"
          >
            {create.isPending ? "Creating…" : "Create Journey"}
          </Button>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="press rounded-2xl"
          >
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function JourneysPage() {
  const navigate = useNavigate();
  const { data: journeys = [], isLoading } = useQuery(myJourneysQuery);
  const { data: categories = [] } = useQuery(categoriesQuery);
  const [statusFilter, setStatusFilter] = useState<JourneyStatus | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const filtered = journeys
    .filter((j) => statusFilter === "all" || j.status === statusFilter)
    .filter((j) => !categoryFilter || j.category_id === categoryFilter);

  const active = journeys.filter((j) => j.status === "active");
  const completed = journeys.filter((j) => j.status === "completed");

  return (
    <AppShell
      title="Journeys"
      subtitle={`${active.length} active · ${completed.length} completed`}
      actions={
        <Button
          onClick={() => setCreating(true)}
          className="press rounded-2xl gap-1.5 text-sm font-semibold"
        >
          <Plus className="size-4" />
          <span className="hidden sm:inline">New Journey</span>
        </Button>
      }
    >
      <NewJourneyDialog
        open={creating}
        onOpenChange={setCreating}
        categories={categories}
        onCreated={(id) => navigate({ to: "/app/journeys/$id", params: { id } })}
      />

      {/* Filter chips */}
      <div className="mb-6 space-y-2">
        {/* Status filters */}
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key)}
              className={cn(
                "press rounded-2xl border px-3.5 py-1.5 text-xs font-semibold transition-all",
                statusFilter === f.key
                  ? "border-primary bg-primary-soft text-primary shadow-xs"
                  : "border-border hover:bg-accent text-muted-foreground",
              )}
            >
              {f.label}
              {f.key !== "all" && (
                <span className="ml-1.5 text-[10px] opacity-70">
                  ({journeys.filter((j) => j.status === f.key).length})
                </span>
              )}
            </button>
          ))}
        </div>


      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <SkeletonTile key={i} className="h-56" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="size-5" />}
          title={statusFilter === "all" ? "No journeys yet" : `No ${statusFilter} journeys`}
          body={
            statusFilter === "all"
              ? "Create your first Journey to group related logs into a track. Journeys help you see your progress over time."
              : `You have no journeys with status "${statusFilter}".`
          }
          action={
            statusFilter === "all" ? (
              <Button
                onClick={() => setCreating(true)}
                className="press rounded-2xl gap-1.5"
              >
                <Plus className="size-4" />
                Create your first Journey
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((journey) => (
            <JourneyCard key={journey.id} journey={journey} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
