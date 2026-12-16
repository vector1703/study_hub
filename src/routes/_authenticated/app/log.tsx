import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Crosshair,
  Flame,
  Loader2,
  MapPin,
  PenLine,
  ShieldCheck,
  Sparkles,
  Users,
  WifiOff,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/docko/app-shell";
import { BentoCard } from "@/components/docko/bento";
import { CategorySelector } from "@/components/docko/category-selector";
import {
  ContextualLogFields,
  type ContextualFields,
} from "@/components/docko/contextual-log-fields";
import {
  EvidenceUploader,
  extractPhotos,
  type EvidenceItem,
} from "@/components/docko/evidence-uploader";
import { JourneySelector } from "@/components/docko/journey-selector";
import { OfflineIndicator } from "@/components/docko/offline-indicator";
import { getLocalDrafts, saveLocalDraft, removeLocalDraft, syncOfflineDrafts, type OfflineDraft } from "@/lib/sync";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createEntry, getPosition } from "@/lib/entries";
import type { LogCategory, Journey } from "@/lib/docko";
import {
  calculateXP,
  calculateLevel,
  getLevelName,
  XP_PER_LOG,
  currentStreak,
} from "@/lib/docko";
import { reverseGeocode } from "@/lib/geocode.functions";
import {
  categoriesQuery,
  meQuery,
  myEntriesQuery,
  myJourneysQuery,
  myTeamsQuery,
} from "@/lib/queries";
import { createJourney } from "@/lib/journeys";
import {
  findNearestWorkspace,
  getSavedWorkspaces,
  type WorkspaceLocation,
} from "@/lib/workspace-matcher";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/log")({
  head: () => ({
    meta: [
      { title: "New log · Docko" },
      {
        name: "description",
        content: "Document your progress — capture what you built, learned, or completed.",
      },
      { property: "og:title", content: "New log · Docko" },
      { property: "og:type", content: "website" },
    ],
  }),
  loader: ({ context: { queryClient } }) => {
    queryClient.ensureQueryData(meQuery);
    queryClient.ensureQueryData(myEntriesQuery);
    queryClient.ensureQueryData(myTeamsQuery);
    queryClient.ensureQueryData(categoriesQuery);
    queryClient.ensureQueryData(myJourneysQuery);
  },
  component: NewLogPage,
});

const quickHours = [0.5, 1, 1.5, 2, 2.5, 3];

// ─── Composing step indicator ─────────────────────────────────────────────────
function StepBadge({
  step,
  total,
  complete,
}: {
  step: number;
  total: number;
  complete: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <div
        className={cn(
          "grid size-5 place-items-center rounded-full text-[11px] font-bold shrink-0 transition-colors",
          complete
            ? "bg-primary text-primary-foreground"
            : "bg-primary-soft text-primary",
        )}
      >
        {complete ? <CheckCircle2 className="size-3" /> : step}
      </div>
    </div>
  );
}

function FormSection({
  step,
  total,
  title,
  optional,
  complete,
  children,
  className,
}: {
  step: number;
  total: number;
  title: string;
  optional?: boolean;
  complete?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center gap-2">
        <StepBadge step={step} total={total} complete={!!complete} />
        <span className="text-sm font-bold text-foreground">{title}</span>
        {optional && (
          <span className="ml-auto text-[11px] text-muted-foreground font-medium">
            Optional
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
function NewLogPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { data: teams } = useQuery(myTeamsQuery);
  const { data: entries } = useQuery(myEntriesQuery);
  const { data: categories = [] } = useQuery(categoriesQuery);
  const { data: journeys = [] } = useQuery(myJourneysQuery);

  // ── Form state ──────────────────────────────────────────────────────────────
  const [draftId] = useState(() => crypto.randomUUID());
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<LogCategory | null>(null);
  const [journeyId, setJourneyId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [hours, setHours] = useState(0);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [whatNext, setWhatNext] = useState("");
  const [contextualFields, setContextualFields] = useState<ContextualFields>({});
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [showTeamPicker, setShowTeamPicker] = useState(false);
  const [showWhatNext, setShowWhatNext] = useState(false);
  
  const [currentMobilePage, setCurrentMobilePage] = useState(1);

  // Auto-select category based on journey or default to 'other'
  useEffect(() => {
    if (journeyId && journeys.length > 0) {
      const journey = journeys.find((j) => j.id === journeyId);
      if (journey?.category_id) {
        setCategoryId(journey.category_id);
        setSelectedCategory(categories.find((c) => c.id === journey.category_id) || null);
        return;
      }
    }
    
    // Default fallback
    if (categories.length > 0) {
      const defaultCat = categories.find((c) => c.slug === "other") || categories[0];
      if (defaultCat) {
        setCategoryId(defaultCat.id);
        setSelectedCategory(defaultCat);
      }
    }
  }, [journeyId, journeys, categories]);


  // ── Location state ──────────────────────────────────────────────────────────
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [matchedWorkspace, setMatchedWorkspace] = useState<WorkspaceLocation | null>(null);

  // ── Offline drafts ──────────────────────────────────────────────────────────
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineDraft[]>([]);

  useEffect(() => {
    const refreshDrafts = async () => {
      setOfflineDrafts(await getLocalDrafts());
    };
    refreshDrafts();
    window.addEventListener("docko-drafts-changed", refreshDrafts);
    window.addEventListener("docko-sync-complete", refreshDrafts);
    return () => {
      window.removeEventListener("docko-drafts-changed", refreshDrafts);
      window.removeEventListener("docko-sync-complete", refreshDrafts);
    };
  }, []);

  const myTeams = teams ?? [];
  const streak = useMemo(() => currentStreak(entries ?? []), [entries]);

  const allKnownWorkspaces: WorkspaceLocation[] = [
    ...getSavedWorkspaces(),
    ...(entries ?? [])
      .filter((e) => e.status === "verified" && e.latitude && e.longitude)
      .map((e) => ({
        id: e.id,
        name: e.address || e.title || "Approved Workspace",
        latitude: e.latitude!,
        longitude: e.longitude!,
        teamId: e.team_id ?? undefined,
      })),
  ];

  useEffect(() => {
    if (!coords) { setMatchedWorkspace(null); return; }
    const match = findNearestWorkspace(coords, allKnownWorkspaces);
    if (match.matched && match.workspace) {
      setMatchedWorkspace(match.workspace);
      if (!address) setAddress(match.workspace.name);
      if (match.workspace.teamId && !teamId) setTeamId(match.workspace.teamId);
    } else {
      setMatchedWorkspace(null);
    }
  }, [coords?.lat, coords?.lng]);

  async function detectLocation() {
    setLocating(true);
    try {
      const position = await getPosition();
      if (!position) {
        toast.error("Location unavailable. You can still save the log.");
        return;
      }
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      setCoords({ lat, lng });
      const result = await reverseGeocode({ data: { latitude: lat, longitude: lng } });
      if (result.address) setAddress(result.address);
    } catch {
      toast.error("Could not detect location.");
    } finally {
      setLocating(false);
    }
  }

  useEffect(() => { void detectLocation(); }, []);

  // ── Journey creation ────────────────────────────────────────────────────────
  async function handleCreateJourney(name: string, type: import("@/lib/docko").JourneyType): Promise<Journey> {
    if (!me) throw new Error("Not authenticated");
    const journey = await createJourney(me.id, {
      name,
      type,
      categoryId: categoryId ?? null,
    });
    await queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });
    return journey;
  }

  // ── Submission ──────────────────────────────────────────────────────────────
  const save = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("Still loading your account — try again.");

      const { start_photo, end_photo } = extractPhotos(evidence);

      // Validate single photo is present
      if (!start_photo) {
        throw new Error("A photo is required to verify your activity.");
      }

      const entryAddress = matchedWorkspace
        ? `${matchedWorkspace.name} (${address || "Verified Site"})`
        : address;

      // Offline fallback
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const draft: OfflineDraft = {
          id: draftId,
          title: title.trim(),
          categoryId: categoryId as string, // Guaranteed to be set by handleSubmit validation
          journeyId,
          note: note.trim(),
          hours,
          teamId,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          address: entryAddress,
          capturedAt: new Date().toISOString(),
          whatNext: whatNext.trim() || null,
          contextualFields: Object.keys(contextualFields).length > 0
            ? (contextualFields as Record<string, string>)
            : null,
          start_photo: start_photo ?? null,
          end_photo: end_photo ?? null,
        };
        await saveLocalDraft(draft);
        setOfflineDrafts(await getLocalDrafts());
        return { offline: true };
      }

      return createEntry(me.id, {
        title: title.trim(),
        categoryId: categoryId as string,
        journeyId,
        note: note.trim(),
        hours,
        teamId,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        address: entryAddress,
        capturedAt: new Date().toISOString(),
        start_photo,
        end_photo,
        whatNext: whatNext.trim() || null,
        contextualFields: Object.keys(contextualFields).length > 0
          ? (contextualFields as Record<string, string>)
          : null,
      });
    },
    onSuccess: (data) => {
      if (data && "offline" in data && data.offline) {
        toast.success("Saved offline — will sync when you reconnect.");
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["entries"] });
      queryClient.invalidateQueries({ queryKey: ["journeys", "mine"] });

      navigate({ to: journeyId ? `/app/journeys/${journeyId}` : "/app/timeline" });
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });



  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryId) {
      toast.error("Please select a Category before submitting.");
      return;
    }
    if (!title.trim()) {
      toast.error("Give the log a short title.");
      return;
    }
    save.mutate();
  }

  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

  // ── Derived ─────────────────────────────────────────────────────────────────
  const selectedTeam = myTeams.find((t) => t.id === teamId);
  const logCount = (entries ?? []).filter((e) => e.student_id === me?.id).length;
  const totalSteps = myTeams.length > 0 ? 7 : 6;

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <AppShell
      title="New log"
      subtitle="Document your progress."
      actions={
        logCount > 0 ? (
          <Button asChild variant="ghost" size="sm" className="press rounded-xl text-xs hidden sm:flex gap-1.5">
            <Link to="/app/timeline">
              <Flame className="size-3.5 text-primary" />
              {streak > 0 ? `${streak}d streak` : `${logCount} logs`}
            </Link>
          </Button>
        ) : undefined
      }
    >
      {/* Offline drafts banner */}
      {offlineDrafts.length > 0 && (
        <div className="mb-4 rounded-2xl border border-warning/40 bg-warning-soft p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-warning-foreground">
              <WifiOff className="size-4 shrink-0" />
              <p className="text-sm font-semibold">
                {offlineDrafts.length} offline {offlineDrafts.length === 1 ? "draft" : "drafts"} waiting
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => { if(me?.id) syncOfflineDrafts(me.id); }}
              className="press rounded-xl text-xs"
            >
              Sync all
            </Button>
          </div>
          <ul className="mt-2 space-y-1">
            {offlineDrafts.map((d) => (
              <li key={d.id} className="text-xs text-muted-foreground truncate pl-6">
                • {d.title || "Untitled"} — {d.hours}h
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} className="w-full max-w-full min-w-0">
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-5 lg:items-start w-full max-w-full min-w-0">

          {/* ── Left column: main form ─────────────────────────────────────── */}
          <div className="lg:col-span-3 space-y-4 sm:space-y-5 w-full max-w-full min-w-0">


            {/* STEP 1 — Journey */}
            <BentoCard className={cn("p-3.5 sm:p-5 space-y-4 w-full max-w-full min-w-0", currentMobilePage !== 1 && "hidden sm:block")}>
              <FormSection step={1} total={totalSteps} title="Journey / Track" optional complete={!!journeyId}>
                <JourneySelector
                  value={journeyId}
                  onChange={(id, j) => setJourneyId(id)}
                  journeys={journeys}
                  selectedCategory={selectedCategory}
                  onCreateJourney={handleCreateJourney}
                  disabled={save.isPending}
                />
              </FormSection>
            </BentoCard>

            {/* STEP 2 — Title + Description */}
            <BentoCard className={cn("p-3.5 sm:p-5 space-y-4 w-full max-w-full min-w-0", currentMobilePage !== 1 && "hidden sm:block")}>
              <FormSection step={2} total={totalSteps} title="What did you do?" complete={!!title.trim()}>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="log-title" className="text-xs font-semibold">
                      Title <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="log-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={
                        selectedCategory?.slug === "learning"
                          ? "e.g. Completed ROS2 navigation tutorial"
                          : selectedCategory?.slug === "technical"
                          ? "e.g. Implemented PID controller for servo motor"
                          : selectedCategory?.slug === "experiment"
                          ? "e.g. Calibrated ultrasonic sensor at 3 distances"
                          : selectedCategory?.slug === "meeting"
                          ? "e.g. Sprint planning with team"
                          : "Short title for this activity…"
                      }
                      required
                      className="rounded-2xl text-sm w-full max-w-full"
                      disabled={save.isPending}
                    />
                  </div>

                  {/* Contextual fields — shown after title, based on category */}
                  {selectedCategory && (
                    <ContextualLogFields
                      category={selectedCategory}
                      value={contextualFields}
                      onChange={setContextualFields}
                    />
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="log-note" className="text-xs font-semibold">
                      Notes
                    </Label>
                    <Textarea
                      id="log-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Additional details, observations, or anything worth recording…"
                      rows={3}
                      className="rounded-2xl resize-y min-h-[72px] text-sm w-full max-w-full"
                      disabled={save.isPending}
                    />
                  </div>
                </div>
              </FormSection>
            </BentoCard>

            {/* STEP 3 — Evidence (photos, screenshots, links) */}
            <BentoCard className={cn("p-3.5 sm:p-5 space-y-4 w-full max-w-full min-w-0", currentMobilePage !== 2 && "hidden sm:block")}>
              <FormSection
                step={3}
                total={totalSteps}
                title="Evidence"
                complete={evidence.some((e) => e.type === "start_photo")}
              >
                <EvidenceUploader
                  value={evidence}
                  onChange={setEvidence}
                  category={selectedCategory}
                  requiresPhotos={selectedCategory?.requires_photos ?? false}
                />
              </FormSection>
            </BentoCard>
          </div>

          {/* ── Right column: meta + submit ───────────────────────────────── */}
          <div className="lg:col-span-2 space-y-4 w-full max-w-full min-w-0">

            {/* STEP 4 — Hours */}
            <BentoCard className={cn("p-3.5 sm:p-5 space-y-4 w-full max-w-full min-w-0", currentMobilePage !== 2 && "hidden sm:block")}>
              <FormSection step={4} total={totalSteps} title="Duration" complete={hours > 0}>
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2 mt-1">
                    {quickHours.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHours(h)}
                        disabled={save.isPending}
                        className={cn(
                          "press rounded-xl border px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold transition-all",
                          hours === h
                            ? "border-primary bg-primary-soft text-primary shadow-xs"
                            : "border-border hover:bg-accent",
                        )}
                      >
                        {h}h
                      </button>
                    ))}
                  </div>
                </div>
              </FormSection>
            </BentoCard>

            {/* STEP 5 — Location */}
            <BentoCard className={cn("p-3.5 sm:p-5 space-y-4 w-full max-w-full min-w-0", currentMobilePage !== 2 && "hidden sm:block")}>
              <FormSection step={5} total={totalSteps} title="Location" complete={!!matchedWorkspace || !!address || !!coords}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Auto-detected location</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void detectLocation()}
                      disabled={locating}
                      className="press rounded-xl h-7 px-2 text-xs gap-1"
                    >
                      {locating ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Crosshair className="size-3.5" />
                      )}
                      {locating ? "Detecting…" : "Refresh"}
                    </Button>
                  </div>

                  {matchedWorkspace && (
                    <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-soft px-3 py-2">
                      <ShieldCheck className="size-4 text-success shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-success">Verified workspace</p>
                        <p className="text-[11px] text-muted-foreground truncate">{matchedWorkspace.name}</p>
                      </div>
                    </div>
                  )}

                  {address ? (
                    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="size-3.5 shrink-0 mt-0.5 text-primary" />
                      <span className="leading-relaxed">{address}</span>
                    </p>
                  ) : coords ? (
                    <p className="text-xs text-muted-foreground">
                      {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">Location not yet detected.</p>
                  )}
                </div>
              </FormSection>
            </BentoCard>

            {/* STEP 6 — Team */}
            {myTeams.length > 0 && (
              <BentoCard className={cn("p-3.5 sm:p-5 space-y-4 w-full max-w-full min-w-0", currentMobilePage !== 3 && "hidden sm:block")}>
                <FormSection step={6} total={totalSteps} title="Team" optional complete={!!teamId}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Log under a team</span>
                      <button
                        type="button"
                        onClick={() => setShowTeamPicker((v) => !v)}
                        className="text-xs text-primary hover:underline press"
                      >
                        {teamId ? "Change" : "Select"}
                      </button>
                    </div>
                    {selectedTeam ? (
                      <div className="rounded-xl bg-primary-soft border border-primary/20 px-3 py-2">
                        <p className="text-xs font-semibold text-primary">{selectedTeam.name}</p>
                        {selectedTeam.mentor?.full_name && (
                          <p className="text-[11px] text-muted-foreground">
                            Mentor: {selectedTeam.mentor.full_name}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No team selected.</p>
                    )}
                    {showTeamPicker && (
                      <div className="space-y-1 rise rounded-2xl">
                        {myTeams.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => { setTeamId(t.id); setShowTeamPicker(false); }}
                            className={cn(
                              "press w-full rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all",
                              teamId === t.id
                                ? "border-primary bg-primary-soft text-primary"
                                : "border-border hover:bg-accent",
                            )}
                          >
                            {t.name}
                            {t.mentor?.full_name && (
                              <span className="ml-1.5 text-muted-foreground font-normal">
                                · {t.mentor.full_name}
                              </span>
                            )}
                          </button>
                        ))}
                        {teamId && (
                          <button
                            type="button"
                            onClick={() => { setTeamId(null); setShowTeamPicker(false); }}
                            className="press w-full rounded-xl border border-dashed border-border px-3 py-2 text-left text-xs text-muted-foreground hover:bg-accent"
                          >
                            × Clear team
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </FormSection>
              </BentoCard>
            )}

            {/* STEP 7 — What's Next */}
            <BentoCard className={cn("p-3.5 sm:p-5 space-y-4 w-full max-w-full min-w-0", currentMobilePage !== 3 && "hidden sm:block")}>
              <FormSection step={myTeams.length > 0 ? 7 : 6} total={totalSteps} title="What's next?" optional complete={!!whatNext.trim()}>
                <div className="space-y-3">
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    What do you plan to do in your next session? Keep your momentum going.
                  </p>
                  {showWhatNext ? (
                    <textarea
                      value={whatNext}
                      onChange={(e) => setWhatNext(e.target.value)}
                      placeholder="e.g. Implement the sensor fusion algorithm next session"
                      rows={2}
                      autoFocus
                      className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                      disabled={save.isPending}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowWhatNext(true)}
                      className="press w-full rounded-2xl border border-dashed border-border px-3 py-3 text-left text-xs text-muted-foreground hover:bg-accent/50 transition-colors"
                    >
                      <PenLine className="size-3.5 inline mr-1.5" />
                      Write your next step…
                    </button>
                  )}
                </div>
              </FormSection>
            </BentoCard>

            {/* Offline indicator */}
            {!isOnline && <OfflineIndicator state="offline" />}

            {/* Submit (Desktop Only) */}
            <div className="hidden sm:block space-y-2 pt-1">
              <Button
                type="submit"
                size="lg"
                disabled={save.isPending || !categoryId || !title.trim() || !evidence.some((e) => e.type === "start_photo") || hours === 0}
                className="press w-full rounded-2xl h-12 text-sm font-bold shadow-sm gap-2"
              >
                {save.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ArrowRight className="size-4" />
                )}
                {save.isPending ? "Submitting…" : "Submit for review"}
              </Button>
              {!categoryId && (
                <p className="text-center text-[11px] text-muted-foreground">
                  Select a category above to continue
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ── Mobile Navigation Bar (Inline so it doesn't block AppShell nav) ── */}
        <div className="mt-6 flex items-center justify-between gap-4 sm:hidden pb-10">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setCurrentMobilePage((p) => Math.max(1, p - 1))}
            disabled={currentMobilePage === 1 || save.isPending}
            className="press text-sm w-1/3"
          >
            Back
          </Button>

          {currentMobilePage < 3 ? (
            <Button
              type="button"
              onClick={() => {
                if (currentMobilePage === 1 && !title.trim()) { toast.error("Title is required"); return; }
                if (currentMobilePage === 2 && !evidence.some((e) => e.type === "start_photo")) { toast.error("Photo evidence is required"); return; }
                if (currentMobilePage === 2 && hours === 0) { toast.error("Duration is required"); return; }
                setCurrentMobilePage((p) => Math.min(3, p + 1));
              }}
              className="press w-2/3 rounded-2xl"
            >
              Next
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={save.isPending || !categoryId || !title.trim() || !evidence.some((e) => e.type === "start_photo") || hours === 0}
              className="press w-2/3 rounded-2xl gap-2 shadow-sm"
            >
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              Submit
            </Button>
          )}
        </div>

      </form>
    </AppShell>
  );
}
