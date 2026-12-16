import { supabase } from "@/integrations/supabase/client";
import type { Journey, JourneyMilestone, JourneyStatus, JourneyType } from "./docko";
import { isDevModeActive, DEV_JOURNEYS } from "./dev-mode";

export type NewJourneyInput = {
  name: string;
  description?: string | null;
  type: JourneyType;
  categoryId?: string | null;
  teamId?: string | null;
  milestones?: string[];
  whatNext?: string | null;
};

export type UpdateJourneyInput = {
  name?: string;
  description?: string | null;
  type?: JourneyType;
  status?: JourneyStatus;
  category_id?: string | null;
  what_next?: string | null;
  completed_at?: string | null;
};

const DELETED_JOURNEYS_KEY = "docko_deleted_journeys";

export function getDeletedJourneyIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(DELETED_JOURNEYS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function markJourneyDeleted(id: string): void {
  if (typeof window === "undefined") return;
  try {
    const set = getDeletedJourneyIds();
    set.add(id);
    localStorage.setItem(DELETED_JOURNEYS_KEY, JSON.stringify([...set]));
  } catch {
    // ignore
  }
}

export async function createJourney(
  userId: string,
  input: NewJourneyInput,
): Promise<Journey> {
  const journeyId = crypto.randomUUID();
  const now = new Date().toISOString();

  // Check if there is an active Supabase user session
  let authUserId: string | null = null;
  try {
    const { data: authData } = await supabase.auth.getUser();
    authUserId = authData?.user?.id ?? null;
  } catch {
    // ignore
  }

  // To satisfy Supabase RLS (WITH CHECK (owner_id = auth.uid())),
  // owner_id must match the authenticated user's ID when a session is active.
  const effectiveOwnerId = authUserId || userId;

  const initialMilestones: JourneyMilestone[] = (input.milestones ?? [])
    .filter((m) => m && m.trim().length > 0)
    .map((m) => ({
      id: crypto.randomUUID(),
      journey_id: journeyId,
      title: m.trim(),
      is_completed: false,
      target_date: null,
      completed_at: null,
      created_at: now,
      updated_at: now,
    }));

  const newJourneyRecord: Journey = {
    id: journeyId,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    type: input.type,
    owner_id: effectiveOwnerId,
    category_id: input.categoryId ?? null,
    team_id: input.teamId ?? null,
    status: "active",
    what_next: input.whatNext?.trim() || null,
    started_at: now,
    completed_at: null,
    created_at: now,
    updated_at: now,
    milestones: initialMilestones,
  };

  // Always save to localStorage so custom journeys persist in dev mode & offline
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_journeys");
      const existing: Journey[] = stored ? JSON.parse(stored) : [];
      localStorage.setItem(
        "docko_custom_journeys",
        JSON.stringify([newJourneyRecord, ...existing.filter((j) => j.id !== journeyId)]),
      );
    } catch {
      // ignore
    }
  }

  // If user has a real Supabase session, sync to Supabase database
  if (authUserId) {
    try {
      const { data, error } = await supabase
        .from("journeys")
        .insert({
          id: journeyId,
          name: input.name.trim(),
          description: input.description?.trim() || null,
          type: input.type,
          owner_id: authUserId,
          category_id: input.categoryId ?? null,
          team_id: input.teamId ?? null,
          status: "active",
          next_step: input.whatNext?.trim() || null,
        })
        .select("*, category:categories(*)")
        .single();

      if (initialMilestones.length > 0) {
        try {
          await supabase.from("journey_milestones").insert(
            initialMilestones.map((m) => ({
              id: m.id,
              journey_id: journeyId,
              title: m.title,
              is_completed: false,
            }))
          );
        } catch {
          // ignore
        }
      }

      if (error) {
        console.warn("Supabase insert journey warning:", error);
        if (!isDevModeActive()) {
          throw new Error(`Failed to create journey: ${error.message}`);
        }
      } else if (data) {
        return {
          ...(data as unknown as Journey),
          what_next: (data as any).what_next ?? (data as any).next_step ?? null,
        };
      }
    } catch (err: any) {
      if (!isDevModeActive()) {
        throw err;
      }
      console.warn("Dev mode journey save fallback to local store:", err);
    }
  }

  return newJourneyRecord;
}

export async function updateJourney(
  journeyId: string,
  patch: UpdateJourneyInput,
): Promise<void> {
  // Update local storage
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_journeys");
      let list: Journey[] = stored ? JSON.parse(stored) : [];
      const idx = list.findIndex((j) => j.id === journeyId);
      if (idx >= 0) {
        list[idx] = {
          ...list[idx],
          ...patch,
          updated_at: new Date().toISOString(),
        };
      } else {
        const devFound = DEV_JOURNEYS.find((j) => j.id === journeyId);
        if (devFound) {
          list.push({
            ...devFound,
            ...patch,
            updated_at: new Date().toISOString(),
          });
        }
      }
      localStorage.setItem("docko_custom_journeys", JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(journeyId);
    if (isUuid) {
      let authUserId = null;
      try {
        const { data: authData } = await supabase.auth.getUser();
        authUserId = authData?.user?.id ?? null;
      } catch {}

      const dbPatch: any = { ...patch };
      if ("what_next" in patch) {
        dbPatch.next_step = patch.what_next;
        delete dbPatch.what_next;
      }

      // Check if journey exists in Supabase
      const { data: existingJ } = await supabase
        .from("journeys")
        .select("id")
        .eq("id", journeyId)
        .maybeSingle();

      const devFound = DEV_JOURNEYS.find((j) => j.id === journeyId);

      if (!existingJ && devFound) {
        // Clone dev mock journey into Supabase
        await supabase.from("journeys").insert({
          id: journeyId,
          name: devFound.name,
          description: devFound.description || null,
          type: devFound.type || "learning",
          status: devFound.status || "active",
          owner_id: authUserId || devFound.owner_id || "00000000-0000-0000-0000-000000000001",
          next_step: patch.what_next ?? devFound.what_next ?? null,
        } as any);
      } else {
        const { error } = await supabase
          .from("journeys")
          .update(dbPatch)
          .eq("id", journeyId);

        if (error && !isDevModeActive()) {
          throw new Error(`Failed to update journey: ${error.message}`);
        }
      }
    }
  } catch (err: any) {
    if (!isDevModeActive()) throw err;
  }
}

export async function deleteJourney(journeyId: string): Promise<void> {
  // 1. Mark as deleted in local set so it never appears again (even if in mock data)
  markJourneyDeleted(journeyId);

  // 2. Remove from custom journeys in localStorage
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_journeys");
      if (stored) {
        const list: Journey[] = JSON.parse(stored);
        localStorage.setItem(
          "docko_custom_journeys",
          JSON.stringify(list.filter((j) => j.id !== journeyId)),
        );
      }

      // Unlink any custom entries associated with this journey
      const storedEntries = localStorage.getItem("docko_custom_entries");
      if (storedEntries) {
        const entriesList = JSON.parse(storedEntries);
        const updatedEntries = entriesList.map((e: any) =>
          e.journey_id === journeyId ? { ...e, journey_id: null } : e,
        );
        localStorage.setItem("docko_custom_entries", JSON.stringify(updatedEntries));
      }
    } catch {
      // ignore
    }
  }

  // 3. Delete from Supabase if authenticated
  try {
    const { data: authData } = await supabase.auth.getUser();
    if (authData?.user) {
      const { error } = await supabase
        .from("journeys")
        .delete()
        .eq("id", journeyId);

      if (error && !isDevModeActive()) {
        throw new Error(`Failed to delete journey: ${error.message}`);
      }
    }
  } catch (err: any) {
    if (!isDevModeActive()) throw err;
  }
}

export async function addJourneyMilestone(
  journeyId: string,
  title: string,
): Promise<JourneyMilestone> {
  const milestoneId = crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanTitle = title.trim();

  const newMilestone: JourneyMilestone = {
    id: milestoneId,
    journey_id: journeyId,
    title: cleanTitle,
    is_completed: false,
    created_at: now,
    updated_at: now,
  };

  // 1. Update in-memory DEV_JOURNEYS if applicable
  const devFound = DEV_JOURNEYS.find((j) => j.id === journeyId);
  if (devFound) {
    devFound.milestones = [...(devFound.milestones ?? []), newMilestone];
  }

  // 2. Persist to localStorage (docko_custom_journeys)
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_journeys");
      const list: Journey[] = stored ? JSON.parse(stored) : [];
      let journey = list.find((j) => j.id === journeyId);
      if (journey) {
        journey.milestones = [...(journey.milestones ?? []), newMilestone];
      } else if (devFound) {
        journey = {
          ...devFound,
          milestones: [...(devFound.milestones ?? []), newMilestone],
        };
        list.push(journey);
      } else {
        list.push({
          id: journeyId,
          name: "Journey",
          type: "learning",
          status: "active",
          owner_id: "local",
          milestones: [newMilestone],
          started_at: now,
          created_at: now,
          updated_at: now,
        } as Journey);
      }
      localStorage.setItem("docko_custom_journeys", JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  // 3. Persist to Supabase Database table public.journey_milestones
  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(journeyId);
    if (isUuid) {
      // Ensure the parent journey row exists in Supabase so foreign key doesn't fail
      const { data: existingJ } = await supabase
        .from("journeys")
        .select("id")
        .eq("id", journeyId)
        .maybeSingle();

      if (!existingJ) {
        let authUserId = null;
        try {
          const { data } = await supabase.auth.getUser();
          authUserId = data?.user?.id ?? null;
        } catch {}

        await supabase.from("journeys").insert({
          id: journeyId,
          name: devFound?.name || "Journey",
          description: devFound?.description || null,
          type: devFound?.type || "learning",
          status: "active",
          owner_id: authUserId || devFound?.owner_id || "00000000-0000-0000-0000-000000000001",
        });
      }

      const { data, error } = await supabase
        .from("journey_milestones")
        .insert({
          id: milestoneId,
          journey_id: journeyId,
          title: cleanTitle,
          is_completed: false,
          completed_at: null,
        })
        .select()
        .single();

      if (!error && data) {
        return {
          id: data.id,
          journey_id: data.journey_id,
          title: data.title,
          is_completed: Boolean(data.is_completed || data.completed_at),
          created_at: data.created_at,
          updated_at: data.updated_at,
        };
      } else if (error) {
        console.warn("Supabase milestone insert warning:", error);
      }
    }
  } catch (err) {
    console.warn("Supabase milestone insert error:", err);
  }

  return newMilestone;
}

export async function toggleJourneyMilestone(
  journeyId: string,
  milestoneId: string,
  completed: boolean,
): Promise<void> {
  // 1. Update in-memory DEV_JOURNEYS
  const devFound = DEV_JOURNEYS.find((j) => j.id === journeyId);
  if (devFound && devFound.milestones) {
    const m = devFound.milestones.find((x) => x.id === milestoneId);
    if (m) m.is_completed = completed;
  }

  // 2. Update localStorage
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_journeys");
      const list: Journey[] = stored ? JSON.parse(stored) : [];
      let journey = list.find((j) => j.id === journeyId);
      if (!journey && devFound) {
        journey = { ...devFound };
        list.push(journey);
      }
      if (journey && journey.milestones) {
        const m = journey.milestones.find((x) => x.id === milestoneId);
        if (m) m.is_completed = completed;
        localStorage.setItem("docko_custom_journeys", JSON.stringify(list));
      }
    } catch {
      // ignore
    }
  }

  // 3. Update Supabase
  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(milestoneId);
    if (isUuid) {
      await supabase
        .from("journey_milestones")
        .update({
          is_completed: completed,
          completed_at: completed ? new Date().toISOString() : null,
        })
        .eq("id", milestoneId);
    }
  } catch (err) {
    console.warn("Supabase toggle milestone warning:", err);
  }
}

export async function deleteJourneyMilestone(
  journeyId: string,
  milestoneId: string,
): Promise<void> {
  // 1. Update in-memory DEV_JOURNEYS
  const devFound = DEV_JOURNEYS.find((j) => j.id === journeyId);
  if (devFound && devFound.milestones) {
    devFound.milestones = devFound.milestones.filter((x) => x.id !== milestoneId);
  }

  // 2. Update localStorage
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_journeys");
      const list: Journey[] = stored ? JSON.parse(stored) : [];
      let journey = list.find((j) => j.id === journeyId);
      if (!journey && devFound) {
        journey = { ...devFound };
        list.push(journey);
      }
      if (journey && journey.milestones) {
        journey.milestones = journey.milestones.filter((x) => x.id !== milestoneId);
        localStorage.setItem("docko_custom_journeys", JSON.stringify(list));
      }
    } catch {
      // ignore
    }
  }

  // 3. Delete from Supabase
  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(milestoneId);
    if (isUuid) {
      await supabase
        .from("journey_milestones")
        .delete()
        .eq("id", milestoneId);
    }
  } catch (err) {
    console.warn("Supabase delete milestone warning:", err);
  }
}

export async function getMyJourneys(userId: string): Promise<Journey[]> {
  const deletedIds = getDeletedJourneyIds();
  const localCustom: Journey[] = [];
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_journeys");
      if (stored) localCustom.push(...JSON.parse(stored));
    } catch {
      // ignore
    }
  }

  try {
    const { data: authData } = await supabase.auth.getUser();
    const effectiveId = authData?.user?.id ?? userId;
    const { data, error } = await supabase
      .from("journeys")
      .select("*, category:categories(*)")
      .eq("owner_id", effectiveId)
      .order("updated_at", { ascending: false });

    if (!error && data) {
      const ids = new Set(data.map((d: any) => d.id));
      const extra = localCustom.filter((j) => !ids.has(j.id));
      const all = [...extra, ...(data as unknown as Journey[])];
      return all.filter((j) => !deletedIds.has(j.id));
    }
  } catch {
    // Fall through
  }

  return localCustom.filter((j) => !deletedIds.has(j.id));
}

export async function getJourneyWithStats(
  journeyId: string,
): Promise<(Journey & { log_count: number; total_hours: number; active_days: number; latest_log_at: string | null }) | null> {
  if (getDeletedJourneyIds().has(journeyId)) return null;

  let localJourney: Journey | null = null;
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_journeys");
      if (stored) {
        const list: Journey[] = JSON.parse(stored);
        localJourney = list.find((j) => j.id === journeyId) || null;
      }
    } catch {
      // ignore
    }
  }

  try {
    const [{ data: journey, error: jErr }, { data: stats, error: sErr }] =
      await Promise.all([
        supabase
          .from("journeys")
          .select("*, category:categories(*)")
          .eq("id", journeyId)
          .maybeSingle(),
        supabase.rpc("get_journey_stats", { _journey_id: journeyId }),
      ]);

    if (!jErr && journey) {
      const s = (Array.isArray(stats) ? stats[0] : stats) as any;
      return {
        ...(journey as unknown as Journey),
        log_count: Number(s?.log_count ?? 0),
        total_hours: Number(s?.total_hours ?? 0),
        active_days: Number(s?.active_days ?? 0),
        latest_log_at: s?.latest_log_at ?? null,
      };
    }
  } catch {
    // Fall through to local fallback
  }

  if (localJourney) {
    return {
      ...localJourney,
      log_count: 0,
      total_hours: 0,
      active_days: 0,
      latest_log_at: null,
    };
  }

  return null;
}

/**
 * Calculate journey progress percentage based on log count, status, milestones, and target activities.
 *
 * How it reaches 100%:
 * 1. Status is "completed" -> always 100%
 * 2. Milestones: if milestones exist, completing all milestones -> 100% (e.g. 2/4 = 50%, 4/4 = 100%)
 * 3. Target activities: if target is set, logging target count -> 100%
 * 4. Default: each logged entry gives 10% (10 logs = 100%)
 */
export function journeyProgressPercent(
  logCount: number,
  status: JourneyStatus,
  milestones?: { is_completed: boolean }[] | null,
  targetActivities?: number | null,
): number {
  if (status === "completed") return 100;

  if (milestones && milestones.length > 0) {
    const completedCount = milestones.filter((m) => m.is_completed).length;
    if (completedCount === milestones.length) return 100;
    return Math.round((completedCount / milestones.length) * 100);
  }

  if (targetActivities && targetActivities > 0) {
    const pct = Math.round((logCount / targetActivities) * 100);
    return Math.min(pct, 100);
  }

  if (logCount === 0) return 0;
  return Math.min(logCount * 10, 100);
}
