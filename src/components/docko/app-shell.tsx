import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BadgeCheck,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FolderOpen,
  Gauge,
  LayoutDashboard,
  LogOut,
  LifeBuoy,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  PenLine,
  Settings,
  Sun,
  Users,
  X,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState, useRef, type ReactNode } from "react";
import React from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isDevModeActive, setDevModeActive } from "@/lib/dev-mode";
import { initials, calculateXP, calculateLevel, getLevelName, xpToNextLevel, currentStreak, XP_PER_LOG } from "@/lib/docko";
import { meQuery, globalUnreadCountQuery, myEntriesQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { ConnectionDot } from "@/components/docko/offline-indicator";
import { ProgressBar } from "@/components/docko/bento";
import { syncOfflineDrafts } from "@/lib/sync";

const studentNav: NavItem[] = [
  { to: "/app",          label: "Today",    icon: <LayoutDashboard className="size-4" /> },
  { to: "/app/log",      label: "New log",  icon: <PenLine className="size-4" /> },
  { to: "/app/journeys", label: "Journeys", icon: <BookOpen className="size-4" /> },
  {
    to: "/app/timeline",
    label: "Timeline",
    icon: <CalendarClock className="size-4" />,
  },
  {
    to: "/app/inbox",
    label: "Inbox",
    icon: <MessageSquare className="size-4" />,
  },
  {
    to: "/app/profile",
    label: "Portfolio",
    icon: <FolderOpen className="size-4" />,
  },
];

const mentorNav: NavItem[] = [
  { to: "/mentor", label: "Overview", icon: <Gauge className="size-4" /> },
  {
    to: "/mentor/verify",
    label: "Verify",
    icon: <CheckCircle2 className="size-4" />,
  },
  { to: "/mentor/teams", label: "Teams", icon: <Users className="size-4" /> },
  {
    to: "/mentor/logs",
    label: "Logs",
    icon: <FolderOpen className="size-4" />,
  },
  {
    to: "/mentor/inbox",
    label: "Inbox",
    icon: <MessageSquare className="size-4" />,
  },
  {
    to: "/mentor/profile",
    label: "Profile",
    icon: <Settings className="size-4" />,
  },
];

const institutionNav: NavItem[] = [
  {
    to: "/institution",
    label: "Overview",
    icon: <BadgeCheck className="size-4" />,
  },
  {
    to: "/institution/people",
    label: "People",
    icon: <Users className="size-4" />,
  },
  {
    to: "/institution/teams",
    label: "Teams",
    icon: <Settings className="size-4" />,
  },
  {
    to: "/institution/inbox",
    label: "Inbox",
    icon: <MessageSquare className="size-4" />,
  },
];

const adminNav: NavItem[] = [
  { to: "/admin", label: "System", icon: <BadgeCheck className="size-4" /> },
];

export function DockoLogo({ className }: { className?: string | undefined }) {
  return (
    <span
      className={cn(
        "font-sans text-xl sm:text-2xl font-black tracking-[-0.045em] text-foreground select-none leading-none inline-flex items-baseline",
        className,
      )}
    >
      <span>docko</span>
      <span className="text-primary font-black ml-[1px]">.</span>
    </span>
  );
}

export function DockoMark({ className }: { className?: string | undefined }) {
  return <DockoLogo className={className} />;
}

export function useTheme() {
  const [dark, setDark] = useState(() => {
    if (typeof document !== "undefined") {
      return document.documentElement.classList.contains("dark");
    }
    return false;
  });

  useEffect(() => {
    const handleThemeChange = () => {
      setDark(document.documentElement.classList.contains("dark"));
    };

    // Initial sync
    handleThemeChange();

    window.addEventListener("theme-change", handleThemeChange);
    return () => window.removeEventListener("theme-change", handleThemeChange);
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("docko-theme", next ? "dark" : "light");
    window.dispatchEvent(new Event("theme-change"));
    return next;
  }

  return { dark, toggle };
}

function ThemeToggle() {
  const { dark, toggle } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      className="press rounded-2xl"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}

type NavItem = { to: string; label: string; icon: ReactNode; badge?: number };

function NavList({
  items,
  onNavigate,
}: {
  items: NavItem[];
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          activeOptions={{
            exact:
              item.to === "/app" ||
              item.to === "/mentor" ||
              item.to === "/admin" ||
              item.to === "/institution",
          }}
          className="press flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground data-[status=active]:shadow-[var(--inset-top)]"
        >
          <div className="flex items-center gap-2.5">
            {item.icon}
            {item.label}
          </div>
          {item.badge !== undefined && item.badge > 0 && (
            <span className="bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
              {item.badge}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

function BottomNav({
  items,
  onNavigate,
}: {
  items: NavItem[];
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex items-center justify-around w-full bg-background/95 backdrop-blur-md border-t border-border pb-safe">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          activeOptions={{
            exact:
              item.to === "/app" ||
              item.to === "/mentor" ||
              item.to === "/admin" ||
              item.to === "/institution",
          }}
          className="press flex flex-col items-center justify-center gap-1.5 py-3 px-1 text-[11px] font-medium text-muted-foreground data-[status=active]:text-primary flex-1 min-w-0"
        >
          <div className="relative">
            {React.isValidElement(item.icon)
              ? React.cloneElement(item.icon as React.ReactElement<any>, {
                  className: "size-[22px]",
                })
              : item.icon}
            {item.badge !== undefined && item.badge > 0 && (
              <span className="absolute -top-1.5 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                {item.badge}
              </span>
            )}
          </div>
          <span className="truncate w-full text-center">{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function AppShell({
  children,
  title,
  subtitle,
  actions,
}: {
  children: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  const { data: me } = useQuery(meQuery);
  const { data: entries = [] } = useQuery(myEntriesQuery);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // XP system derived values for sidebar
  const myEntries = entries.filter((e) => e.student_id === me?.id);
  const xp = calculateXP(myEntries);
  const level = calculateLevel(xp);
  const levelName = getLevelName(level);
  const xpProgress = xpToNextLevel(xp);

  const prevEntriesLength = useRef(myEntries.length);

  useEffect(() => {
    if (prevEntriesLength.current !== 0 && prevEntriesLength.current < myEntries.length) {
      const newLevel = calculateLevel(xp);
      const oldLevel = calculateLevel(xp - XP_PER_LOG);
      const streak = currentStreak(myEntries);

      if (newLevel > oldLevel) {
        toast.success(
          `🎉 Level up! You reached Level ${newLevel} — ${getLevelName(newLevel)}`,
          { description: "Keep logging to earn XP and unlock new levels.", duration: 5000 },
        );
      } else {
        toast.success(
          `+${XP_PER_LOG} XP earned${streak > 1 ? ` · ${streak}-day streak 🔥` : ""}`,
          { description: "Log synced successfully.", duration: 4000 },
        );
      }
    }
    prevEntriesLength.current = myEntries.length;
  }, [myEntries.length, xp]);

  useEffect(() => {
    if (!me?.id) return;


    const playNotificationSound = () => {
      try {
        // Check user notification preferences
        const raw = localStorage.getItem("docko_notif_prefs");
        const prefs = raw ? JSON.parse(raw) : { sound: true, dnd: false, vibration: true };
        if (prefs.dnd || prefs.sound === false) return;

        // Vibrate on supported devices
        if (prefs.vibration && navigator.vibrate) navigator.vibrate([80, 40, 80]);

        // A short, pleasant notification "pop" sound using Web Audio API
        const AudioContext =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.5, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.3);
      } catch (e) {
        // Ignore audio errors if blocked by browser policy
      }
    };

    const channel = supabase
      .channel("schema-db-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "entries" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["entries"] });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
          filter: `receiver_id=eq.${me.id}`,
        },
        (payload) => {
          queryClient.invalidateQueries({ queryKey: ["direct_messages"] });
          queryClient.invalidateQueries({ queryKey: ["global_unread_count"] });
          toast("New message", { description: payload.new["body"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "entry_comments" },
        (payload) => {
          if (payload.new["author_id"] !== me.id) {
            queryClient.invalidateQueries({ queryKey: ["log_discussions"] });
            queryClient.invalidateQueries({
              queryKey: ["global_unread_count"],
            });
            playNotificationSound();
            toast("New log comment", { description: payload.new["body"] });
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, me?.id]);

  const roles = me?.roles ?? [];
  const [devActive, setDevActive] = useState(isDevModeActive());
  const [activeRoleOverride, setActiveRoleOverride] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("docko-active-role");
    }
    return null;
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = (e: any) => setDevActive(e.detail.active);
    window.addEventListener("docko:dev-mode-change", handler);
    return () => window.removeEventListener("docko:dev-mode-change", handler);
  }, []);

  // Sync Manager
  useEffect(() => {
    if (!me?.id) return;
    const handleOnline = () => {
      syncOfflineDrafts(me.id);
    };
    
    // Listen for online events
    window.addEventListener("online", handleOnline);
    
    // Also try syncing on mount if online
    if (navigator.onLine) {
      syncOfflineDrafts(me.id);
    }

    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, [me?.id]);

  useEffect(() => {
    const isAdmin = roles.includes("admin");
    const isInstitution = roles.includes("institution");
    const isPending = roles.includes("pending") && !isAdmin && !isInstitution;
    // Institution pending = pending role AND has an institutionId OR institution string set
    const isPendingInstitution =
      isPending && (!!me?.institutionId || !!me?.institution);
    // Standard pending = pending role WITHOUT an institution
    const isPendingStandard =
      isPending && !me?.institutionId && !me?.institution;

    const isMentor = roles.includes("mentor");

    if (isPendingInstitution && pathname !== "/waiting") {
      navigate({ to: "/waiting", replace: true });
    } else if (isPendingStandard && pathname !== "/onboarding") {
      navigate({ to: "/onboarding", replace: true });
    } else if (pathname === "/app") {
      if (isAdmin && !roles.includes("student")) {
        navigate({ to: "/admin", replace: true });
      } else if (isInstitution && !isAdmin && !roles.includes("student")) {
        navigate({ to: "/institution", replace: true });
      } else if (isMentor && !roles.includes("student")) {
        navigate({ to: "/mentor", replace: true });
      }
    }
  }, [roles, pathname, navigate, me]);

  const { data: totalUnreadCount } = useQuery(globalUnreadCountQuery(me?.id));

  const studentNavWithBadge = studentNav.map((n) =>
    n.to === "/app/inbox" ? ({ ...n, badge: totalUnreadCount } as NavItem) : n,
  );
  const mentorNavWithBadge = mentorNav.map((n) =>
    n.to === "/mentor/inbox" ? ({ ...n, badge: totalUnreadCount } as NavItem) : n,
  );
  const institutionNavWithBadge = institutionNav.map((n) =>
    n.to === "/institution/inbox" ? ({ ...n, badge: totalUnreadCount } as NavItem) : n,
  );

  let sections = [
    {
      label: "Student",
      role: "student",
      items: studentNavWithBadge,
      show:
        devActive ||
        roles.includes("student") ||
        (roles.length === 0 &&
          (pathname.startsWith("/app") || pathname === "/")),
    },
    {
      label: "Mentor",
      role: "mentor",
      items: mentorNavWithBadge,
      show:
        devActive ||
        roles.includes("mentor") ||
        (roles.length === 0 && pathname.startsWith("/mentor")),
    },
    {
      label: "Institution",
      role: "institution",
      items: institutionNavWithBadge,
      show:
        devActive ||
        roles.includes("institution") ||
        (roles.length === 0 && pathname.startsWith("/institution")),
    },
    {
      label: "Admin",
      role: "admin",
      items: adminNav,
      show:
        devActive ||
        roles.includes("admin") ||
        (roles.length === 0 && pathname.startsWith("/admin")),
    },
  ].filter((s) => s.show);

  if (activeRoleOverride && roles.includes(activeRoleOverride)) {
    sections = sections.filter((s) => s.role === activeRoleOverride);
  }

  const activeSection =
    sections.find((s) => {
      if (pathname.startsWith("/mentor")) return s.label === "Mentor";
      if (pathname.startsWith("/institution")) return s.label === "Institution";
      if (pathname.startsWith("/admin")) return s.label === "Admin";
      return s.label === "Student";
    }) || sections[0];

  const profileItem = activeSection?.items.find(
    (item) => item.label === "Profile",
  );
  const inboxItem = activeSection?.items.find((item) => item.label === "Inbox");
  const inboxTo =
    inboxItem?.to ||
    (pathname.startsWith("/mentor")
      ? "/mentor/inbox"
      : pathname.startsWith("/institution")
        ? "/institution/inbox"
        : "/app/inbox");

  const bottomNavItems =
    activeSection?.items.filter(
      (item) => item.label !== "Profile" && item.label !== "Inbox",
    ) ?? [];

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link to="/app" className="flex items-center px-1">
        <DockoLogo className="text-2xl" />
      </Link>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
              {section.label}
            </p>
            <NavList items={section.items} />
          </div>
        ))}
      </div>

      {!pathname.startsWith("/admin") && (
        <div className="mt-auto px-2 pb-2">
          <Link
            to="/support"
            activeOptions={{ exact: true }}
            className="press flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground data-[status=active]:shadow-[var(--inset-top)]"
          >
            <LifeBuoy className="size-4" />
            Help & Support
          </Link>
        </div>
      )}
      <div className="raised flex flex-col gap-2 rounded-2xl p-3">
        <div className="flex items-center gap-3">
          <Avatar className="size-9">
            {me?.avatarUrl ? <AvatarImage src={me.avatarUrl} alt="" /> : null}
            <AvatarFallback className="bg-primary-soft text-primary">
              {initials(me?.fullName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {me?.fullName ?? "Loading…"}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {roles.includes("admin")
                ? "System Admin"
                : roles.includes("institution")
                  ? "Institution"
                  : roles.includes("mentor")
                    ? "Mentor"
                    : roles.includes("student")
                      ? `Lv ${level} · ${levelName}`
                      : roles[0]
                        ? roles[0][0]?.toUpperCase() + roles[0].slice(1)
                        : `Lv ${level} · ${levelName}`}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={signOut}
            className="press rounded-xl shrink-0"
            aria-label="Sign out"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
        {(roles.includes("student") || roles.length === 0) && (
          <div className="space-y-1">
            <ProgressBar value={xpProgress.percent} className="h-1" />
            <p className="text-[10px] text-muted-foreground">
              {xp} XP · {xpProgress.current}/{xpProgress.needed} to Level {level + 1}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full max-w-[100vw] bg-background overflow-x-hidden flex flex-col">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar lg:block">
        {sidebar}
      </aside>

      <div className="lg:pl-64 w-full min-w-0 max-w-full flex-1 flex flex-col overflow-x-hidden">
        <header className="sticky top-0 z-20 w-full border-b border-border bg-background/85 backdrop-blur-md">
          {/* Mobile/Tablet header */}
          <div className="flex items-center justify-between px-3 sm:px-4 py-3 lg:hidden w-full max-w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="press focus-visible:outline-none shrink-0"
                    aria-label="Open profile menu"
                  >
                    <Avatar className="size-9 ring-2 ring-primary/20 shrink-0">
                      {me?.avatarUrl ? (
                        <AvatarImage src={me.avatarUrl} alt="" />
                      ) : null}
                      <AvatarFallback className="bg-primary-soft text-[11px] font-bold text-primary">
                        {initials(me?.fullName)}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="w-56 rounded-2xl p-2 shadow-[var(--raise-2)]"
                >
                  <DropdownMenuItem
                    onClick={() => window.location.reload()}
                    className="gap-3 cursor-pointer py-2.5 px-3 rounded-xl font-medium"
                  >
                    <RefreshCw className="size-4.5 text-muted-foreground" />
                    <span>Refresh</span>
                  </DropdownMenuItem>
                  {profileItem && (
                    <DropdownMenuItem
                      asChild
                      className="gap-3 cursor-pointer py-2.5 px-3 rounded-xl font-medium mt-1"
                    >
                      <Link to={profileItem.to}>
                        {React.isValidElement(profileItem.icon)
                          ? React.cloneElement(
                              profileItem.icon as React.ReactElement<any>,
                              { className: "size-4.5 text-muted-foreground" },
                            )
                          : profileItem.icon}
                        <span>{profileItem.label}</span>
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    asChild
                    className="gap-3 cursor-pointer py-2.5 px-3 rounded-xl font-medium mt-1"
                  >
                    <Link to="/support">
                      <LifeBuoy className="size-4.5 text-muted-foreground" />
                      <span>Help & Support</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="my-1.5" />
                  
                  {roles.length > 1 && (
                    <>
                      <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">Switch Role</div>
                      {roles.map(role => (
                        <DropdownMenuItem
                          key={role}
                          onClick={() => {
                            setActiveRoleOverride(role);
                            localStorage.setItem("docko-active-role", role);
                            if (role === "student") navigate({ to: "/app" });
                            if (role === "mentor") navigate({ to: "/mentor" });
                            if (role === "institution") navigate({ to: "/institution" });
                            if (role === "admin") navigate({ to: "/admin" });
                          }}
                          className="gap-3 cursor-pointer py-2.5 px-3 rounded-xl font-medium"
                        >
                          <div className={cn("size-2 rounded-full", activeRoleOverride === role || (!activeRoleOverride && activeSection.role === role) ? "bg-primary" : "bg-transparent")} />
                          <span className="capitalize">{role}</span>
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator className="my-1.5" />
                    </>
                  )}

                  <DropdownMenuItem
                    onClick={signOut}
                    className="gap-3 text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/30 cursor-pointer py-2.5 px-3 rounded-xl font-medium"
                  >
                    <LogOut className="size-4.5" />
                    <span>Log Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <div className="min-w-0 flex flex-col">
                <span className="truncate text-sm font-bold leading-none">
                  {me?.fullName ?? "Loading…"}
                </span>
                <span className="truncate text-[10px] font-medium text-muted-foreground mt-0.5">
                  {roles.includes("admin")
                    ? "System Admin"
                    : roles.includes("institution")
                      ? "Institution"
                      : roles.includes("mentor")
                        ? "Mentor"
                        : roles.includes("student")
                          ? "Student"
                          : roles[0]
                            ? roles[0][0]?.toUpperCase() + roles[0].slice(1)
                            : "Student"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {actions}
              <Button
                asChild
                variant="ghost"
                size="icon"
                className={cn(
                  "relative press size-9 shrink-0 rounded-xl border border-border/60 bg-card/60 hover:bg-accent hover:text-foreground text-muted-foreground transition-all",
                  pathname.endsWith("/inbox") && "bg-primary-soft text-primary border-primary/20",
                )}
                aria-label={`Inbox ${totalUnreadCount ? `(${totalUnreadCount} unread)` : ""}`}
              >
                <Link to={inboxTo}>
                  <MessageSquare className="size-4.5" />
                  {totalUnreadCount !== undefined && totalUnreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex min-w-4 h-4 px-1 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground shadow-xs animate-in zoom-in-50">
                      {totalUnreadCount > 9 ? "9+" : totalUnreadCount}
                    </span>
                  )}
                </Link>
              </Button>
            </div>
          </div>

          {/* Desktop header — standard title + subtitle */}
          <div className="mx-auto hidden max-w-[88rem] items-center gap-3 px-6 py-4 lg:flex">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-semibold tracking-tight">
                {title}
              </h1>
              {subtitle ? (
                <p className="truncate text-sm text-muted-foreground">
                  {subtitle}
                </p>
              ) : null}
            </div>
            {actions}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[88rem] min-w-0 px-3 py-4 sm:px-4 sm:py-6 md:px-6 md:py-8 pb-24 sm:pb-8 flex-1 overflow-x-hidden">
          <div className="lg:hidden mb-4 sm:mb-6 mt-1 px-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{title}</h1>
            {subtitle && (
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">{subtitle}</p>
            )}
          </div>
          {children}
        </main>
      </div>

      {/* Mobile/Tablet Bottom Nav */}
      <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden w-full max-w-[100vw]">
        <BottomNav
          items={bottomNavItems}
          onNavigate={() => window.scrollTo(0, 0)}
        />
      </div>
    </div>
  );
}
