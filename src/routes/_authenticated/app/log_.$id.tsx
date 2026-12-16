import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useParams, Link } from "@tanstack/react-router";
import { ArrowLeft, Clock, MapPin, UserCheck, Loader2 } from "lucide-react";

import { AppShell } from "@/components/docko/app-shell";
import { BentoCard, BentoGrid, StatusChip } from "@/components/docko/bento";
import { PeekComments } from "@/components/docko/entry-card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { formatDay, formatTime, initials } from "@/lib/docko";
import { entryQuery, photoUrlsQuery, meQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/app/log_/$id")({
  component: LogDetailsPage,
});

const FALLBACK_FIELD_PHOTOS = [
  "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800&auto=format&fit=crop&q=80",
];

function getEntryPhoto(entry: any, photoUrl?: string): string {
  if (photoUrl) return photoUrl;
  let hash = 0;
  const str = entry?.id || entry?.title || "field-entry";
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const idx = Math.abs(hash) % FALLBACK_FIELD_PHOTOS.length;
  return FALLBACK_FIELD_PHOTOS[idx]!;
}

function LogDetailsPage() {
  const { id } = Route.useParams();
  const { data: entry, isLoading, error } = useQuery(entryQuery(id));
  
  const { data: urls } = useQuery(photoUrlsQuery(
    [entry?.start_photo_path, entry?.end_photo_path, entry?.photo_path].filter(Boolean) as string[]
  ));
  const photoUrl = entry?.start_photo_path 
    ? urls?.[entry.start_photo_path] 
    : entry?.photo_path 
      ? urls?.[entry.photo_path] 
      : undefined;
  
  if (isLoading) {
    return (
      <AppShell title="Log Details">
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      </AppShell>
    );
  }

  if (error || !entry) {
    return (
      <AppShell title="Log Details">
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-4">
          <p className="text-muted-foreground">Log not found or you don't have permission to view it.</p>
          <Button asChild variant="outline" className="rounded-xl">
            <Link to="/app">Return to Dashboard</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const author = entry.student;
  const displayPhoto = getEntryPhoto(entry, photoUrl);

  const { data: me } = useQuery(meQuery);
  const isPrivileged = me?.roles?.includes("mentor") || me?.roles?.includes("admin") || me?.roles?.includes("institution");
  const backLink = isPrivileged ? "/mentor/logs" : "/app/timeline";

  return (
    <AppShell title="Log Details" subtitle="View full details and discussion">
      <div className="max-w-4xl mx-auto pt-4 pb-12 px-4">
        <Button asChild variant="ghost" className="mb-4 -ml-2 text-muted-foreground hover:text-foreground">
          <Link to={backLink}>
            <ArrowLeft className="size-4 mr-2" />
            Back
          </Link>
        </Button>
        
        <BentoCard className="p-6 sm:p-8 md:p-10 space-y-6 sm:space-y-8">
            <header className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-border/50 pb-6">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {author ? (
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-8 sm:size-10">
                        <AvatarFallback className="bg-primary-soft text-primary font-semibold">
                          {initials(author.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <span className="text-sm font-semibold block">{author.full_name}</span>
                        {author.course ? (
                          <span className="text-xs text-muted-foreground">{author.course}</span>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold tracking-wider uppercase text-primary bg-primary-soft px-2.5 py-1 rounded-full">
                      Field Journal
                    </span>
                  )}
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">{entry.title}</h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    Captured on {formatDay(entry.captured_at)} at {formatTime(entry.captured_at)}
                  </p>
                </div>
              </div>
              
              <div className="shrink-0 flex items-center justify-end">
                <StatusChip status={entry.status} />
              </div>
            </header>

            <div className="sunken overflow-hidden rounded-2xl sm:rounded-3xl w-full bg-muted/20 border border-border/50 max-h-[500px]">
              <img
                src={displayPhoto}
                alt={entry.title}
                className="w-full h-full object-cover max-h-[500px]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2 text-xs font-medium text-foreground">
                <Clock className="size-4 text-primary" />
                <span>{Number(entry.hours)} hours logged</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2 text-xs font-medium text-foreground max-w-full">
                <MapPin className="size-4 text-primary shrink-0" />
                <span className="truncate">
                  {entry.address ??
                    (entry.latitude != null && entry.longitude != null
                      ? `${entry.latitude.toFixed(4)}, ${entry.longitude.toFixed(4)}`
                      : "No location attached")}
                </span>
              </div>
            </div>

            {entry.note && (
              <div className="rounded-2xl bg-muted/30 p-5 sm:p-6 text-sm text-foreground/90 leading-relaxed border border-border/50">
                <span className="font-semibold text-xs text-muted-foreground block mb-2 uppercase tracking-wider">
                  Fieldwork Notes
                </span>
                <p className="whitespace-pre-wrap">{entry.note}</p>
              </div>
            )}

            {entry.review_note && (
              <div className="rounded-2xl bg-warning-soft/70 border border-warning/30 p-5 sm:p-6 text-sm text-warning-foreground leading-relaxed">
                <span className="font-semibold text-xs block mb-2 uppercase tracking-wider">
                  Mentor Sign-off Feedback
                </span>
                <p className="whitespace-pre-wrap">{entry.review_note}</p>
              </div>
            )}
            
            <div className="pt-6 mt-6 border-t border-border/50">
              <PeekComments entryId={entry.id} />
            </div>
          </BentoCard>
      </div>
    </AppShell>
  );
}
