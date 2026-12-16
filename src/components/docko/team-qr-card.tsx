import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, RefreshCw, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createSessionToken } from "@/lib/sessions";

interface TeamQrCardProps {
  teamId: string;
  teamName: string;
}

export function TeamQrCard({ teamId, teamName }: TeamQrCardProps) {
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);

  const baseUrl = typeof window !== "undefined" && window.location.origin
    ? window.location.origin
    : "https://docko.app";

  const targetUrl = token ? `${baseUrl}/teams/join?teamId=${teamId}&token=${token}` : "";

  async function generateToken() {
    setIsGenerating(true);
    try {
      const newToken = await createSessionToken(teamId);
      setToken(newToken);
    } catch (err: any) {
      toast.error(err.message || "Failed to generate session.");
    } finally {
      setIsGenerating(false);
    }
  }

  // Initial load
  useEffect(() => {
    generateToken();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId]);

  useEffect(() => {
    if (!targetUrl) return;
    let isMounted = true;
    setIsGenerating(true);

    QRCode.toDataURL(targetUrl, {
      errorCorrectionLevel: "H",
      margin: 2,
      width: 400,
      color: {
        dark: "#09090b",
        light: "#ffffff",
      },
    })
      .then((dataUrl) => {
        if (!isMounted) return;
        setQrDataUrl(dataUrl);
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
    if (!targetUrl) return;
    navigator.clipboard.writeText(targetUrl);
    setCopied(true);
    toast.success("Team session link copied!");
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col items-center justify-center p-4 bg-white rounded-3xl border border-border shadow-md max-w-xs mx-auto">
      <div className="w-full text-center pb-3 mb-3 border-b border-zinc-100 flex flex-col items-center">
        <span className="text-[10px] font-black tracking-widest text-zinc-400 uppercase">
          Team Session
        </span>
        <span className="text-sm font-bold text-zinc-900 truncate max-w-[200px] mt-0.5">
          {teamName}
        </span>
      </div>

      <div className="relative size-48 grid place-items-center bg-white rounded-2xl overflow-hidden mt-1">
        {isGenerating || !qrDataUrl ? (
          <div className="flex flex-col items-center justify-center gap-2 text-zinc-400">
            <RefreshCw className="size-6 animate-spin text-zinc-500" />
            <span className="text-[10px] font-medium">Generating secure token...</span>
          </div>
        ) : (
          <img
            src={qrDataUrl}
            alt={`QR Code for ${teamName}`}
            className="size-full object-contain"
          />
        )}
      </div>

      <div className="w-full text-center pt-3 mt-3 border-t border-zinc-100 flex flex-col gap-2">
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-zinc-600">
          <QrCode className="size-3.5 text-zinc-900" />
          <span>Students scan to join</span>
        </div>
        
        <div className="flex justify-center gap-2 mt-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCopy}
            disabled={!targetUrl}
            className="press rounded-2xl text-[10px] h-7 px-3 gap-1.5"
          >
            {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
            {copied ? "Copied" : "Copy Link"}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={generateToken}
            disabled={isGenerating}
            className="press rounded-2xl text-[10px] h-7 px-3 gap-1.5"
          >
            <RefreshCw className={`size-3 ${isGenerating ? "animate-spin" : ""}`} />
            Refresh Token
          </Button>
        </div>
      </div>
    </div>
  );
}
