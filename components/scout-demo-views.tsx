"use client";

import { useQuery } from "convex/react";
import {
  ArrowRight,
  Calendar,
  Clock,
  Compass,
  Disc3,
  ExternalLink,
  Headphones,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { useState } from "react";
import { ReleaseAudienceChart } from "@/components/scout-charts";
import {
  ScoutCover,
  ScoutTrackList,
  SpotifyPlayer,
  YouTubePlayer,
} from "@/components/scout-listening";
import { changeClass } from "@/components/scout-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  candidateImageUrl,
  spotifyLink,
  youtubeLink,
  type Artwork,
} from "@/lib/scout-media";
import {
  audienceChanges,
  measureArtist,
  number,
  signed,
  type Candidate,
  type Preset,
  type ScoutContext,
  type Snapshot,
} from "@/lib/scouting";
import { cn } from "@/lib/utils";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function formatUtcDate(date: string) {
  return dateFormat.format(new Date(`${date}T00:00:00Z`));
}

const tasteRefinements = [
  "More hazy shoegaze guitars",
  "More upfront vocal melody",
  "Earlier stage under 250k listeners",
];

function artistPortrait(artist: Candidate, artwork: Artwork) {
  const profile = spotifyLink(artist.sourceUrl);
  return (
    (profile?.kind === "artist" ? artwork[profile.url] : undefined) ??
    candidateImageUrl(artist.imageUrl)
  );
}

function releaseLinkLabel(url: string) {
  try {
    const host = new URL(url).hostname;
    if (host === "music.apple.com") return "Apple Music";
    if (host === "open.spotify.com") return "Spotify";
    if (host === "app.soundcharts.com") return "Soundcharts";
  } catch {
    return "Release link";
  }
  return "Release link";
}

function trackArt(trackUrl: string | undefined, artwork: Artwork) {
  const track = spotifyLink(trackUrl);
  return track?.kind === "track" ? artwork[track.url] : undefined;
}

export function ReferenceLeadChatCard({
  snapshot,
  runKey,
  preset,
  artistId,
  artwork,
  readOnly,
  running,
  onOpenResults,
  onSendPrompt,
}: {
  snapshot: Snapshot;
  runKey: string;
  preset: Preset;
  artistId: string;
  artwork: Artwork;
  readOnly: boolean;
  running: boolean;
  onOpenResults: (next: ScoutContext) => void;
  onSendPrompt: (text: string) => void;
}) {
  const [playingTrack, setPlayingTrack] = useState<{
    kind: "spotify" | "youtube";
    id: string;
    title: string;
    artistName: string;
  }>();

  const lead =
    snapshot.candidates.find((item) => item.id === artistId) ??
    snapshot.candidates.find((item) => item.id === snapshot.reference?.artistId) ??
    snapshot.candidates[0];
  const seed =
    snapshot.candidates.find(
      (item) =>
        item.id !== lead.id &&
        (snapshot.reference?.name
          ? item.name.toLowerCase() === snapshot.reference.name.toLowerCase()
          : item.routes.includes("lookup") && !item.routes.includes("reference")),
    ) ??
    (snapshot.candidates.length === 2
      ? snapshot.candidates.find((item) => item.id !== lead.id)
      : undefined);
  const leads = [
    lead,
    ...snapshot.candidates.filter(
      (item) => item.id !== lead.id && item.id !== seed?.id,
    ),
  ].slice(0, 3);

  const leadMeasured = measureArtist(lead, snapshot.asOf);
  const leadChanges = audienceChanges(lead, snapshot.asOf);
  const pairs = [
    ...(seed ? [{ role: "Seed" as const, artist: seed }] : []),
    ...leads.map((artist) => ({ role: "Lead" as const, artist })),
  ];

  return (
    <Card
      size="sm"
      className="min-w-0 whitespace-normal bg-background ring-border"
    >
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">
              <Compass aria-hidden="true" />{" "}
              {leads.length > 1 ? "Listening leads" : "Listening lead"}
            </Badge>
            <CardTitle className="text-sm">
              {leads.length > 1
                ? `${seed ? `${seed.name} → ` : ""}${leads.length} similar leads`
                : seed
                  ? `${seed.name} → ${lead.name}`
                  : lead.name}
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-muted-foreground">
            {snapshot.asOf} UTC
          </Badge>
        </div>
        {leadMeasured.latest && (
          <p className="text-xs text-muted-foreground tabular-nums">
            {lead.name} · {number.format(leadMeasured.latest.value)} monthly
            listeners
            {leadChanges.week?.percent != null && (
              <>
                {" · "}
                <span className={changeClass(leadChanges.week.percent)}>
                  {signed.format(leadChanges.week.percent)}%
                </span>{" "}
                in latest 7 days
              </>
            )}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        <ItemGroup className="gap-2">
          {pairs.map(({ role, artist }) => {
            const firstTrack = artist.tracks[0];
            const spotifyTrack = spotifyLink(firstTrack?.url);
            const youtubeTrack = youtubeLink(firstTrack?.url);
            const playable =
              spotifyTrack?.kind === "track"
                ? { kind: "spotify" as const, id: spotifyTrack.id }
                : youtubeTrack
                  ? { kind: "youtube" as const, id: youtubeTrack.id }
                  : undefined;
            const isPlaying =
              Boolean(playable) &&
              playingTrack?.kind === playable?.kind &&
              playingTrack?.id === playable?.id;
            const cover =
              trackArt(firstTrack?.url, artwork) ??
              artistPortrait(artist, artwork);
            return (
              <Item
                key={artist.id}
                variant={role === "Lead" ? "outline" : "muted"}
                size="sm"
                className={cn(
                  "flex-nowrap",
                  role === "Lead" && "border-info/35 bg-info-subtle/20",
                )}
              >
                <ItemMedia>
                  <ScoutCover
                    src={cover}
                    initials={artist.name.slice(0, 2).toUpperCase()}
                    size={42}
                  />
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={role === "Lead" ? "info" : "secondary"}
                      className="h-4 px-1.5 text-[10px]"
                    >
                      {role}
                    </Badge>
                    <ItemTitle className="truncate">{artist.name}</ItemTitle>
                  </div>
                  <ItemDescription className="line-clamp-1 text-xs">
                    {firstTrack ? firstTrack.title : "Open in Results"}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  {playable && firstTrack ? (
                    <Button
                      variant={isPlaying ? "default" : "outline"}
                      size="icon-sm"
                      aria-expanded={isPlaying}
                      aria-label={`${isPlaying ? "Close" : "Play"} ${firstTrack.title} by ${artist.name}`}
                      onClick={() =>
                        setPlayingTrack(
                          isPlaying
                            ? undefined
                            : {
                                kind: playable.kind,
                                id: playable.id,
                                title: firstTrack.title,
                                artistName: artist.name,
                              },
                        )
                      }
                    >
                      {isPlaying ? (
                        <X aria-hidden="true" />
                      ) : (
                        <Play aria-hidden="true" />
                      )}
                    </Button>
                  ) : firstTrack ? (
                    <Button
                      asChild
                      variant="outline"
                      size="icon-sm"
                      aria-label={`Open ${firstTrack.title} by ${artist.name}`}
                    >
                      <a
                        href={firstTrack.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink aria-hidden="true" />
                      </a>
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Inspect ${artist.name} in Results`}
                    onClick={() =>
                      onOpenResults({
                        runKey,
                        preset,
                        artistId: artist.id,
                        viewKind: "reference-lead",
                      })
                    }
                  >
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>

        {playingTrack && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="outline">
                {playingTrack.kind === "spotify" ? "Spotify" : "YouTube"} ·{" "}
                {playingTrack.artistName} — {playingTrack.title}
              </Badge>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setPlayingTrack(undefined)}
              >
                Close
              </Button>
            </div>
            {playingTrack.kind === "spotify" ? (
              <SpotifyPlayer id={playingTrack.id} title={playingTrack.title} />
            ) : (
              <YouTubePlayer id={playingTrack.id} title={playingTrack.title} />
            )}
          </div>
        )}

        <Separator />

        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Sparkles aria-hidden="true" className="size-3.5" />
            Refine what you want more of
          </p>
          <div className="flex flex-wrap gap-1.5">
            {tasteRefinements.map((chip) => (
              <Button
                key={chip}
                type="button"
                variant="outline"
                size="xs"
                disabled={readOnly || running}
                title={
                  readOnly
                    ? "Choose Use this demo to refine with Scout"
                    : undefined
                }
                onClick={() =>
                  onSendPrompt(
                    `I want ${chip.toLowerCase()} from ${seed?.name ?? "this sound"}. Who else should I hear?`,
                  )
                }
              >
                {chip}
              </Button>
            ))}
          </div>
          {readOnly && (
            <p className="text-xs text-muted-foreground">
              Choose Use this demo to send a taste refinement to Scout.
            </p>
          )}
        </div>
      </CardContent>

      <CardFooter className="justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          Spotify listening affinity · Deal availability unverified
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            onOpenResults({
              runKey,
              preset,
              artistId: lead.id,
              viewKind: "reference-lead",
            })
          }
        >
          Open workbench <ArrowRight aria-hidden="true" />
        </Button>
      </CardFooter>
    </Card>
  );
}

export function ReleaseReviewChatCard({
  snapshot,
  runKey,
  preset,
  artistId,
  artwork,
  onOpenResults,
}: {
  snapshot: Snapshot;
  runKey: string;
  preset: Preset;
  artistId: string;
  artwork: Artwork;
  onOpenResults: (next: ScoutContext) => void;
}) {
  const artist =
    snapshot.candidates.find((item) => item.id === artistId) ??
    snapshot.candidates[0];
  const changes = audienceChanges(artist, snapshot.asOf);
  const release = changes.releases[0];
  const portrait = artistPortrait(artist, artwork);

  const kpis = [
    {
      label: release ? `Since ${formatUtcDate(release.event.date)}` : "Since release",
      change: release?.change ?? null,
      highlight: false,
    },
    {
      label: "Latest 7 days",
      change: changes.week,
      highlight: Boolean(changes.week && changes.week.net > 0),
    },
    {
      label: "30-day window",
      change: changes.month,
      highlight: false,
    },
  ];

  return (
    <Card
      size="sm"
      className="min-w-0 whitespace-normal bg-background ring-border"
    >
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="warning">
            <Calendar aria-hidden="true" /> Release review
          </Badge>
          <Badge variant="outline" className="text-muted-foreground">
            Soundcharts · {snapshot.asOf} UTC
          </Badge>
        </div>
        <div className="flex min-w-0 items-center gap-3 pt-1">
          <ScoutCover
            src={portrait}
            initials={artist.name.slice(0, 2).toUpperCase()}
            size={42}
          />
          <div className="min-w-0 flex-1">
            <CardTitle className="truncate">
              {release ? release.event.title : `${artist.name} · Release window`}
            </CardTitle>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>{artist.name}</span>
              {release && (
                <span>· Released {formatUtcDate(release.event.date)}</span>
              )}
              {release?.event.url && (
                <a
                  href={release.event.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-info hover:underline underline-offset-3"
                >
                  {releaseLinkLabel(release.event.url)}{" "}
                  <ExternalLink aria-hidden="true" className="size-3" />
                </a>
              )}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-3">
          {kpis.map(({ label, change, highlight }) => (
            <div
              key={label}
              className={cn(
                "rounded-lg border border-border bg-card/70 px-3 py-2",
                highlight && "border-success/35 bg-success-subtle/30",
              )}
            >
              <p className="text-[11px] font-medium text-muted-foreground">
                {label}
              </p>
              <p
                className={cn(
                  "mt-0.5 text-sm font-semibold tabular-nums",
                  changeClass(change?.net),
                )}
              >
                {change
                  ? `${signed.format(change.net)}${change.percent === null ? "" : ` (${signed.format(change.percent)}%)`}`
                  : "Unavailable"}
              </p>
              {change && (
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  {change.start.date.slice(5)} → {change.end.date.slice(5)}
                </p>
              )}
            </div>
          ))}
        </div>

        <ReleaseAudienceChart
          primary={artist}
          asOf={snapshot.asOf}
          showTable={false}
        />
      </CardContent>

      <CardFooter className="justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Disc3 aria-hidden="true" className="size-3.5" />
          {changes.latest
            ? `${number.format(changes.latest.value)} latest monthly listeners`
            : "Artist-wide Spotify monthly listeners"}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            onOpenResults({
              runKey,
              preset,
              artistId: artist.id,
              viewKind: "release-review",
            })
          }
        >
          Inspect release <ArrowRight aria-hidden="true" />
        </Button>
      </CardFooter>
    </Card>
  );
}

export function ListeningNoteChatCard({
  sessionId,
  snapshot,
  runKey,
  preset,
  artistId,
  artwork,
  readOnly,
  onOpenResults,
}: {
  sessionId: Id<"researchSessions">;
  snapshot: Snapshot;
  runKey: string;
  preset: Preset;
  artistId: string;
  artwork: Artwork;
  readOnly: boolean;
  onOpenResults: (next: ScoutContext) => void;
}) {
  const artist =
    snapshot.candidates.find((item) => item.id === artistId) ??
    snapshot.candidates[0];
  const memory = useQuery(api.research.listeningMemory, {
    sessionId,
    artistId: artist.id,
  });
  const activeNote = memory?.[0];
  const portrait = artistPortrait(artist, artwork);

  return (
    <Card
      size="sm"
      className="min-w-0 whitespace-normal bg-background ring-border"
    >
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={activeNote && !activeNote.example ? "success" : "secondary"}
            >
              <Headphones aria-hidden="true" />
              {activeNote && !activeNote.example
                ? "Your listening note"
                : "Example listening note"}
            </Badge>
            {activeNote && (
              <Badge
                variant={activeNote.decision === "listen" ? "info" : "warning"}
              >
                {activeNote.decision === "listen" ? "Listen" : "Watch"}
              </Badge>
            )}
          </div>
          {activeNote?.evidenceAsOf && (
            <Badge variant="outline" className="text-muted-foreground">
              Evidence · {activeNote.evidenceAsOf}
            </Badge>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-3 pt-1">
          <ScoutCover
            src={portrait}
            initials={artist.name.slice(0, 2).toUpperCase()}
            size={42}
          />
          <div className="min-w-0 flex-1">
            <CardTitle className="truncate">{artist.name}</CardTitle>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {activeNote?.recording ?? "Listening memory"}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {memory === undefined ? (
          <p role="status" className="text-xs text-muted-foreground">
            Loading listening memory…
          </p>
        ) : activeNote ? (
          <div className="space-y-2.5">
            <blockquote className="rounded-lg border border-border border-l-2 border-l-chart-3 bg-muted/40 px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
              “{activeNote.note}”
            </blockquote>
            <div className="flex items-start gap-2 rounded-lg border border-border/70 bg-card/60 px-3 py-2 text-xs">
              <Clock
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
              />
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">
                  Revisit when:{" "}
                </span>
                {activeNote.revisit}
              </p>
            </div>
            {memory.length > 1 && (
              <p className="text-xs text-muted-foreground">
                +{memory.length - 1} earlier{" "}
                {memory.length - 1 === 1 ? "note" : "notes"} in Results
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No listening note saved for {artist.name} yet.
          </p>
        )}

        {artist.tracks.length > 0 && (
          <>
            <Separator />
            <ScoutTrackList
              tracks={artist.tracks}
              artwork={artwork}
              heading="Performances to compare"
              compact
            />
          </>
        )}
      </CardContent>

      <CardFooter className="justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {readOnly
            ? "Choose Use this demo to save your own note"
            : "Saved to this browser workspace"}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            onOpenResults({
              runKey,
              preset,
              artistId: artist.id,
              viewKind: "listening-note",
            })
          }
        >
          {readOnly ? "Open listening workspace" : "Edit note in Results"}{" "}
          <ArrowRight aria-hidden="true" />
        </Button>
      </CardFooter>
    </Card>
  );
}
