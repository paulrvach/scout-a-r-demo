"use client";

import Image from "next/image";
import { ExternalLink, Music2, Play, Video, X } from "lucide-react";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  candidateImageUrl,
  spotifyLink,
  youtubeLink,
  type Artwork,
} from "@/lib/scout-media";
import { number, type Candidate, type MeasuredArtist } from "@/lib/scouting";
import { cn } from "@/lib/utils";

export function ScoutCover({
  src,
  initials,
  size = initials ? 64 : 44,
  className,
  onImageError,
}: {
  src?: string;
  initials?: string;
  size?: number;
  className?: string;
  onImageError?: (src: string) => void;
}) {
  const [broken, setBroken] = useState<string>();
  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-sm bg-secondary text-muted-foreground",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {src && src !== broken ? (
        <Image
          src={src}
          alt=""
          width={size}
          height={size}
          unoptimized
          className="size-full object-cover"
          onError={() => {
            setBroken(src);
            onImageError?.(src);
          }}
        />
      ) : initials ? (
        <span className="text-base font-semibold">{initials}</span>
      ) : (
        <Music2 className="size-4" />
      )}
    </div>
  );
}

export function SpotifyPlayer({ id, title }: { id: string; title: string }) {
  return (
    <iframe
      key={id}
      className="block h-[152px] w-full rounded-lg border-0"
      src={`https://open.spotify.com/embed/track/${id}`}
      title={`Spotify player for ${title}`}
      allow="encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
    />
  );
}

export function YouTubePlayer({ id, title }: { id: string; title: string }) {
  return (
    <iframe
      key={id}
      className="block aspect-video w-full rounded-lg border border-border bg-black"
      src={`https://www.youtube-nocookie.com/embed/${id}`}
      title={`YouTube player for ${title}`}
      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  );
}

export type ActiveEmbed = {
  kind: "spotify" | "youtube";
  id: string;
  title: string;
  url: string;
  sheet: boolean;
};

export function trackPlatformLabel(url: string) {
  const spotify = spotifyLink(url);
  if (spotify?.kind === "track") return "Spotify";
  if (youtubeLink(url)) return "YouTube";
  try {
    const host = new URL(url).hostname;
    if (host === "music.apple.com") return "Apple Music";
    if (host === "app.soundcharts.com") return "Soundcharts";
  } catch {
    return undefined;
  }
  return undefined;
}

export function ScoutTrackList({
  tracks,
  artwork,
  heading = "Tracks to listen to",
  emptyText = "No track links in this snapshot.",
  compact = false,
}: {
  tracks: Candidate["tracks"];
  artwork: Artwork;
  heading?: string | null;
  emptyText?: string;
  compact?: boolean;
}) {
  const area = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<ActiveEmbed>();

  return (
    <div ref={area} className="space-y-2">
      {heading && <h4 className="text-xs font-semibold">{heading}</h4>}
      {tracks.length > 0 ? (
        <ItemGroup className="gap-2">
          {tracks.map((track) => {
            const spotify = spotifyLink(track.url);
            const playableSpotify =
              spotify?.kind === "track" ? spotify : undefined;
            const playableYouTube = youtubeLink(track.url);
            const playable = playableSpotify
              ? { kind: "spotify" as const, id: playableSpotify.id, url: playableSpotify.url }
              : playableYouTube
                ? { kind: "youtube" as const, id: playableYouTube.id, url: playableYouTube.url }
                : undefined;
            const selected =
              !!playable &&
              player?.kind === playable.kind &&
              player.id === playable.id;
            const platform = trackPlatformLabel(track.url);
            const coverSrc = playableSpotify
              ? artwork[playableSpotify.url]
              : undefined;
            return (
              <Item
                key={track.url}
                variant="outline"
                size={compact ? "xs" : "sm"}
                className="flex-nowrap bg-card/60"
              >
                <ItemMedia>
                  {playableYouTube ? (
                    <div
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-sm bg-secondary text-muted-foreground"
                    >
                      <Video className="size-4" />
                    </div>
                  ) : (
                    <ScoutCover src={coverSrc} size={compact ? 38 : 44} />
                  )}
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="w-full min-w-0">
                    <a
                      href={track.url}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate hover:underline underline-offset-3 focus-visible:outline-2"
                    >
                      {track.title}
                    </a>
                  </ItemTitle>
                  <ItemDescription className="line-clamp-1 text-xs">
                    <a
                      href={track.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 no-underline hover:text-foreground"
                    >
                      {platform ? `Open on ${platform}` : "Open track"}
                      <ExternalLink
                        aria-hidden="true"
                        className="size-3 shrink-0"
                      />
                    </a>
                  </ItemDescription>
                </ItemContent>
                {playable && (
                  <ItemActions>
                    <Button
                      variant={selected ? "default" : "outline"}
                      size="icon-sm"
                      aria-expanded={selected}
                      aria-label={`${selected ? "Close" : "Open"} ${playable.kind === "spotify" ? "Spotify" : "YouTube"} player for ${track.title}`}
                      title={selected ? "Close player" : "Play inline"}
                      onClick={() =>
                        setPlayer(
                          selected
                            ? undefined
                            : {
                                ...playable,
                                title: track.title,
                                sheet: (area.current?.clientWidth ?? 0) < 280,
                              },
                        )
                      }
                    >
                      {selected ? (
                        <X aria-hidden="true" />
                      ) : (
                        <Play aria-hidden="true" />
                      )}
                    </Button>
                  </ItemActions>
                )}
              </Item>
            );
          })}
        </ItemGroup>
      ) : (
        <p className="text-xs text-muted-foreground">{emptyText}</p>
      )}
      {player && !player.sheet && (
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="outline">
              {player.kind === "spotify" ? "Spotify" : "YouTube"} ·{" "}
              {player.title}
            </Badge>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setPlayer(undefined)}
            >
              Close
            </Button>
          </div>
          {player.kind === "spotify" ? (
            <SpotifyPlayer id={player.id} title={player.title} />
          ) : (
            <YouTubePlayer id={player.id} title={player.title} />
          )}
        </div>
      )}
      {player?.sheet && (
        <Sheet
          open
          onOpenChange={(open) => {
            if (!open) setPlayer(undefined);
          }}
        >
          <SheetContent side="bottom" className="mx-auto max-w-lg pb-3">
            <SheetHeader>
              <SheetTitle>{player.title}</SheetTitle>
              <SheetDescription>
                {player.kind === "spotify"
                  ? "Spotify player"
                  : "YouTube player"}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-2 px-3">
              {player.kind === "spotify" ? (
                <SpotifyPlayer id={player.id} title={player.title} />
              ) : (
                <YouTubePlayer id={player.id} title={player.title} />
              )}
              <a
                href={player.url}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-info underline-offset-3 hover:underline"
              >
                Open on {player.kind === "spotify" ? "Spotify" : "YouTube"}
              </a>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

export function ScoutListening({
  row,
  artwork,
  referenceName,
  showHeader = true,
  heading = "Tracks to listen to",
  className,
}: {
  row: MeasuredArtist;
  artwork: Artwork;
  referenceName?: string;
  showHeader?: boolean;
  heading?: string | null;
  className?: string;
}) {
  const { artist, latest } = row;
  const profile = spotifyLink(artist.sourceUrl);
  const image =
    (profile?.kind === "artist" ? artwork[profile.url] : undefined) ??
    candidateImageUrl(artist.imageUrl);
  const discovery = referenceName
    ? `Reference lead via ${referenceName}`
    : artist.routes.includes("lookup")
      ? "Artist lookup"
      : artist.routes.includes("absolute") &&
          artist.routes.includes("percentage")
        ? "Net and percentage growth"
        : artist.routes.includes("absolute")
          ? "Net listener growth"
          : "Percentage listener growth";

  return (
    <section
      aria-label={`Listen to ${artist.name}`}
      className={cn(
        "space-y-3",
        showHeader && "border-t border-border pt-4",
        className,
      )}
    >
      {showHeader && (
        <div className="flex min-w-0 items-center gap-3">
          {profile?.kind === "artist" ? (
            <a
              href={profile.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${artist.name} on Spotify`}
              className="shrink-0 rounded-sm focus-visible:outline-2"
            >
              <ScoutCover
                src={image}
                initials={artist.name.slice(0, 2).toUpperCase()}
              />
            </a>
          ) : (
            <ScoutCover
              src={image}
              initials={artist.name.slice(0, 2).toUpperCase()}
            />
          )}
          <div className="min-w-0 space-y-0.5">
            <h3 className="break-words text-base font-semibold">
              {artist.name}
            </h3>
            <p className="text-xs text-muted-foreground">{discovery}</p>
            {latest && (
              <p className="text-xs text-muted-foreground">
                {number.format(latest.value)} Spotify monthly listeners ·{" "}
                <time dateTime={latest.date}>{latest.date}</time> UTC
              </p>
            )}
          </div>
        </div>
      )}
      <ScoutTrackList
        tracks={artist.tracks}
        artwork={artwork}
        heading={heading}
      />
    </section>
  );
}
