import { supabase } from "@/integrations/supabase/client";

export async function createSessionToken(teamId: string): Promise<string> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Not authorized");

  // Secure token using Web Crypto API
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  const token = Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("");

  // Expire in 1 hour
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 1);

  const { error } = await supabase.from("qr_sessions").insert({
    team_id: teamId,
    token,
    created_by: auth.user.id,
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    throw new Error(`Failed to create session: ${error.message}`);
  }

  return token;
}

export async function joinSession(teamId: string, token: string): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("You must be signed in to join a session.");

  // 1. Validate the session token exists and is active
  const { data: session, error: sessionError } = await supabase
    .from("qr_sessions")
    .select("team_id, expires_at")
    .eq("token", token)
    .eq("team_id", teamId)
    .maybeSingle();

  if (sessionError) throw new Error("Error validating session.");
  if (!session) throw new Error("Invalid session token.");

  if (new Date(session.expires_at) < new Date()) {
    throw new Error("QR expired. Ask your mentor to generate a new session.");
  }

  // 2. Add student to team
  const { error } = await supabase
    .from("team_members")
    .insert({ team_id: teamId, student_id: auth.user.id });

  if (error) {
    if (error.code === "23505") {
      throw new Error("You are already connected to this session.");
    }
    throw new Error(`Access denied for this session: ${error.message}`);
  }
}
