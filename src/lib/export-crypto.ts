/**
 * Cryptographic engine for Docko Academic Audit & Fieldwork Exports.
 * Provides SHA-256 tamper-evident integrity signing and AES-256-GCM vault encryption.
 * Runs 100% client-side using standard Web Crypto API (no external dependencies).
 */

export async function sha256Hex(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function computeEntryRecordHash(entry: {
  id: string;
  captured_at: string;
  hours: number | string;
  status: string;
  title: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  what_next?: string | null;
}): Promise<string> {
  const canonical = [
    entry.id,
    entry.captured_at,
    String(Number(entry.hours)),
    entry.status,
    entry.title.trim(),
    entry.latitude ? String(entry.latitude) : "",
    entry.longitude ? String(entry.longitude) : "",
    entry.what_next?.trim() ?? "",
  ].join("::");

  const fullHash = await sha256Hex(canonical);
  // Shortened verified fingerprint for row display (first 16 hex chars)
  return `sha256:${fullHash.slice(0, 16)}`;
}

export async function computeAuditManifestHash(payload: {
  studentId: string;
  studentName: string;
  institution: string;
  totalHours: number;
  verifiedHours: number;
  entryCount: number;
  timestamp: string;
  entries: { id: string; status: string; hours: number | string }[];
}): Promise<string> {
  const canonicalPayload = JSON.stringify({
    studentId: payload.studentId,
    studentName: payload.studentName,
    institution: payload.institution,
    totalHours: payload.totalHours,
    verifiedHours: payload.verifiedHours,
    entryCount: payload.entryCount,
    timestamp: payload.timestamp,
    entryDigests: payload.entries.map((e) => `${e.id}:${e.status}:${e.hours}`),
  });

  return await sha256Hex(canonicalPayload);
}

export interface EncryptedVaultPayload {
  docko_vault_version: "2.1";
  cipher: "AES-GCM-256";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  manifest_digest: string;
  created_at: string;
}

/**
 * Encrypts exported data using AES-256-GCM with a user or institutional passphrase.
 */
export async function encryptDataAESGCM(
  plainText: string,
  passphrase: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    { name: "PBKDF2" },
    false,
    ["deriveKey"],
  );

  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: 100_000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv },
    key,
    encoder.encode(plainText),
  );

  const ciphertextBase64 = btoa(
    String.fromCharCode(...new Uint8Array(encryptedBuffer)),
  );
  const saltBase64 = btoa(String.fromCharCode(...salt));
  const ivBase64 = btoa(String.fromCharCode(...iv));
  const manifestDigest = await sha256Hex(plainText);

  const payload: EncryptedVaultPayload = {
    docko_vault_version: "2.1",
    cipher: "AES-GCM-256",
    kdf: "PBKDF2-SHA256",
    iterations: 100_000,
    salt: saltBase64,
    iv: ivBase64,
    ciphertext: ciphertextBase64,
    manifest_digest: manifestDigest,
    created_at: new Date().toISOString(),
  };

  return JSON.stringify(payload, null, 2);
}
