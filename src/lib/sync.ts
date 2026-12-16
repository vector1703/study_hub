import { createEntry } from "./entries";
import { toast } from "sonner";
import { get, set } from "idb-keyval";

export type OfflineDraft = {
  id: string;
  title: string;
  categoryId: string;
  journeyId: string | null;
  note: string;
  hours: number;
  start_photo: File | null;
  end_photo: File | null;
  latitude: number | null;
  longitude: number | null;
  address?: string | null;
  capturedAt?: string;
  teamId?: string | null;
  whatNext: string | null;
  contextualFields: Record<string, string> | null;
  syncing?: boolean; // transient flag
};

const IDB_KEY = "docko_offline_drafts";

let migrationDone = false;

async function migrateLocalStorageToIdb() {
  if (typeof window === "undefined" || migrationDone) return;
  try {
    const legacyData = localStorage.getItem(IDB_KEY);
    if (legacyData) {
      const parsed = JSON.parse(legacyData);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const existing = (await get<OfflineDraft[]>(IDB_KEY)) || [];
        await set(IDB_KEY, [...existing, ...parsed]);
        localStorage.removeItem(IDB_KEY);
      }
    }
  } catch (e) {
    console.error("Failed to migrate legacy localStorage drafts to IDB", e);
  } finally {
    migrationDone = true;
  }
}

export async function getLocalDrafts(): Promise<OfflineDraft[]> {
  if (typeof window === "undefined") return [];
  await migrateLocalStorageToIdb();
  try {
    const data = await get<OfflineDraft[]>(IDB_KEY);
    return data || [];
  } catch {
    return [];
  }
}

export async function saveLocalDraft(draft: OfflineDraft) {
  if (typeof window === "undefined") return;
  try {
    const drafts = await getLocalDrafts();
    const idx = drafts.findIndex((d) => d.id === draft.id);
    if (idx >= 0) drafts[idx] = draft;
    else drafts.push(draft);
    await set(IDB_KEY, drafts);
    window.dispatchEvent(new Event("docko-drafts-changed"));
  } catch (e) {
    console.error("Failed to save draft to IDB:", e);
  }
}

export async function removeLocalDraft(id: string) {
  if (typeof window === "undefined") return;
  try {
    const drafts = (await getLocalDrafts()).filter((d) => d.id !== id);
    await set(IDB_KEY, drafts);
    window.dispatchEvent(new Event("docko-drafts-changed"));
  } catch (e) {
    console.error("Failed to remove draft from IDB:", e);
  }
}

let isSyncing = false;

export async function syncOfflineDrafts(userId: string) {
  if (isSyncing || typeof window === "undefined" || !navigator.onLine) return;
  
  const allDrafts = await getLocalDrafts();
  const drafts = allDrafts.filter((d) => !d.syncing);
  if (drafts.length === 0) return;

  isSyncing = true;
  let successCount = 0;

  for (const draft of drafts) {
    try {
      draft.syncing = true;
      await saveLocalDraft(draft);

      await createEntry(userId, {
        title: draft.title,
        categoryId: draft.categoryId,
        journeyId: draft.journeyId,
        teamId: draft.teamId ?? null,
        address: draft.address ?? null,
        capturedAt: draft.capturedAt ?? new Date().toISOString(),
        note: draft.note,
        hours: draft.hours,
        start_photo: draft.start_photo,
        end_photo: draft.end_photo,
        latitude: draft.latitude,
        longitude: draft.longitude,
        whatNext: draft.whatNext,
        contextualFields: draft.contextualFields,
        idempotencyKey: draft.id,
      });

      await removeLocalDraft(draft.id);
      successCount++;
    } catch (err: any) {
      console.error(`Failed to sync draft ${draft.id}:`, err);
      draft.syncing = false;
      await saveLocalDraft(draft);
    }
  }

  isSyncing = false;
  if (successCount > 0) {
    toast.success(`Synced ${successCount} offline draft${successCount === 1 ? "" : "s"}!`);
    window.dispatchEvent(new Event("docko-sync-complete"));
  }
}
