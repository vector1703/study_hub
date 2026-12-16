import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Send,
  User as UserIcon,
  Loader2,
  MessageSquare,
  ArrowLeft,
  PenLine,
  FileText,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

import { AppShell } from "@/components/docko/app-shell";
import { BentoCard, BentoGrid } from "@/components/docko/bento";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { initials } from "@/lib/docko";
import { meQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

type ChatTarget =
  | {
      type: "contact";
      id: string;
      full_name: string;
      avatar_url: string;
      role: string;
      unreadCount: number;
    }
  | {
      type: "log";
      id: string;
      entryId: string;
      entryTitle: string;
      lastCommentAt: string;
      comments: any[];
    };

export function InboxView({
  role,
}: {
  role: "student" | "mentor" | "institution";
}) {
  const queryClient = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const [activeTargetId, setActiveTargetId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: contacts, isLoading: loadingContacts } = useQuery({
    queryKey: ["message_contacts"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_message_contacts");
      if (error) throw error;

      const uniqueContacts = Array.from(
        new Map(data?.map((c: any) => [c.id, c])).values(),
      );
      return uniqueContacts as {
        id: string;
        full_name: string;
        avatar_url: string;
        role: string;
      }[];
    },
  });

  const { data: logDiscussions, isLoading: loadingLogs } = useQuery({
    queryKey: ["log_discussions", me?.id],
    queryFn: async () => {
      if (!me) return [];
      const { data, error } = await supabase
        .from("entry_comments")
        .select(
          "*, entry:entries(id, title), author:profiles!entry_comments_author_profile_fkey(full_name, avatar_url)",
        )
        .order("created_at", { ascending: false })
        .limit(100); // Only pull the latest 100 comments to prevent massive payload

      if (error) throw error;

      const grouped = new Map<string, any>();
      for (const c of data) {
        if (!grouped.has(c.entry_id)) {
          grouped.set(c.entry_id, {
            type: "log",
            id: `log-${c.entry_id}`,
            entryId: c.entry_id,
            entryTitle: (c.entry as any)?.title || "Log",
            lastCommentAt: c.created_at,
            comments: [],
          });
        }
        grouped.get(c.entry_id).comments.unshift(c);
      }
      // Only keep the 15 most recently active discussions
      return Array.from(grouped.values()).slice(0, 15) as ChatTarget[];
    },
    enabled: !!me,
  });

  const { data: unreadCounts } = useQuery({
    queryKey: ["direct_messages", "unread_counts"],
    queryFn: async () => {
      if (!me) return {};
      const { data, error } = await supabase
        .from("direct_messages")
        .select("sender_id")
        .eq("receiver_id", me.id)
        .is("read_at", null);
      if (error) return {};

      const counts: Record<string, number> = {};
      for (const msg of data) {
        counts[msg.sender_id] = (counts[msg.sender_id] || 0) + 1;
      }
      return counts;
    },
    enabled: !!me,
    refetchInterval: 10000,
  });

  const unifiedTargets: ChatTarget[] = [
    ...(contacts?.map((c) => ({
      type: "contact" as const,
      id: c.id,
      full_name: c.full_name,
      avatar_url: c.avatar_url,
      role: c.role,
      unreadCount: unreadCounts?.[c.id] || 0,
    })) || []),
    ...(logDiscussions || []),
  ];

  const activeTarget = unifiedTargets.find((t) => t.id === activeTargetId);
  const isLog = activeTarget?.type === "log";

  const { data: messages, isLoading: loadingMessages } = useQuery({
    queryKey: ["direct_messages", activeTargetId],
    queryFn: async () => {
      if (!activeTargetId || !me || isLog) return [];
      const { data, error } = await supabase
        .from("direct_messages")
        .select("*")
        .or(
          `and(sender_id.eq.${me.id},receiver_id.eq.${activeTargetId}),and(sender_id.eq.${activeTargetId},receiver_id.eq.${me.id})`,
        )
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!activeTargetId && !!me && !isLog,
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }

    // Mark direct messages as read
    if (!isLog && messages && messages.length > 0 && me && activeTargetId) {
      const unreadIds = messages
        .filter((m) => m.receiver_id === me.id && m.read_at === null)
        .map((m) => m.id);

      if (unreadIds.length > 0) {
        supabase
          .from("direct_messages")
          .update({ read_at: new Date().toISOString() })
          .in("id", unreadIds)
          .then(() => {
            queryClient.invalidateQueries({
              queryKey: ["direct_messages", "unread_counts"],
            });
            queryClient.invalidateQueries({
              queryKey: ["global_unread_count"],
            });
          });
      }
    }
  }, [messages, isLog, me, activeTargetId, queryClient, activeTarget]);

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      if (!activeTargetId || !me || !activeTarget) return;

      if (activeTarget.type === "contact") {
        const { error } = await supabase.from("direct_messages").insert({
          sender_id: me.id,
          receiver_id: activeTargetId,
          body: content,
        });
        if (error) throw error;
      } else if (activeTarget.type === "log") {
        const { error } = await supabase.from("entry_comments").insert({
          author_id: me.id,
          entry_id: activeTarget.entryId,
          body: content,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      if (isLog) {
        queryClient.invalidateQueries({
          queryKey: ["log_discussions", me?.id],
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: ["direct_messages", activeTargetId],
        });
      }
      setMessage("");
    },
  });

  return (
    <AppShell
      title="Inbox"
      subtitle={
        role === "student"
          ? "Chat with your mentors"
          : role === "mentor"
            ? "Chat with your students and institution"
            : "Chat with your mentors"
      }
    >
      <div className="max-w-6xl mx-auto pt-4 pb-12 px-4 h-[calc(100vh-120px)] min-h-[600px]">
        <BentoGrid className="h-full">
          {/* Contacts List */}
          <BentoCard
            className={cn(
              "col-span-2 md:col-span-4 lg:col-span-2 p-0 flex flex-col h-full overflow-hidden",
              activeTargetId ? "hidden lg:flex" : "flex",
            )}
          >
            <div className="p-4 border-b border-border/50">
              <h2 className="text-base font-semibold tracking-tight">
                Discussions
              </h2>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {loadingContacts || loadingLogs ? (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <Loader2 className="animate-spin size-5" />
                </div>
              ) : unifiedTargets.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  <MessageSquare className="mx-auto size-8 text-muted-foreground/30 mb-2" />
                  No messages found
                </div>
              ) : (
                unifiedTargets.map((target) => {
                  if (target.type === "contact") {
                    const c = target;
                    return (
                      <button
                        key={c.id}
                        onClick={() => setActiveTargetId(c.id)}
                        className={cn(
                          "w-full text-left p-3 rounded-2xl flex items-center justify-between gap-3 transition-colors",
                          activeTargetId === c.id
                            ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[var(--inset-top)]"
                            : "hover:bg-muted/50",
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="size-10 shrink-0 ring-2 ring-transparent">
                            <AvatarImage src={c.avatar_url || ""} />
                            <AvatarFallback className="bg-primary-soft text-primary font-bold">
                              {initials(c.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-sm truncate">
                              {c.full_name}
                            </p>
                            <p className="text-xs text-muted-foreground uppercase tracking-widest">
                              {c.role}
                            </p>
                          </div>
                        </div>
                        {c.unreadCount > 0 && (
                          <span className="bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                            {c.unreadCount}
                          </span>
                        )}
                      </button>
                    );
                  } else {
                    const l = target;
                    return (
                      <button
                        key={l.id}
                        onClick={() => setActiveTargetId(l.id)}
                        className={cn(
                          "w-full text-left p-3 rounded-2xl flex items-center justify-between gap-3 transition-colors",
                          activeTargetId === l.id
                            ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[var(--inset-top)]"
                            : "hover:bg-muted/50",
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="size-10 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                            <FileText className="size-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-sm truncate">
                              {l.entryTitle}
                            </p>
                            <p className="text-xs text-muted-foreground uppercase tracking-widest truncate">
                              Log Discussion
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  }
                })
              )}
            </div>
          </BentoCard>

          {/* Chat Pane */}
          <BentoCard
            className={cn(
              "col-span-2 md:col-span-4 lg:col-span-4 p-0 flex flex-col h-full overflow-hidden",
              !activeTargetId ? "hidden lg:flex" : "flex",
            )}
          >
            {!activeTargetId ? (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8 text-center">
                <MessageSquare className="size-12 opacity-20 mb-4" />
                <p className="font-medium text-foreground">
                  Select a conversation
                </p>
                <p className="text-sm">
                  Choose someone or a log from the list to start messaging.
                </p>
              </div>
            ) : (
              <>
                {/* Chat Header */}
                <div className="p-4 border-b border-border/50 flex items-center gap-3 bg-muted/5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden shrink-0 -ml-2 press"
                    onClick={() => setActiveTargetId(null)}
                  >
                    <ArrowLeft className="size-4" />
                  </Button>

                  {activeTarget?.type === "contact" ? (
                    <>
                      <Avatar className="size-10">
                        <AvatarImage src={activeTarget.avatar_url} />
                        <AvatarFallback>
                          {initials(activeTarget.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-semibold">
                          {activeTarget.full_name}
                        </h3>
                        <p className="text-[11px] text-muted-foreground capitalize">
                          {activeTarget.role}
                        </p>
                      </div>
                    </>
                  ) : activeTarget?.type === "log" ? (
                    <>
                      <div className="size-10 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                        <FileText className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold truncate">
                          {activeTarget.entryTitle}
                        </h3>
                        <Link
                          to={`/app/log/$id`}
                          params={{ id: activeTarget.entryId }}
                          className="text-[11px] text-primary hover:underline flex items-center gap-1 font-medium mt-0.5"
                        >
                          View full log details &rarr;
                        </Link>
                      </div>
                    </>
                  ) : null}
                </div>

                {/* Messages Area */}
                <div
                  className="flex-1 overflow-y-auto p-4 space-y-4"
                  ref={scrollRef}
                >
                  {loadingMessages ? (
                    <div className="flex justify-center p-4">
                      <Loader2 className="animate-spin size-5 text-muted-foreground" />
                    </div>
                  ) : (
                    (() => {
                      const activeMessages = isLog
                        ? activeTarget?.comments
                        : messages;
                      if (!activeMessages || activeMessages.length === 0) {
                        return (
                          <div className="text-center text-sm text-muted-foreground mt-10">
                            No messages yet. Say hi!
                          </div>
                        );
                      }

                      let lastDateStr = "";
                      const todayStr = new Date().toLocaleDateString(
                        undefined,
                        { month: "short", day: "numeric", year: "numeric" },
                      );
                      const yesterday = new Date();
                      yesterday.setDate(yesterday.getDate() - 1);
                      const yesterdayStr = yesterday.toLocaleDateString(
                        undefined,
                        { month: "short", day: "numeric", year: "numeric" },
                      );

                      return activeMessages.map((msg: any) => {
                        const senderId = isLog ? msg.author_id : msg.sender_id;
                        const isMe = senderId === me?.id;
                        const authorName = isLog ? msg.author?.full_name : null;

                        const msgDate = new Date(msg.created_at);
                        const rawDateStr = msgDate.toLocaleDateString(
                          undefined,
                          { month: "short", day: "numeric", year: "numeric" },
                        );

                        let displayDateStr = rawDateStr;
                        if (rawDateStr === todayStr) displayDateStr = "Today";
                        else if (rawDateStr === yesterdayStr)
                          displayDateStr = "Yesterday";

                        const showDateBreak = rawDateStr !== lastDateStr;
                        lastDateStr = rawDateStr;

                        return (
                          <div key={msg.id} className="flex flex-col">
                            {showDateBreak && (
                              <div className="flex justify-center my-4">
                                <span className="bg-muted px-3 py-1 rounded-full text-[10px] font-bold text-muted-foreground tracking-widest uppercase shadow-sm border border-border/50">
                                  {displayDateStr}
                                </span>
                              </div>
                            )}
                            <div
                              className={cn(
                                "flex flex-col",
                                isMe ? "items-end" : "items-start",
                              )}
                            >
                              {isLog && !isMe && authorName && (
                                <span className="text-[10px] text-muted-foreground mb-1 ml-1 font-medium">
                                  {authorName}
                                </span>
                              )}
                              <div
                                className={cn(
                                  "max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm",
                                  isMe
                                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                                    : "bg-muted text-foreground rounded-tl-sm",
                                )}
                              >
                                {isLog ? msg.body : msg.content}
                                <div
                                  className={cn(
                                    "text-[9px] mt-1.5 opacity-70",
                                    isMe
                                      ? "text-primary-foreground/80 text-right"
                                      : "text-muted-foreground/80 text-right",
                                  )}
                                >
                                  {msgDate.toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      });
                    })()
                  )}
                </div>

                {/* Input Area */}
                <div className="p-4 border-t border-border/50">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (message.trim() && !sendMessage.isPending) {
                        sendMessage.mutate(message.trim());
                      }
                    }}
                    className="flex gap-2"
                  >
                    <Input
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Type a message..."
                      className="rounded-full bg-background border-border h-11"
                      disabled={sendMessage.isPending}
                    />
                    <Button
                      type="submit"
                      disabled={!message.trim() || sendMessage.isPending}
                      className="shrink-0 rounded-full size-11 p-0 press"
                    >
                      {sendMessage.isPending ? (
                        <Loader2 className="animate-spin size-4" />
                      ) : (
                        <Send className="size-4" />
                      )}
                    </Button>
                  </form>
                </div>
              </>
            )}
          </BentoCard>
        </BentoGrid>
      </div>
    </AppShell>
  );
}
