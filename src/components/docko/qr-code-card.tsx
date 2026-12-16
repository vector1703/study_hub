import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  Eye,
  Lock,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QrCodeCardProps {
  studentId: string;
  studentName?: string;
  institution?: string;
}

export function QrCodeCard({
  studentId,
  studentName = "Student",
  institution,
}: QrCodeCardProps) {
  const [token, setToken] = useState<string>(() =>
    Math.random().toString(36).substring(2, 10),
  );
  const [copied, setCopied] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrSvgString, setQrSvgString] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState<boolean>(true);

  // Directly points to the mentor pairing route using current origin
  const baseUrl =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://docko.app";

  const targetUrl = `${baseUrl}/mentor/pair?studentId=${encodeURIComponent(studentId)}&token=${token}`;

  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  // Generate ISO/IEC standard QR code with high error correction
  useEffect(() => {
    let isMounted = true;
    setIsGenerating(true);

    const darkColor = "#09090b";

    Promise.all([
      QRCode.toDataURL(targetUrl, {
        errorCorrectionLevel: "H",
        margin: 2,
        width: 600,
        color: {
          dark: darkColor,
          light: "#ffffff",
        },
      }),
      QRCode.toString(targetUrl, {
        type: "svg",
        errorCorrectionLevel: "H",
        margin: 2,
        color: {
          dark: darkColor,
          light: "#ffffff",
        },
      }),
    ])
      .then(([dataUrl, svg]) => {
        if (!isMounted) return;
        setQrDataUrl(dataUrl);
        setQrSvgString(svg);
        setIsGenerating(false);
      })
      .catch((err) => {
        console.error("QR Code Generation Error:", err);
        setIsGenerating(false);
      });

    return () => {
      isMounted = false;
    };
  }, [targetUrl]);

  function handleCopy() {
    navigator.clipboard.writeText(targetUrl);
    setCopied(true);
    toast.success("Pairing link copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleShare() {
    if (canShare) {
      try {
        await navigator.share({
          title: `${studentName}'s Fieldwork Pass`,
          text: `Connect with ${studentName} on Docko:`,
          url: targetUrl,
        });
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          handleCopy();
        }
      }
    } else {
      handleCopy();
    }
  }

  function handleDownloadPng() {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.download = `docko-id-${studentName.toLowerCase().replace(/\s+/g, "-")}.png`;
    link.href = qrDataUrl;
    link.click();
    toast.success("QR Code downloaded as PNG");
  }

  function handleDownloadSvg() {
    if (!qrSvgString) return;
    const blob = new Blob([qrSvgString], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `docko-id-${studentName.toLowerCase().replace(/\s+/g, "-")}.svg`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Vector QR Code downloaded as SVG");
  }

  function handleRegenerateToken() {
    const newToken = Math.random().toString(36).substring(2, 10);
    setToken(newToken);
    toast.info("Generated a new pairing code.");
  }

  return (
    <div className="bg-card border border-border rounded-3xl p-4 sm:p-6 lg:p-8 shadow-xs">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 lg:gap-8 items-center">
        {/* Pass ID Preview Card (Shown first on mobile for immediate scanning) */}
        <div className="md:col-span-5 flex justify-center items-center w-full order-1 md:order-2">
          <div className="relative p-4 sm:p-5 bg-card border border-border/90 rounded-3xl shadow-md w-full max-w-[260px] sm:max-w-[280px] flex flex-col items-center transition-all">
            {/* Lanyard punch notch */}
            <div className="w-12 h-1 rounded-full bg-border/80 mb-3" />

            {/* Student ID Badge Header */}
            <div className="w-full flex items-center justify-between pb-2 mb-2 border-b border-border/60 px-0.5">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] sm:text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  Fieldwork ID
                </span>
              </div>
              <button
                type="button"
                onClick={handleRegenerateToken}
                title="Generate new pairing code"
                className="press p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Refresh pairing code"
              >
                <RefreshCw
                  className={cn("size-3.5", isGenerating && "animate-spin")}
                />
              </button>
            </div>

            {/* Student Name & Institution */}
            <div className="w-full text-center pb-2.5 flex flex-col items-center">
              <span className="text-base sm:text-lg font-bold text-foreground truncate max-w-[220px]">
                {studentName}
              </span>
              {institution ? (
                <span className="text-xs text-muted-foreground truncate max-w-[220px] mt-0.5 font-medium">
                  {institution}
                </span>
              ) : null}
            </div>

            {/* Rendered ISO QR Code Image with Crisp White Canvas */}
            <div className="relative size-40 sm:size-44 grid place-items-center bg-white rounded-2xl p-2 border border-zinc-200/80 shadow-xs overflow-hidden transition-all">
              {isGenerating || !qrDataUrl ? (
                <div className="flex flex-col items-center justify-center gap-2 text-zinc-400">
                  <RefreshCw className="size-6 animate-spin text-zinc-500" />
                  <span className="text-xs font-medium">Generating QR...</span>
                </div>
              ) : (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${studentName}`}
                  className="size-full object-contain"
                />
              )}
            </div>

            {/* Scan instruction footer */}
            <div className="w-full text-center pt-2.5 mt-2.5 border-t border-border/60 flex items-center justify-center gap-1.5 text-xs font-semibold text-foreground/80">
              <QrCode className="size-3.5 text-primary" />
              <span>Scan to pair & verify</span>
            </div>
          </div>
        </div>

        {/* Controls, Link Box & Actions */}
        <div className="md:col-span-7 flex flex-col justify-center space-y-4 order-2 md:order-1">
          {/* Header */}
          <div className="space-y-1 text-center md:text-left">
            <h3 className="text-lg sm:text-2xl font-bold text-foreground tracking-tight">
              Your Fieldwork Pass
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Show this QR code to your mentor or squad lead. When scanned, it
              pairs your profile so they can verify field logs and sign off hours.
            </p>
          </div>

          {/* Download Action Buttons (Clean 2-Column Grid on Mobile) */}
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5 w-full">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownloadPng}
              className="press rounded-xl text-xs sm:text-sm h-9 px-2 sm:px-3 gap-1.5 sm:gap-2 font-semibold w-full justify-center bg-card hover:bg-accent border-border/80 shadow-xs"
              title="Download PNG QR image"
            >
              <Download className="size-3.5 text-primary shrink-0" />
              <span className="font-bold text-foreground">PNG</span>
              <span className="text-muted-foreground text-[11px] sm:text-xs font-normal">Image</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownloadSvg}
              className="press rounded-xl text-xs sm:text-sm h-9 px-2 sm:px-3 gap-1.5 sm:gap-2 font-semibold w-full justify-center bg-card hover:bg-accent border-border/80 shadow-xs"
              title="Download vector SVG QR code"
            >
              <Download className="size-3.5 text-primary shrink-0" />
              <span className="font-bold text-foreground">SVG</span>
              <span className="text-muted-foreground text-[11px] sm:text-xs font-normal">Vector</span>
            </Button>
          </div>

          {/* Direct Link Share Box with Integrated Copy & Share */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Share2 className="size-3.5 text-primary shrink-0" />
                <span>Invite Link (for remote mentors)</span>
              </label>
              <button
                type="button"
                onClick={handleRegenerateToken}
                className="text-[11px] font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 press"
                title="Refresh code"
              >
                <RefreshCw
                  className={cn("size-3", isGenerating && "animate-spin")}
                />
                <span>Refresh code</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5 rounded-2xl border border-border/80 bg-muted/30 p-1.5 shadow-xs focus-within:border-primary/50 transition-colors">
              <code className="flex-1 font-mono text-xs text-foreground truncate px-2 select-all">
                {targetUrl}
              </code>
              <div className="flex items-center gap-1 shrink-0">
                {canShare && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleShare}
                    className="press rounded-xl text-xs h-8 px-2.5 gap-1.5 font-semibold text-muted-foreground hover:text-foreground"
                    title="Share link"
                  >
                    <Share2 className="size-3.5" />
                    <span className="hidden sm:inline">Share</span>
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCopy}
                  className="press rounded-xl text-xs h-8 px-3.5 gap-1.5 font-bold shrink-0 shadow-xs"
                >
                  {copied ? (
                    <Check className="size-3.5 text-success" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  <span>{copied ? "Copied!" : "Copy Link"}</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Privacy & Verification Preview (Desktop-only to keep phone view minimal) */}
          <div className="hidden sm:grid sm:grid-cols-2 gap-3.5 pt-2 border-t border-border/60">
            <div className="rounded-2xl border border-border/80 bg-muted/20 p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-foreground">
                <Eye className="size-4 text-primary shrink-0" />
                <span>Information Shared</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Mentors can view your name, institution, and submitted fieldwork
                logs to review and sign off hours.
              </p>
            </div>

            <div className="rounded-2xl border border-border/80 bg-muted/20 p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-foreground">
                <ShieldCheck className="size-4 text-success shrink-0" />
                <span>Information Protected</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Your personal email, password, and private unsubmitted drafts
                always remain strictly confidential.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
