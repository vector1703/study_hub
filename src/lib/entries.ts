import { supabase } from "@/integrations/supabase/client";
import type { EntryStatus } from "./docko";
import { getUploadUrl } from "./storage.functions";
import imageCompression from "browser-image-compression";
import { updateJourney } from "./journeys";

export type NewEntryInput = {
  title: string;
  category?: string | null;         // legacy text (for backward compat)
  categoryId: string;               // FK to categories (REQUIRED)
  journeyId?: string | null;        // FK to journeys
  note: string;
  hours: number;
  teamId: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  capturedAt: string;
  start_photo: File | null;
  end_photo: File | null;
  whatNext?: string | null;
  contextualFields?: Record<string, string> | null;
  idempotencyKey?: string;
};

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result === "string") resolve(e.target.result);
      else reject(new Error("Failed to read file"));
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Uploads the log photo to the private bucket and returns its storage path, with local cache fallback. */
export async function uploadEntryPhoto(
  userId: string,
  file: File,
): Promise<string> {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;

  let fileToUpload = file;
  try {
    fileToUpload = (await imageCompression(file, {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 1280,
      useWebWorker: true,
      initialQuality: 0.8,
    })) as File;
  } catch (err) {
    console.error("Image compression failed, using original:", err);
  }

  // Cache photo data URL in local storage for instant offline / dev-mode display
  try {
    const dataUrl = await fileToDataUrl(fileToUpload);
    if (typeof window !== "undefined") {
      localStorage.setItem(`docko_photo_${path}`, dataUrl);
    }
  } catch {
    // ignore
  }

  try {
    const { url } = await getUploadUrl({
      data: { path, contentType: fileToUpload.type || "image/jpeg" },
    });
    const response = await fetch(url, {
      method: "PUT",
      body: fileToUpload,
      headers: {
        "Content-Type": fileToUpload.type || "image/jpeg",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("R2 photo upload error:", text);
      throw new Error(`Failed to upload to R2: ${response.statusText}`);
    }
  } catch (err) {
    console.error("Storage upload failed:", err);
    throw err;
  }

  return path;
}

export async function createEntry(userId: string, input: NewEntryInput) {
  const startPhotoPath = input.start_photo
    ? await uploadEntryPhoto(userId, input.start_photo)
    : null;
  const endPhotoPath = input.end_photo
    ? await uploadEntryPhoto(userId, input.end_photo)
    : null;
  if (!input.categoryId) {
    throw new Error("Category is required to create a log entry.");
  }

  const entryId = crypto.randomUUID();

  const newEntryRecord = {
    id: entryId,
    student_id: userId,
    team_id: input.teamId,
    title: input.title,
    category: input.category ?? null,
    category_id: input.categoryId,
    journey_id: input.journeyId ?? null,
    note: input.note || null,
    hours: input.hours,
    latitude: input.latitude,
    longitude: input.longitude,
    address: input.address,
    captured_at: input.capturedAt,
    start_photo_path: startPhotoPath,
    end_photo_path: endPhotoPath,
    what_next: input.whatNext ?? null,
    contextual_fields: input.contextualFields ?? null,
    status: "pending" as const,
    review_note: null,
    reviewed_at: null,
    reviewed_by: null,
  };

  // Save to local custom entries store so it persists in dev mode
  try {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("docko_custom_entries");
      const existing = stored ? JSON.parse(stored) : [];
      localStorage.setItem(
        "docko_custom_entries",
        JSON.stringify([newEntryRecord, ...existing]),
      );
    }
  } catch {
    // ignore
  }

  try {
    const { data, error } = await supabase
      .from("entries")
      .insert({
        id: entryId,
        student_id: userId,
        team_id: input.teamId,
        title: input.title,
        category: input.category ?? null,
        category_id: input.categoryId,
        journey_id: input.journeyId ?? null,
        note: input.note || null,
        hours: input.hours,
        latitude: input.latitude,
        longitude: input.longitude,
        address: input.address,
        captured_at: input.capturedAt,
        start_photo_path: startPhotoPath,
        end_photo_path: endPhotoPath,
        next_step: input.whatNext ?? null,
        contextual_fields: input.contextualFields ?? null,
        idempotency_key: input.idempotencyKey ?? null,
      } as any)
      .select("id")
      .single();

    if (error) {
      if (error.code === '23505' && input.idempotencyKey) {
        // Idempotency guard triggered: duplicate key
        const { data: existing } = await supabase.from('entries').select('id').eq('idempotency_key', input.idempotencyKey).single();
        if (existing) {
          console.log(`Idempotency guard caught duplicate entry for key: ${input.idempotencyKey}`);
          return existing;
        }
      }
      console.error("Supabase insert error:", error);
      throw new Error(`Database error: ${error.message}`);
    }

    if (input.journeyId && input.whatNext?.trim()) {
      try {
        await updateJourney(input.journeyId, { what_next: input.whatNext.trim() });
      } catch (jErr) {
        console.warn("Could not auto-sync what_next to journey:", jErr);
      }
    }

    if (data) return data;
  } catch (err) {
    throw err;
  }

  return { id: entryId };
}

export async function reviewEntry(
  entryId: string,
  status: Extract<EntryStatus, "verified" | "rejected">,
  reviewNote: string | null,
) {
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("entries")
    .update({
      status,
      review_note: reviewNote,
      reviewed_at: new Date().toISOString(),
      reviewed_by: auth.user?.id ?? null,
    })
    .eq("id", entryId)
    .select("id");

  if (error) throw error;
  if (!data || data.length === 0)
    throw new Error(
      "Not authorized to review this entry, or it doesn't exist.",
    );
}

export async function deleteEntry(entryId: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Not authorized");

  // Remove from local cache
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("docko_custom_entries");
      if (stored) {
        const parsed = JSON.parse(stored);
        const updated = parsed.filter((e: any) => e.id !== entryId);
        localStorage.setItem("docko_custom_entries", JSON.stringify(updated));
      }
    } catch {}
  }

  const { error } = await supabase
    .from("entries")
    .delete()
    .eq("id", entryId)
    .eq("student_id", auth.user.id);

  if (error) throw error;
}

export async function addComment(entryId: string, body: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in to comment.");
  const { error } = await supabase
    .from("entry_comments")
    .insert({ entry_id: entryId, author_id: auth.user.id, body });
  if (error) throw error;
}

export async function sendNudge(studentId: string, message: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("You need to be signed in to nudge.");
  const { error } = await supabase
    .from("nudges")
    .insert({ student_id: studentId, sender_id: auth.user.id, message });
  if (error) throw error;
}

/** Reads the browser's current position; resolves to null when unavailable. */
export function getPosition(): Promise<GeolocationPosition | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation)
    return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve(position),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
    );
  });
}
