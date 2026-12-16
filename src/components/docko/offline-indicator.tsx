import { useEffect, useState } from "react";
import { WifiOff, RefreshCw, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type ConnectionState = "online" | "offline" | "syncing" | "synced";

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

/** Banner shown in the log form during offline / sync states */
export function OfflineIndicator({
  state,
  className,
}: {
  state?: ConnectionState;
  className?: string;
}) {
  const online = useOnlineStatus();
  const effectiveState = state ?? (online ? "online" : "offline");

  if (effectiveState === "online") return null;

  const config: Record<Exclude<ConnectionState, "online">, {
    icon: React.ReactNode;
    message: string;
    sub: string;
    cls: string;
  }> = {
    offline: {
      icon: <WifiOff className="size-4 shrink-0" />,
      message: "You're offline",
      sub: "Log is saved as a draft. It will sync automatically when you reconnect.",
      cls: "bg-warning-soft border-warning/30 text-warning-foreground",
    },
    syncing: {
      icon: <Loader2 className="size-4 shrink-0 animate-spin" />,
      message: "Syncing draft…",
      sub: "Uploading your log to the server.",
      cls: "bg-primary-soft border-primary/30 text-primary",
    },
    synced: {
      icon: <CheckCircle2 className="size-4 shrink-0" />,
      message: "Synced!",
      sub: "Your draft has been successfully submitted.",
      cls: "bg-success-soft border-success/30 text-success",
    },
  };

  const c = config[effectiveState as Exclude<ConnectionState, "online">];
  if (!c) return null;

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border px-3 py-2.5 text-sm rise",
        c.cls,
        className,
      )}
      role="status"
      aria-live="polite"
    >
      {c.icon}
      <div className="min-w-0">
        <p className="font-semibold text-xs">{c.message}</p>
        <p className="text-[11px] opacity-80 leading-relaxed">{c.sub}</p>
      </div>
    </div>
  );
}

/** Global status dot in the sidebar / header */
export function ConnectionDot() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <span
      className="flex size-2 rounded-full bg-warning animate-pulse"
      title="You are offline"
      aria-label="Offline"
    />
  );
}
