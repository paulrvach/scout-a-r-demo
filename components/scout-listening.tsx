"use client";

import Image from "next/image";
import { ExternalLink, Music2, Play, X } from "lucide-react";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { spotifyLink, type Artwork } from "@/lib/scout-media";
import { number, type MeasuredArtist } from "@/lib/scouting";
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
          className="size-full object-contain"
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

function SpotifyPlayer({ id, title }: { id: string; title: string }) {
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

export function ScoutListening({
  row,
  artwork,
  referenceName,
}: {
  row: MeasuredArtist;
  artwork: Artwork;
  referenceName?: string;
}) {
  const { artist, latest } = row;
  const area = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<{
    id: string;
    title: string;
    url: string;
    sheet: boolean;
  }>();
  const profile = spotifyLink(artist.sourceUrl);
  const image = profile?.kind === "artist" ? artwork[profile.url] : undefined;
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
      className="space-y-3 border-t border-border pt-4"
    >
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
          <ScoutCover initials={artist.name.slice(0, 2).toUpperCase()} />
        )}
        <div className="min-w-0 space-y-0.5">
          <h3 className="break-words text-base font-semibold">{artist.name}</h3>
          <p className="text-xs text-muted-foreground">{discovery}</p>
          {latest && (
            <p className="text-xs text-muted-foreground">
              {number.format(latest.value)} Spotify monthly listeners ·{" "}
              <time dateTime={latest.date}>{latest.date}</time> UTC
            </p>
          )}
        </div>
      </div>
      <div ref={area} className="space-y-2">
        <h4 className="text-xs font-semibold">Tracks to listen to</h4>
        {artist.tracks.length > 0 ? (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            {artist.tracks.map((track) => {
              const spotify = spotifyLink(track.url);
              const playable = spotify?.kind === "track" ? spotify : undefined;
              const selected = player?.id === playable?.id && !!playable;
              const platform = playable
                ? "Spotify"
                : new URL(track.url).hostname === "music.apple.com"
                  ? "Apple Music"
                  : undefined;
              return (
                <li
                  key={track.url}
                  className="flex min-w-0 flex-wrap items-center gap-2 px-2.5 py-2"
                >
                  <a
                    href={track.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-sm focus-visible:outline-2"
                  >
                    <ScoutCover src={playable && artwork[playable.url]} />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-medium">
                        {track.title}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        {platform ? `Open in ${platform}` : "Open track"}{" "}
                        <ExternalLink
                          aria-hidden="true"
                          className="size-3 shrink-0"
                        />
                      </span>
                    </span>
                  </a>
                  {playable && (
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-expanded={selected}
                      aria-label={`${selected ? "Close" : "Open"} Spotify player for ${track.title}`}
                      title={selected ? "Close player" : "Open player"}
                      onClick={() =>
                        setPlayer(
                          selected
                            ? undefined
                            : {
                                id: playable.id,
                                title: track.title,
                                url: playable.url,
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
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">
            No track links in this snapshot.
          </p>
        )}
        {player && !player.sheet && (
          <div className="space-y-1">
            <Badge variant="outline">Spotify</Badge>
            <SpotifyPlayer id={player.id} title={player.title} />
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
                <SheetDescription>Spotify player</SheetDescription>
              </SheetHeader>
              <div className="space-y-2 px-3">
                <SpotifyPlayer id={player.id} title={player.title} />
                <a
                  href={player.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-info underline-offset-3 hover:underline"
                >
                  Open in Spotify
                </a>
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </section>
  );
}
