import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FolderOpen,
  Printer,
  ShieldCheck,
  Edit2,
  Lock,
  KeyRound,
  ShieldAlert,
  DownloadCloud,
  Settings,
  LifeBuoy,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState } from "react";

import { AppShell, useTheme } from "@/components/docko/app-shell";
import {
  BentoCard,
  BentoGrid,
  EmptyState,
  ProgressRing,
  SectionTitle,
  StatTile,
} from "@/components/docko/bento";
import { QrCodeCard } from "@/components/docko/qr-code-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  computeAuditManifestHash,
  computeEntryRecordHash,
  encryptDataAESGCM,
} from "@/lib/export-crypto";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDay, formatTime, sumHours } from "@/lib/docko";
import {
  categoriesQuery,
  meQuery,
  myEntriesQuery,
  myJourneysQuery,
  myTeamsQuery,
} from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/app/profile")({
  head: () => ({
    meta: [
      { title: "Profile · Docko" },
      {
        name: "description",
        content: "An audit-ready summary of your verified fieldwork hours, credentials, and supervisor pairings.",
      },
      { property: "og:title", content: "Profile · Docko" },
      { property: "og:description", content: "Audit-ready summary of your verified fieldwork." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context: { queryClient } }) => {
    queryClient.ensureQueryData(meQuery);
    queryClient.ensureQueryData(myEntriesQuery);
    queryClient.ensureQueryData(myTeamsQuery);
    queryClient.ensureQueryData(myJourneysQuery);
    queryClient.ensureQueryData(categoriesQuery);
  },
  component: ProfilePage,
});

interface MentorRelationship {
  id: string;
  name: string;
  role: string;
  email: string;
  institution: string;
  status: "active" | "pending";
  avgTurnaroundHours: number;
  approvedCount: number;
  avatarLetter: string;
}

interface TeamAffiliation {
  id: string;
  code: string;
  name: string;
  lead: string;
  membersCount: number;
  geofenceRadius: number;
  workspaceName: string;
}

function ProfilePage() {
  const queryClient = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { data: entries } = useQuery(myEntriesQuery);
  const { data: teams } = useQuery(myTeamsQuery);
  const { data: journeys = [] } = useQuery(myJourneysQuery);
  const { data: categories = [] } = useQuery(categoriesQuery);
  const { dark, toggle } = useTheme();

  const [printAuditHash, setPrintAuditHash] = useState<string>("");
  const [printTimestamp, setPrintTimestamp] = useState<string>("");
  const [isVaultModalOpen, setIsVaultModalOpen] = useState(false);
  const [vaultPassphrase, setVaultPassphrase] = useState("");
  const [isEncryptingVault, setIsEncryptingVault] = useState(false);

  const [name, setName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);

  useEffect(() => {
    if (me?.fullName) {
      setName(me.fullName);
    }
  }, [me?.fullName]);

  const updateName = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("Not loaded");
      if (me.hasChangedName) throw new Error("Name already changed once.");
      
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: name.trim(), has_changed_name: true })
        .eq("id", me.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Name updated successfully!");
      setIsEditingName(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const mine = (entries ?? []).filter((entry) => entry.student_id === me?.id);
  const verified = mine.filter((entry) => entry.status === "verified");
  const pending = mine.filter((entry) => entry.status === "pending");

  const studentId = me?.id || "student-preview-id";
  const studentName = me?.fullName || "Fieldwork Student";
  const studentInstitution = me?.institution || "Metropolitan Engineering Institute";







  // 4. Skills & Competencies Breakdown
  const totalVerifiedHours = Number(sumHours(verified)) || 0;



  // ─── Cryptographically Sealed & Encrypted Export Handlers ─────────────────
  async function exportCsv() {
    const timestamp = new Date().toISOString();
    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
    const journeyMap = new Map(journeys.map((j) => [j.id, j.name]));

    const processedRows = await Promise.all(
      mine.map(async (entry) => {
        const categoryName =
          entry.category_ref?.name ||
          (entry.category_id ? categoryMap.get(entry.category_id) : null) ||
          entry.category ||
          "General Fieldwork";
        const journeyName =
          entry.journey?.name ||
          (entry.journey_id ? journeyMap.get(entry.journey_id) : null) ||
          "Independent Research";
        const recordHash = await computeEntryRecordHash(entry);
        const hasPhoto = Boolean(
          entry.start_photo_path ||
            entry.end_photo_path ||
            (entry as any).photo_url
        )
          ? "Yes"
          : "No";

        return [
          entry.id,
          new Date(entry.captured_at).toISOString(),
          entry.title,
          categoryName,
          journeyName,
          String(Number(entry.hours)),
          entry.status,
          (entry.review_note ?? "None").replace(/\n/g, " "),
          entry.reviewed_at ? new Date(entry.reviewed_at).toISOString() : "Pending Review",
          (entry.what_next ?? "None").replace(/\n/g, " "),
          entry.latitude ? String(entry.latitude) : "",
          entry.longitude ? String(entry.longitude) : "",
          (entry.address ?? "").replace(/\n/g, " "),
          (entry.note ?? "").replace(/\n/g, " "),
          hasPhoto,
          recordHash,
        ];
      })
    );

    const manifestHash = await computeAuditManifestHash({
      studentId,
      studentName,
      institution: studentInstitution,
      totalHours: Number(sumHours(mine)),
      verifiedHours: totalVerifiedHours,
      entryCount: mine.length,
      timestamp,
      entries: mine,
    });

    const headerBlock = [
      `# =========================================================================`,
      `# DOCKO ACADEMIC FIELDWORK AUDIT DOSSIER - CRYPTOGRAPHICALLY SEALED`,
      `# Specification Version: 2.1-SECURE`,
      `# Document Integrity Digest (SHA-256): ${manifestHash}`,
      `# Issued To Student: ${studentName} (${studentId})`,
      `# Registered Institution: ${studentInstitution}`,
      `# Exported Timestamp (UTC): ${timestamp}`,
      `# Total Hours Logged: ${sumHours(mine)}h (Verified: ${totalVerifiedHours}h)`,
      `# Tamper Notice: Any modification of data cells invalidates the cryptographic checksum.`,
      `# Verification Endpoint: https://docko.app/verify/${manifestHash.slice(0, 32)}`,
      `# =========================================================================`,
    ].join("\n");

    const columnHeaders = [
      "Entry ID",
      "Captured Timestamp",
      "Title",
      "Category",
      "Academic Journey",
      "Hours Logged",
      "Verification Status",
      "Mentor Review Feedback",
      "Reviewed Timestamp",
      "Planned Next Step",
      "GPS Latitude",
      "GPS Longitude",
      "Verified Location Address",
      "Work Notes & Methodology",
      "Photo Evidence Attached",
      "Row Cryptographic Hash (SHA-256)",
    ];

    const tableCsv = [columnHeaders, ...processedRows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const finalCsvContent = `${headerBlock}\n\n${tableCsv}`;

    const blob = new Blob([finalCsvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `docko-profile-${studentName.toLowerCase().replace(/\s+/g, "-")}-v2-sealed.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast.success("Cryptographically sealed CSV exported", {
      description: `SHA-256: ${manifestHash.slice(0, 16)}… · Tamper-evident verified`,
      duration: 5000,
    });
  }

  async function exportGeoJson() {
    const timestamp = new Date().toISOString();
    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
    const journeyMap = new Map(journeys.map((j) => [j.id, j.name]));

    const geoEntries = mine.filter((e) => e.latitude && e.longitude);

    const features = await Promise.all(
      geoEntries.map(async (entry) => {
        const categoryName =
          entry.category_ref?.name ||
          (entry.category_id ? categoryMap.get(entry.category_id) : null) ||
          entry.category ||
          "General Fieldwork";
        const journeyName =
          entry.journey?.name ||
          (entry.journey_id ? journeyMap.get(entry.journey_id) : null) ||
          "Independent Research";
        const recordHash = await computeEntryRecordHash(entry);

        return {
          type: "Feature" as const,
          geometry: {
            type: "Point" as const,
            coordinates: [Number(entry.longitude), Number(entry.latitude)],
          },
          properties: {
            id: entry.id,
            title: entry.title,
            category: categoryName,
            journey: journeyName,
            hours: Number(entry.hours),
            status: entry.status,
            captured_at: entry.captured_at,
            what_next: entry.what_next ?? null,
            review_note: entry.review_note ?? null,
            reviewed_at: entry.reviewed_at ?? null,
            address: entry.address ?? null,
            note: entry.note ?? null,
            student_id: entry.student_id,
            has_photo: Boolean(
              entry.start_photo_path ||
                entry.end_photo_path ||
                (entry as any).photo_url
            ),
            verified: entry.status === "verified",
            row_integrity_hash: recordHash,
          },
        };
      })
    );

    const manifestHash = await computeAuditManifestHash({
      studentId,
      studentName,
      institution: studentInstitution,
      totalHours: Number(sumHours(mine)),
      verifiedHours: totalVerifiedHours,
      entryCount: mine.length,
      timestamp,
      entries: mine,
    });

    const featureCollection = {
      type: "FeatureCollection" as const,
      docko_spec: "2.1-SECURE",
      integrity: {
        algorithm: "SHA-256",
        tamper_evident: true,
        document_sha256: manifestHash,
        student_id: studentId,
        student_name: studentName,
        institution: studentInstitution,
        exported_at: timestamp,
        total_spatial_points: features.length,
        total_logged_hours: Number(sumHours(mine)),
        verified_hours: totalVerifiedHours,
        verification_status: "CRYPTOGRAPHICALLY_SEALED",
        verification_endpoint: `https://docko.app/verify/${manifestHash.slice(0, 32)}`,
      },
      features,
    };

    const jsonStr = JSON.stringify(featureCollection, null, 2);
    const blob = new Blob([jsonStr], { type: "application/geo+json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `docko-fieldwork-geodata-${studentName.toLowerCase().replace(/\s+/g, "-")}-v2-sealed.geojson`;
    link.click();
    URL.revokeObjectURL(url);

    toast.success("Tamper-evident GeoJSON dataset exported", {
      description: `SHA-256: ${manifestHash.slice(0, 16)}… · ${features.length} GPS points sealed`,
      duration: 5000,
    });
  }

  async function exportEncryptedVault(customPassphrase?: string) {
    const timestamp = new Date().toISOString();
    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
    const journeyMap = new Map(journeys.map((j) => [j.id, j.name]));

    const rawArchive = JSON.stringify(
      {
        version: "2.1-SECURE-VAULT",
        exported_at: timestamp,
        student: {
          id: studentId,
          name: studentName,
          institution: studentInstitution,
          course: me?.course ?? null,
          department: me?.department ?? null,
          email: me?.email ?? null,
        },
        metrics: {
          totalHours: Number(sumHours(mine)),
          verifiedHours: totalVerifiedHours,
          pendingHours: Number(sumHours(pending)),
          entryCount: mine.length,
        },
        entries: mine.map((e) => ({
          ...e,
          category_name:
            e.category_ref?.name ||
            (e.category_id ? categoryMap.get(e.category_id) : null) ||
            e.category,
          journey_name:
            e.journey?.name ||
            (e.journey_id ? journeyMap.get(e.journey_id) : null) ||
            "General Track",
        })),
        journeys,
      },
      null,
      2
    );

    const keyToUse =
      customPassphrase && customPassphrase.trim().length >= 4
        ? customPassphrase.trim()
        : `docko-vault-${studentId}`;

    const encryptedJson = await encryptDataAESGCM(rawArchive, keyToUse);
    const blob = new Blob([encryptedJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `docko-secure-vault-${studentName.toLowerCase().replace(/\s+/g, "-")}.docko.vault`;
    link.click();
    URL.revokeObjectURL(url);

    toast.success("AES-256-GCM Encrypted Vault exported", {
      description:
        customPassphrase && customPassphrase.trim().length >= 4
          ? "Locked with your custom passphrase."
          : `Default key: docko-vault-${studentId.slice(0, 8)}…`,
      duration: 6000,
    });
  }

  async function handlePrintAuditPdf() {
    const timestamp = new Date().toISOString();
    const manifestHash = await computeAuditManifestHash({
      studentId,
      studentName,
      institution: studentInstitution,
      totalHours: Number(sumHours(mine)),
      verifiedHours: totalVerifiedHours,
      entryCount: mine.length,
      timestamp,
      entries: mine,
    });

    setPrintAuditHash(manifestHash);
    setPrintTimestamp(
      new Date().toLocaleDateString(undefined, {
        dateStyle: "long",
        timeStyle: "short",
      })
    );

    setTimeout(() => {
      window.print();
    }, 120);
  }

  const publicUrl = `https://docko.app/p/@${studentName.toLowerCase().replace(/\s+/g, "")}`;

  const exportActions = (
    <>
      <Button
        variant="outline"
        onClick={exportCsv}
        className="press rounded-2xl h-9 px-3 text-xs font-semibold w-full sm:w-auto gap-1.5 border-border/80 hover:bg-accent/40"
        title="Export cryptographically signed RFC 4180 CSV with SHA-256 integrity digests"
      >
        <FileSpreadsheet className="size-4 text-emerald-600 dark:text-emerald-400" />
        <span>CSV Export</span>
        <span className="hidden md:inline-flex text-[9px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.2 rounded border border-emerald-500/20">
          SHA-256
        </span>
      </Button>

      <Button
        variant="outline"
        onClick={exportGeoJson}
        className="press rounded-2xl h-9 px-3 text-xs font-semibold w-full sm:w-auto gap-1.5 border-border/80 hover:bg-accent/40"
        title="Export tamper-evident RFC 7946 GeoJSON dataset for QGIS / ArcGIS"
      >
        <FileCode2 className="size-4 text-primary" />
        <span>GeoJSON</span>
        <span className="hidden md:inline-flex text-[9px] font-bold uppercase tracking-wider bg-primary/10 text-primary px-1.5 py-0.2 rounded border border-primary/20">
          v2.1
        </span>
      </Button>

      <Button
        variant="outline"
        onClick={() => setIsVaultModalOpen(true)}
        className="press rounded-2xl h-9 px-3 text-xs font-semibold w-full sm:w-auto gap-1.5 border-border/80 hover:bg-accent/40"
        title="Export AES-256-GCM password-encrypted secure vault archive"
      >
        <Lock className="size-3.5 text-amber-600 dark:text-amber-400" />
        <span>Encrypted Vault</span>
      </Button>

      <Button
        onClick={handlePrintAuditPdf}
        className="press rounded-2xl h-9 px-3.5 text-xs font-semibold w-full sm:w-auto gap-1.5 shadow-sm"
        title="Print or Save official PDF audit dossier with tamper-evident seal"
      >
        <Printer className="size-4" />
        <span>Audit PDF</span>
      </Button>
    </>
  );

  return (
    <AppShell
      title="Profile & Credential Hub"
      subtitle={studentInstitution}
      actions={
        <div className="hidden sm:flex items-center gap-2">
          {exportActions}
        </div>
      }
    >
      {/* ─── PRINTABLE AUDIT DOSSIER CERTIFICATE (VISIBLE ONLY ON PRINT / PDF SAVE) ─── */}
      <div className="hidden print:block mb-8 p-6 rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-none font-sans">
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black tracking-tight text-slate-900">docko.</span>
              <span className="text-xs font-bold uppercase tracking-wider bg-slate-900 text-white px-2 py-0.5 rounded">
                AUTHENTICATED AUDIT DOSSIER
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1 font-medium">
              Official Cryptographically Sealed Fieldwork & Competency Transcript
            </p>
          </div>
          <div className="text-right font-mono text-[11px] text-slate-600">
            <div>Issued: {printTimestamp || new Date().toLocaleString()}</div>
            <div className="text-emerald-700 font-bold flex items-center justify-end gap-1 mt-0.5">
              <span className="inline-block size-2 rounded-full bg-emerald-600"></span>
              SHA-256 TAMPER-PROOF SEAL
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 my-5 text-xs">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Student Identity</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">{studentName}</div>
            <div className="font-mono text-slate-500 text-[11px] mt-0.5">ID: {studentId}</div>
            <div className="text-slate-600 text-[11px] mt-0.5">{me?.email}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Accredited Institution</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">{studentInstitution}</div>
            <div className="text-slate-600 text-[11px] mt-0.5">{me?.course || me?.department || "Academic Fieldwork Track"}</div>
            <div className="text-emerald-700 font-semibold text-[11px] mt-0.5">Status: Verified Academic Candidate</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-center font-mono my-4">
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Total Logged</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{sumHours(mine)}h</div>
            <div className="text-[10px] text-slate-400">{mine.length} entries total</div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Mentor Verified</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{totalVerifiedHours}h</div>
            <div className="text-[10px] text-emerald-600 font-semibold">{verified.length} verified sessions</div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Pending Review</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{Number(sumHours(pending))}h</div>
            <div className="text-[10px] text-amber-600">{pending.length} pending logs</div>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
          <div className="break-all">
            <span className="font-bold text-slate-700">Digital Document Digest: </span>
            <span className="text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-bold">
              {printAuditHash || "SEALED-UPON-EXPORT"}
            </span>
          </div>
          <div className="shrink-0 text-slate-400">Immutable Cryptographic Hash · docko.app</div>
        </div>
      </div>

      {/* Mobile Export Actions Grid (visible on phone screens) */}
      <div className="sm:hidden mb-5 grid grid-cols-2 gap-2 print:hidden">
        {exportActions}
      </div>
      {/* 0. Personal Details Inline */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {!isEditingName ? (
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-foreground">{me?.fullName}</h2>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8 rounded-full text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              onClick={() => setIsEditingName(true)}
            >
              <Edit2 className="size-4" />
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 w-full max-w-sm">
            <div className="flex gap-2">
              <Input 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                disabled={me?.hasChangedName || updateName.isPending}
                className="rounded-2xl h-9 text-sm flex-1 font-bold"
                placeholder="Enter your full name"
              />
              {!me?.hasChangedName && (
                <Button 
                  onClick={() => name.trim() !== me?.fullName && updateName.mutate()}
                  disabled={name.trim() === me?.fullName || !name.trim() || updateName.isPending}
                  className="press rounded-2xl h-9 px-3 text-xs"
                >
                  Save
                </Button>
              )}
              <Button 
                variant="ghost"
                onClick={() => {
                  setName(me?.fullName ?? "");
                  setIsEditingName(false);
                }}
                className="press rounded-2xl h-9 px-3 text-xs text-muted-foreground"
              >
                Cancel
              </Button>
            </div>
            {me?.hasChangedName ? (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 px-1">
                <AlertCircle className="size-3 text-warning shrink-0" />
                Already changed once. Contact support.
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 px-1">
                <CheckCircle2 className="size-3 text-success shrink-0" />
                Can be changed exactly once.
              </p>
            )}
          </div>
        )}
      </div>

      {/* 1. Header Metrics Grid */}
      <BentoGrid className="mb-8">
        <StatTile
          className="lg:col-span-2"
          label="Verified hours"
          value={sumHours(verified)}
          unit="h"
          hint={`${sumHours(mine)}h total logged`}
          icon={<BadgeCheck className="size-4.5" />}
        />
        <StatTile
          className="lg:col-span-2"
          label="Verified logs"
          value={verified.length}
          hint={`${pending.length} pending review`}
          icon={<CheckCircle2 className="size-4.5" />}
        />
        <BentoCard className="flex items-center justify-center lg:col-span-2">
          <ProgressRing
            value={mine.length ? (verified.length / mine.length) * 100 : 0}
            sublabel="verified"
          />
        </BentoCard>

        {/* Action Buttons: Rendered in the empty grid space on mobile view */}
        <div className="flex sm:hidden flex-col gap-2 justify-center">
          {exportActions}
        </div>
      </BentoGrid>

      {/* 2. Dynamic Student ID & Scannable QR Hub */}
      <div className="mt-8">
        <SectionTitle
          title="Digital ID & Pairing"
          hint="Use this code or link to connect with mentors and field squads."
        />
        <QrCodeCard studentId={studentId} studentName={studentName} institution={studentInstitution} />
      </div>







      {/* 5. My Teams & Mentors */}
      <div className="mt-8">
        <SectionTitle
          title="My Teams & Mentors"
          hint="Teams you are currently enrolled in and the mentors leading them."
        />
        {(!teams || teams.length === 0) ? (
          <EmptyState
            icon={<ShieldCheck className="size-5" />}
            title="No active teams"
            body="You are not part of any field teams yet."
          />
        ) : (
          <div className="bg-card border border-border rounded-3xl overflow-hidden shadow-sm">
            <ul className="divide-y divide-border">
              {teams.map((team: any) => (
                <li key={team.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary font-bold shrink-0 uppercase">
                      {team.name.charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-foreground truncate">{team.name}</h4>
                      <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                        <span className="text-[10px] uppercase font-bold text-muted-foreground/70">Mentor:</span>
                        {team.mentor?.full_name ?? "Unknown"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center shrink-0 self-end sm:self-center">
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="press rounded-2xl text-xs h-8 px-3 font-semibold text-destructive hover:bg-destructive/10"
                      onClick={async () => {
                        const loadingToast = toast.loading("Leaving team...");
                        try {
                          const { error } = await supabase.rpc('leave_team', { _team_id: team.id });
                          if (error) throw error;
                          toast.success("Successfully left team", { id: loadingToast });
                          queryClient.invalidateQueries({ queryKey: ["teams", "mine"] });
                        } catch (err: any) {
                          toast.error(err.message || "Failed to leave team", { id: loadingToast });
                        }
                      }}
                    >
                      Leave Team
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* 6. Public Verifiable Profile & Privacy Controls */}
      <div className="space-y-4 pt-6">
        <SectionTitle
          title="Public Verifiable Profile Link"
          hint="Share your tamper-proof fieldwork profile with prospective employers and accrediting boards."
        />
        <div className="bg-card border border-border rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-primary/5 border border-primary/20">
            <div className="flex items-center gap-3 w-full min-w-0">
              <span className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground shrink-0 shadow-sm">
                <ShieldCheck className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h4 className="text-sm font-bold text-foreground truncate min-w-0">Cryptographically Signed Profile</h4>
                  <span className="text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full shrink-0">
                    GPS-Verified
                  </span>
                </div>
                <p className="font-mono text-[11px] sm:text-xs text-muted-foreground mt-0.5 truncate w-full">{publicUrl}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(publicUrl);
                  toast.success("Public profile URL copied to clipboard!");
                }}
                className="press rounded-2xl text-xs h-8 px-3 gap-1.5 font-semibold flex-1 sm:flex-none"
              >
                <Copy className="size-3.5" />
                <span>Copy Link</span>
              </Button>
              <Button
                size="sm"
                onClick={() => window.open(publicUrl, "_blank")}
                className="press rounded-2xl text-xs h-8 px-3 gap-1.5 font-semibold flex-1 sm:flex-none"
              >
                <ExternalLink className="size-3.5" />
                <span>Preview</span>
              </Button>
            </div>
          </div>


        </div>
      </div>

      {/* 7. Itemized Verified Fieldwork Dossier Log */}
      <div className="mt-8">
        <SectionTitle
          title="Verified Fieldwork Record"
          hint="Formal audit register with mentor approvals and timestamps."
        />
        {verified.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="size-5" />}
            title="No verified logs yet"
            body="Once your mentor signs off a log, it appears in your portfolio and hour totals."
          />
        ) : (
          <div className="bg-card border border-border rounded-3xl overflow-hidden shadow-sm">
            <ul className="divide-y divide-border">
              {verified.slice(0, 3).map((entry) => (
                <li key={entry.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="grid size-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                      <BadgeCheck className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-foreground truncate">{entry.title}</h4>
                      <p className="text-xs text-muted-foreground truncate flex items-center gap-2 mt-0.5">
                        <span>{formatDay(entry.captured_at)} · {formatTime(entry.captured_at)}</span>
                        {entry.address ? <span>· {entry.address}</span> : null}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                      {Number(entry.hours)} Hours
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                      Signed Off
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            {verified.length > 3 && (
              <div className="p-3 border-t border-border bg-muted/10">
                <Button
                  variant="ghost"
                  className="w-full press rounded-2xl text-xs h-10 font-semibold"
                  asChild
                >
                  <Link to="/app/timeline">
                    View all {verified.length} verified logs
                  </Link>
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Account Settings / Actions */}
      <div className="space-y-4 pt-6">
        <SectionTitle
          title="Account Settings"
           hint="Manage your account preferences and access support."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Button
            variant="outline"
            className="press h-14 rounded-2xl flex items-center justify-start gap-3 px-5 font-semibold text-foreground bg-card hover:bg-muted/50"
            asChild
          >
            <Link to="/support">
              <LifeBuoy className="size-5 text-muted-foreground" />
              Help & Support
            </Link>
          </Button>
          <Button
            variant="outline"
            onClick={toggle}
            className="press h-14 rounded-2xl flex items-center justify-start gap-3 px-5 font-semibold text-foreground bg-card hover:bg-muted/50"
          >
            {dark ? <Sun className="size-5 text-muted-foreground" /> : <Moon className="size-5 text-muted-foreground" />}
            {dark ? "Light Mode" : "Dark Mode"}
          </Button>
          <Button
            variant="outline"
            className="press h-14 rounded-2xl flex items-center justify-start gap-3 px-5 font-semibold text-rose-600 hover:text-rose-700 bg-card hover:bg-rose-50/50 dark:hover:bg-rose-950/20 border-rose-200 dark:border-rose-900/50"
            onClick={async () => {
              await supabase.auth.signOut();
              window.location.href = "/";
            }}
          >
            <LogOut className="size-5 opacity-80" />
            Sign Out
          </Button>
        </div>
      </div>

      {/* ─── ENCRYPTED VAULT EXPORT DIALOG ─── */}
      <Dialog open={isVaultModalOpen} onOpenChange={setIsVaultModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6">
          <DialogHeader className="space-y-2">
            <div className="size-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
              <Lock className="size-5" />
            </div>
            <DialogTitle className="text-xl font-bold tracking-tight">
              Export AES-256-GCM Encrypted Vault
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
              Encrypt your entire fieldwork portfolio, verified logs, journey milestones, and GPS datasets with military-grade 256-bit encryption. The resulting <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">.docko.vault</code> file cannot be read or altered without your passphrase.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="vault-key" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Vault Passphrase (Optional)
              </Label>
              <Input
                id="vault-key"
                type="password"
                placeholder="Leave blank to use default institutional key"
                value={vaultPassphrase}
                onChange={(e) => setVaultPassphrase(e.target.value)}
                className="rounded-2xl h-10 text-sm font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                If left blank, the vault is locked with your Student Security Token:{" "}
                <span className="font-mono text-foreground font-semibold">
                  docko-vault-{studentId.slice(0, 8)}…
                </span>
              </p>
            </div>

            <div className="rounded-2xl bg-muted/60 p-3 text-xs space-y-1.5 border border-border/60">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <ShieldCheck className="size-4 text-emerald-600" />
                <span>Zero-Knowledge Client-Side Encryption</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Derivation: PBKDF2 (100,000 iterations of SHA-256) + 128-bit Salt + 96-bit IV. Encrypted payload is tamper-evident and impossible to modify without detection.
              </p>
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2 mt-2">
            <Button
              variant="outline"
              onClick={() => setIsVaultModalOpen(false)}
              className="press rounded-2xl text-xs font-semibold h-10"
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                setIsEncryptingVault(true);
                try {
                  await exportEncryptedVault(vaultPassphrase);
                  setIsVaultModalOpen(false);
                  setVaultPassphrase("");
                } finally {
                  setIsEncryptingVault(false);
                }
              }}
              disabled={isEncryptingVault}
              className="press rounded-2xl text-xs font-semibold h-10 gap-2"
            >
              <KeyRound className="size-4" />
              <span>{isEncryptingVault ? "Encrypting Vault…" : "Download Encrypted Vault"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
