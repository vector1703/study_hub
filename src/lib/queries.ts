import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import {
  DEV_JOURNEYS,
  DEV_STUDENT_ENTRIES,
  getDevMe,
  isDevModeActive,
} from "./dev-mode";
import { getDeletedJourneyIds } from "./journeys";
import type { AppRole, Entry, Journey, LogCategory } from "./docko";
import { getDownloadUrls } from "./storage.functions";

export type Me = {
  id: string;
  email: string | null;
  fullName: string;
  avatarUrl: string | null;
  headline: string | null;
  institution: string | null;
  institutionId: string | null;
  institutionVerified: boolean;
  course: string | null;
  department: string | null;
  phone: string | null;
  position: string | null;
  hasChangedName: boolean;
  roles: AppRole[];
};

export const meQuery = queryOptions({
  queryKey: ["me"],
  staleTime: 5_000,
  queryFn: async (): Promise<Me | null> => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (user) {
        const [{ data: profile }, { data: roles }] = await Promise.all([
          supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
          supabase.from("user_roles").select("role").eq("user_id", user.id),
        ]);

        return {
          id: user.id,
          email: user.email ?? null,
          fullName: profile?.full_name ?? user.email?.split("@")[0] ?? "Member",
          avatarUrl: profile?.avatar_url ?? null,
          headline: profile?.headline ?? null,
          institution: profile?.institution ?? null,
          institutionId: profile?.institution_id ?? null,
          institutionVerified: profile?.institution_verified ?? false,
          course: profile?.course ?? null,
          department: profile?.department ?? null,
          phone: profile?.phone ?? null,
          position: profile?.position ?? null,
          hasChangedName: profile?.has_changed_name ?? false,
          roles: ((roles ?? []).map((r) => r.role) as AppRole[]) ?? [],
        };
      }
    } catch {
      // Fall through to dev mode fallback
    }

    if (isDevModeActive()) {
      return getDevMe();
    }
    return null;
  },
});

export const myEntriesQuery = queryOptions({
  queryKey: ["entries", "mine"],
  queryFn: async (): Promise<Entry[]> => {
    const localCustom: Entry[] = [];
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("docko_custom_entries");
        if (stored) localCustom.push(...JSON.parse(stored));
      } catch {
        // ignore
      }
    }

    try {
      const { data, error } = await supabase
        .from("entries")
        .select("*, category_ref:categories(*)")
        .order("captured_at", { ascending: false });
      if (!error && data) {
        // Merge Supabase entries with local custom entries, avoiding duplicates
        const normalized = data.map((d: any) => ({
          ...d,
          what_next: d.what_next ?? d.next_step ?? null,
        }));
        const ids = new Set(normalized.map((d: any) => d.id));
        const extra = localCustom.filter((e) => !ids.has(e.id));
        return [...extra, ...(normalized as unknown as Entry[])];
      }
    } catch {
      // Fall through
    }

    if (isDevModeActive()) {
      const ids = new Set(DEV_STUDENT_ENTRIES.map((d) => d.id));
      const extra = localCustom.filter((e) => !ids.has(e.id));
      return [...extra, ...DEV_STUDENT_ENTRIES];
    }
    return localCustom;
  },
});

/** All active log categories ordered by display_order */
export const categoriesQuery = queryOptions({
  queryKey: ["log_categories"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<LogCategory[]> => {
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    if (error) throw error;
    return (data ?? []).map(c => ({
      ...c,
      requires_photos: c.evidence_rule === "required" || c.evidence_rule === "start_end"
    })) as LogCategory[];
  },
});

/** All journeys owned by the current user */
export const myJourneysQuery = queryOptions({
  queryKey: ["journeys", "mine"],
  queryFn: async (): Promise<Journey[]> => {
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
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data, error } = await supabase
          .from("journeys")
          .select("*, category:categories(*), milestones:journey_milestones(*)")
          .eq("owner_id", user.id)
          .order("updated_at", { ascending: false });

        if (!error && data) {
          const normalized = data.map((d: any) => ({
            ...d,
            what_next: d.what_next ?? d.next_step ?? null,
          }));
          const ids = new Set(normalized.map((d: any) => d.id));
          const extra = localCustom.filter((j) => !ids.has(j.id));
          const combined = [...extra, ...(normalized as unknown as Journey[])];
          return combined.filter((j) => !deletedIds.has(j.id));
        }
      }
    } catch {
      // Fall through
    }

    if (isDevModeActive()) {
      const customIds = new Set(localCustom.map((j) => j.id));
      const remainingDev = DEV_JOURNEYS.filter((j) => !customIds.has(j.id));
      const combined = [...localCustom, ...remainingDev];
      return combined.filter((j) => !deletedIds.has(j.id));
    }

    return localCustom.filter((j) => !deletedIds.has(j.id));
  },
});

/** Entries belonging to a specific journey */
export function journeyEntriesQuery(journeyId: string) {
  return queryOptions({
    queryKey: ["entries", "journey", journeyId],
    enabled: !!journeyId,
    queryFn: async (): Promise<Entry[]> => {
      const localCustom: Entry[] = [];
      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("docko_custom_entries");
          if (stored) {
            const list: Entry[] = JSON.parse(stored);
            localCustom.push(...list.filter((e) => e.journey_id === journeyId));
          }
        } catch {
          // ignore
        }
      }

      try {
        const { data, error } = await supabase
          .from("entries")
          .select("*, category_ref:categories(*)")
          .eq("journey_id", journeyId)
          .order("captured_at", { ascending: false });

        if (!error && data) {
          const normalized = data.map((d: any) => ({
            ...d,
            what_next: d.what_next ?? d.next_step ?? null,
          }));
          const ids = new Set(normalized.map((d: any) => d.id));
          const extra = localCustom.filter((e) => !ids.has(e.id));
          return [...extra, ...(normalized as unknown as Entry[])];
        }
      } catch {
        // Fall through
      }

      if (isDevModeActive()) {
        const devMatching = DEV_STUDENT_ENTRIES.filter(
          (e) => e.journey_id === journeyId,
        );
        const ids = new Set(devMatching.map((e) => e.id));
        const extra = localCustom.filter((e) => !ids.has(e.id));
        return [...extra, ...devMatching];
      }

      return localCustom;
    },
  });
}

/** Single journey with joined category and milestones */
export function journeyDetailQuery(journeyId: string) {
  return queryOptions({
    queryKey: ["journey", journeyId],
    enabled: !!journeyId,
    queryFn: async (): Promise<Journey | null> => {
      if (getDeletedJourneyIds().has(journeyId)) return null;

      // 1. Check Supabase for real persisted data
      try {
        const { data, error } = await supabase
          .from("journeys")
          .select("*, category:categories(*), milestones:journey_milestones(*)")
          .eq("id", journeyId)
          .maybeSingle();

        if (!error && data) {
          const rawMilestones = (data as any).milestones ?? [];
          const normalizedMilestones = rawMilestones.map((m: any) => ({
            ...m,
            is_completed: Boolean(m.is_completed || m.completed_at),
          }));
          return {
            ...(data as unknown as Journey),
            what_next: (data as any).what_next ?? (data as any).next_step ?? null,
            milestones: normalizedMilestones,
          };
        }
      } catch {
        // Fall through
      }

      // 2. Check localStorage for local custom journeys
      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("docko_custom_journeys");
          if (stored) {
            const list: Journey[] = JSON.parse(stored);
            const found = list.find((j) => j.id === journeyId);
            if (found) return found;
          }
        } catch {
          // ignore
        }
      }

      // 3. Fall back to static dev mock journey
      if (isDevModeActive()) {
        const devFound = DEV_JOURNEYS.find((j) => j.id === journeyId);
        if (devFound) return devFound;
      }

      return null;
    },
  });
}

export type QueueEntry = Entry & {
  student: {
    full_name: string;
    avatar_url: string | null;
    course: string | null;
  } | null;
};

export const reviewQueueQuery = queryOptions({
  queryKey: ["entries", "queue"],
  queryFn: async (): Promise<QueueEntry[]> => {
    try {
      const { data, error } = await supabase
        .from("entries")
        .select(
          "*, student:profiles!entries_student_profile_fkey (full_name, avatar_url, course)",
        )
        .order("captured_at", { ascending: false })
        .limit(200);
      if (!error && data) {
        return data as unknown as QueueEntry[];
      }
    } catch {
      // Fall through
    }

    if (isDevModeActive()) {
      // return DEV_QUEUE_ENTRIES;
    }
    return [];
  },
});

export const teamsQuery = queryOptions({
  queryKey: ["teams"],
  queryFn: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
      .from("teams")
      .select(
        "*, team_members (id, student_id, profile:profiles!team_members_student_profile_fkey (full_name, avatar_url))",
      )
      .eq("mentor_id", user.id)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
});

export const systemSettingsQuery = queryOptions({
  queryKey: ["system_settings"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("system_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;
    return (
      data ?? {
        show_admin_email_on_waiting: true,
        admin_contact_email: "support@docko.edu",
      }
    );
  },
});

export const peopleQuery = queryOptions({
  queryKey: ["people"],
  staleTime: 60_000,
  queryFn: async () => {
    const [{ data: profiles, error }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").order("full_name"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    if (error) throw error;
    return (profiles ?? []).map((p) => ({
      ...p,
      roles: (roles ?? [])
        .filter((r) => r.user_id === p.id)
        .map((r) => r.role as AppRole),
    }));
  },
});

export const myNudgesQuery = queryOptions({
  queryKey: ["nudges"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("nudges")
      .select("*, sender:profiles!nudges_sender_profile_fkey (full_name)")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw error;
    return data ?? [];
  },
});

export function globalUnreadCountQuery(userId: string | undefined) {
  return queryOptions({
    queryKey: ["global_unread_count", userId],
    queryFn: async () => {
      if (!userId) return 0;
      const { count, error } = await supabase
        .from("direct_messages")
        .select("*", { count: "exact", head: true })
        .eq("receiver_id", userId)
        .is("read_at", null);
      if (error) return 0;
      return count ?? 0;
    },
    enabled: !!userId,
    refetchInterval: 10000,
  });
}

export function commentsQuery(entryId: string) {
  return queryOptions({
    queryKey: ["comments", entryId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entry_comments")
        .select(
          "*, author:profiles!entry_comments_author_profile_fkey (full_name, avatar_url)",
        )
        .eq("entry_id", entryId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

const SAMPLE_PHOTO_MAP: Record<string, string> = {
  "samples/actuator-test.jpg":
    "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80",
  "samples/emg-graph.jpg":
    "https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=800&auto=format&fit=crop&q=80",
  "samples/carbon-socket.jpg":
    "https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=800&auto=format&fit=crop&q=80",
  "samples/battery-test.jpg":
    "https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?w=800&auto=format&fit=crop&q=80",
  "samples/circuit-board.jpg":
    "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80",
};

/** Signed URLs for private log photos, cached per path set. */
export function photoUrlsQuery(paths: string[]) {
  const unique = [...new Set(paths.filter(Boolean))].sort();
  return queryOptions({
    queryKey: ["photo-urls", unique],
    enabled: unique.length > 0,
    staleTime: 45 * 60 * 1000,
    queryFn: async (): Promise<Record<string, string>> => {
      if (unique.length === 0) return {};
      const map: Record<string, string> = {};

      // 1. Check local photo cache first (for uploaded user photos)
      if (typeof window !== "undefined") {
        for (const p of unique) {
          try {
            const cached = localStorage.getItem(`docko_photo_${p}`);
            if (cached) map[p] = cached;
          } catch {
            // ignore
          }
        }
      }

      // 2. Check sample photos
      for (const p of unique) {
        if (!map[p] && SAMPLE_PHOTO_MAP[p]) {
          map[p] = SAMPLE_PHOTO_MAP[p];
        }
      }

      const nonCachedPaths = unique.filter((p) => !map[p]);
      if (nonCachedPaths.length > 0) {
        try {
          const urls = await getDownloadUrls({
            data: { paths: nonCachedPaths },
          });
          Object.assign(map, urls);
        } catch (error) {
          console.error("Storage fetch error:", error);
          // Ignore storage fetch error in dev mode
        }
      }

      return map;
    },
  });
}

export const myTeamsQuery = queryOptions({
  queryKey: ["teams", "mine"],
  queryFn: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    // Fetch team_members for this user, expanding the team and mentor profile
    const { data, error } = await supabase
      .from("team_members")
      .select(
        "id, team:teams!inner(*, mentor:profiles!teams_mentor_profile_fkey(full_name, avatar_url))",
      )
      .eq("student_id", user.id);

    if (error) throw error;
    // Extract just the teams
    return (data ?? []).map((m: any) => m.team).filter(Boolean);
  },
});

export function publicProfileQuery(handle: string) {
  return queryOptions({
    queryKey: ["public_profile", handle],
    queryFn: async () => {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("username", handle)
        .maybeSingle();

      if (error || !profile) return { profile: null, entries: [] };

      const { data: entries } = await supabase
        .from("entries")
        .select("*")
        .eq("student_id", profile.id)
        .eq("status", "verified")
        .order("captured_at", { ascending: false });

      return { profile, entries: entries ?? [] };
    },
  });
}

/** Fetch all approved institutions for dropdowns */
export const institutionsQuery = queryOptions({
  queryKey: ["institutions"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("institutions")
      .select("id, name, domain")
      .eq("status", "approved")
      .order("name");
    if (error) throw error;
    return data ?? [];
  },
});

/** Entries visible to this institution (entries by institution-verified members) */
export function institutionEntriesQuery(institutionId: string | null) {
  return queryOptions({
    queryKey: ["institution", "entries", institutionId],
    enabled: !!institutionId,
    queryFn: async () => {
      if (!institutionId) return [];
      // Get all verified members of this institution
      const { data: members, error: mErr } = await supabase
        .from("profiles")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("institution_verified", true);
      if (mErr) throw mErr;
      if (!members || members.length === 0) return [];
      const memberIds = members.map((m) => m.id);
      const { data, error } = await supabase
        .from("entries")
        .select(
          "*, student:profiles!entries_student_profile_fkey(full_name, avatar_url, course)",
        )
        .in("student_id", memberIds)
        .order("captured_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Teams where the mentor is a verified member of this institution */
export function institutionTeamsQuery(institutionId: string | null) {
  return queryOptions({
    queryKey: ["institution", "teams", institutionId],
    enabled: !!institutionId,
    queryFn: async () => {
      if (!institutionId) return [];
      // Get all verified mentors of this institution
      const { data: mentors, error: mErr } = await supabase
        .from("profiles")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("institution_verified", true);
      if (mErr) throw mErr;
      if (!mentors || mentors.length === 0) return [];
      const mentorIds = mentors.map((m) => m.id);
      const { data, error } = await supabase
        .from("teams")
        .select(
          "*, mentor:profiles!teams_mentor_profile_fkey(full_name, avatar_url), team_members(id, student_id, profile:profiles!team_members_student_profile_fkey(full_name, avatar_url))",
        )
        .in("mentor_id", mentorIds)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}
export function entryQuery(id: string) {
  return queryOptions({
    queryKey: ["entry", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entries")
        .select(
          "*, student:profiles!entries_student_profile_fkey(full_name, avatar_url, course)",
        )
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type NotifPrefs = {
  sound: boolean;
  vibration: boolean;
  dnd: boolean;
  mentorUpdates: boolean;
  teamUpdates: boolean;
};

export const myNotificationPrefsQuery = (userId?: string) => queryOptions({
  queryKey: ["notif_prefs", userId],
  enabled: !!userId,
  staleTime: 5_000,
  queryFn: async (): Promise<NotifPrefs> => {
    const defaultPrefs = { sound: true, vibration: true, dnd: false, mentorUpdates: true, teamUpdates: true };
    if (isDevModeActive()) return defaultPrefs;
    if (!userId) return defaultPrefs;
    
    try {
      const { data, error } = await supabase
        .from("user_notification_preferences")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) throw error;
      if (!data) return defaultPrefs;
      
      return {
        sound: data.sound,
        vibration: data.vibration,
        dnd: data.dnd,
        mentorUpdates: data.mentor_updates,
        teamUpdates: data.team_updates,
      };
    } catch {
      return defaultPrefs;
    }
  },
});
