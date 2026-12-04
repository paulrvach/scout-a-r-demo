import { candidateImageUrl, spotifyLink, youtubeLink } from "./scout-media.ts";
import {
  httpsUrl,
  observationSchema,
  shiftDate,
  snapshotSchema,
  type Candidate,
  type Preset,
  type ScoutView,
  type Snapshot,
} from "./scouting.ts";

type Route = Candidate["routes"][number];

type SongDraft = {
  songId: string;
  title: string;
  fallbackUrl?: string;
  resolvedUrl?: string;
  resolvedPriority: number;
};

type ArtistDraft = {
  id: string;
  name: string;
  routes: Set<Route>;
  discoveryCount?: number;
  sourceUrl?: string;
  imageUrl?: string;
  listeners: Map<string, number>;
  events: Map<string, Candidate["events"][number]>;
  songs: SongDraft[];
  explored: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function argArtistId(args: Record<string, unknown> | null | undefined) {
  return asString(args?.artistId) ?? asString(args?.artist_uuid);
}

function argSongId(args: Record<string, unknown> | null | undefined) {
  return asString(args?.songId) ?? asString(args?.song_uuid);
}

function validUrl(value: unknown): string | undefined {
  const result = httpsUrl.safeParse(value);
  return result.success ? result.data : undefined;
}

function extractPayload(output: unknown): Record<string, unknown> | null {
  const root = asRecord(output);
  if (!root || root.isError === true || "error" in root) return null;
  const structured = asRecord(root.structuredContent);
  if (structured) return structured;
  if (Array.isArray(root.content)) {
    for (const part of root.content) {
      const record = asRecord(part);
      const text = asString(record?.text);
      if (!text) continue;
      try {
        const parsed = asRecord(JSON.parse(text));
        if (parsed) return parsed;
      } catch {
        continue;
      }
    }
  }
  return root;
}

function extractItems(payload: Record<string, unknown>): Record<string, unknown>[] {
  if (Array.isArray(payload.items)) {
    return payload.items.flatMap((item) => {
      const rec = asRecord(item);
      return rec ? [rec] : [];
    });
  }
  const objectItem = asRecord(payload.object);
  if (objectItem) return [objectItem];
  return [payload];
}

function songLinkPriority(platformName: string | undefined, url: string) {
  const spotify = spotifyLink(url);
  if (spotify?.kind === "track") return 3;
  if (youtubeLink(url)) return 2;
  const normalized = platformName?.toLowerCase() ?? "";
  if (normalized === "spotify") return 3;
  if (normalized === "youtube") return 2;
  if (normalized === "apple music") return 1;
  try {
    if (new URL(url).hostname === "music.apple.com") return 1;
  } catch {
    return 0;
  }
  return 0;
}

export function createLiveEvidenceCollector(
  asOf: string,
  existingSnapshot?: Snapshot | null,
) {
  const artists = new Map<string, ArtistDraft>();
  const songOwners = new Map<string, string>();
  const similarBySeed = new Map<string, string[]>();
  const discoveredIds = new Set<string>();
  const audienceArtistIds: string[] = [];
  const memoryArtistIds: string[] = [];

  function seedFromExisting(artistId: string) {
    const existing = existingSnapshot?.candidates.find((c) => c.id === artistId);
    if (!existing) return undefined;
    const draft = upsertArtist(existing.id, existing.name, {
      sourceUrl: existing.sourceUrl,
      imageUrl: existing.imageUrl,
    });
    for (const point of existing.listeners) {
      draft.listeners.set(point.date, point.value);
    }
    for (const event of existing.events) {
      draft.events.set(`${event.type}:${event.date}:${event.title.toLowerCase()}`, event);
    }
    for (const track of existing.tracks) {
      if (!draft.songs.some((song) => song.resolvedUrl === track.url)) {
        draft.songs.push({
          songId: `existing:${track.url}`,
          title: track.title,
          resolvedUrl: track.url,
          resolvedPriority: 3,
        });
      }
    }
    return draft;
  }

  function upsertArtist(
    id: string,
    name?: string,
    extra?: {
      route?: Route;
      discoveryCount?: number;
      sourceUrl?: string;
      imageUrl?: string;
      explored?: boolean;
    },
  ): ArtistDraft {
    let draft = artists.get(id);
    if (!draft) {
      draft = {
        id,
        name: (name ?? id).slice(0, 240),
        routes: new Set<Route>(),
        listeners: new Map(),
        events: new Map(),
        songs: [],
        explored: false,
      };
      artists.set(id, draft);
    } else if (name && draft.name === draft.id) {
      draft.name = name.slice(0, 240);
    }
    if (extra?.route) draft.routes.add(extra.route);
    if (
      typeof extra?.discoveryCount === "number" &&
      Number.isInteger(extra.discoveryCount) &&
      extra.discoveryCount >= 0
    ) {
      draft.discoveryCount = extra.discoveryCount;
    }
    if (extra?.sourceUrl) {
      const incoming = validUrl(extra.sourceUrl);
      if (incoming) {
        const isSpotify = spotifyLink(incoming)?.kind === "artist";
        const currentIsSpotify = spotifyLink(draft.sourceUrl)?.kind === "artist";
        if (isSpotify || !currentIsSpotify) draft.sourceUrl = incoming;
      }
    }
    if (extra?.imageUrl) {
      const safeImage = candidateImageUrl(extra.imageUrl);
      if (safeImage) draft.imageUrl = safeImage;
    }
    if (extra?.explored) draft.explored = true;
    return draft;
  }

  function recordSoundchartsTool(
    toolName: string,
    input: unknown,
    output: unknown,
  ) {
    const payload = extractPayload(output);
    if (!payload) return;
    const args = asRecord(input);
    const items = extractItems(payload);

    switch (toolName) {
      case "search_artist":
      case "get_artist": {
        for (const item of items) {
          const artistId = asString(item.artistId) ?? asString(item.uuid);
          const name = asString(item.name) ?? asString(item.artistName);
          if (!artistId || !name) continue;
          upsertArtist(artistId, name, {
            sourceUrl: asString(item.webUrl),
            imageUrl: asString(item.imageUrl),
            explored: toolName === "get_artist",
          });
        }
        break;
      }

      case "discover_artists": {
        const route: Route =
          args?.sortBy === "percent" ? "percentage" : "absolute";
        for (const item of items) {
          const artistId = asString(item.artistId) ?? asString(item.uuid);
          const name = asString(item.artistName) ?? asString(item.name);
          if (!artistId || !name) continue;
          discoveredIds.add(artistId);
          upsertArtist(artistId, name, {
            route,
            discoveryCount:
              typeof item.value === "number" ? Math.round(item.value) : undefined,
            sourceUrl: asString(item.webUrl),
            imageUrl: asString(item.imageUrl),
            explored: true,
          });
        }
        break;
      }

      case "get_similar_artists": {
        const seedId = argArtistId(args);
        if (!seedId) break;
        if (!artists.has(seedId)) seedFromExisting(seedId);
        const seed = artists.get(seedId);
        if (seed) {
          seed.explored = true;
          seed.routes.add("lookup");
        }
        const leadIds: string[] = similarBySeed.get(seedId) ?? [];
        for (const item of items) {
          const artistId = asString(item.artistId) ?? asString(item.uuid);
          const name = asString(item.name) ?? asString(item.artistName);
          if (!artistId || !name || artistId === seedId) continue;
          upsertArtist(artistId, name, {
            route: "reference",
            sourceUrl: asString(item.webUrl),
            imageUrl: asString(item.imageUrl),
          });
          if (!leadIds.includes(artistId)) leadIds.push(artistId);
        }
        if (leadIds.length > 0) similarBySeed.set(seedId, leadIds);
        break;
      }

      case "get_artist_links": {
        const artistId = argArtistId(args);
        if (!artistId) break;
        const draft = artists.get(artistId) ?? seedFromExisting(artistId);
        if (!draft) break;
        draft.explored = true;
        const spotify = items.find(
          (item) =>
            (asString(item.platformName) ?? asString(item.platformCode))?.toLowerCase() ===
              "spotify" || spotifyLink(asString(item.url))?.kind === "artist",
        );
        const url = validUrl(spotify?.url ?? items[0]?.url);
        if (url) upsertArtist(artistId, draft.name, { sourceUrl: url });
        break;
      }

      case "get_artist_songs": {
        const artistId = argArtistId(args);
        if (!artistId) break;
        const draft = artists.get(artistId) ?? seedFromExisting(artistId);
        if (!draft) break;
        draft.explored = true;
        for (const item of items.slice(0, 5)) {
          const songId = asString(item.songId) ?? asString(item.uuid);
          const title = asString(item.name);
          if (!songId || !title) continue;
          songOwners.set(songId, artistId);
          if (!draft.songs.some((song) => song.songId === songId)) {
            draft.songs.push({
              songId,
              title: title.slice(0, 240),
              fallbackUrl: validUrl(item.webUrl),
              resolvedPriority: 0,
            });
          }
        }
        break;
      }

      case "get_song_links": {
        const songId = argSongId(args);
        if (!songId) break;
        const artistId = songOwners.get(songId);
        if (!artistId) break;
        const draft = artists.get(artistId);
        const song = draft?.songs.find((entry) => entry.songId === songId);
        if (!draft || !song) break;
        draft.explored = true;
        for (const item of items) {
          const url = validUrl(item.url);
          if (!url) continue;
          const priority = songLinkPriority(
            asString(item.platformName) ?? asString(item.platformCode),
            url,
          );
          if (priority > song.resolvedPriority) {
            song.resolvedUrl = url;
            song.resolvedPriority = priority;
          }
        }
        break;
      }

      case "get_artist_albums": {
        const artistId = argArtistId(args);
        if (!artistId) break;
        const draft = artists.get(artistId) ?? seedFromExisting(artistId);
        if (!draft) break;
        draft.explored = true;
        const cutoff = shiftDate(asOf, -60);
        for (const item of items) {
          const date = asString(item.releaseDate)?.slice(0, 10);
          const rawName = asString(item.name);
          if (!date || !rawName || date < cutoff || date > asOf) continue;
          const title = rawName.replace(/ - Single$/i, "").slice(0, 240);
          draft.events.set(`release:${date}:${title.toLowerCase()}`, {
            date,
            type: "Release",
            title,
            url: validUrl(item.webUrl),
          });
        }
        break;
      }

      case "get_artist_platform_streaming_audience": {
        const artistId = argArtistId(args);
        if (!artistId) break;
        const draft = artists.get(artistId) ?? seedFromExisting(artistId);
        if (!draft) break;
        draft.explored = true;
        let added = 0;
        for (const item of items) {
          const point = observationSchema.safeParse({
            date: asString(item.date)?.slice(0, 10),
            value:
              typeof item.value === "number" ? Math.round(item.value) : undefined,
          });
          if (point.success && point.data.date <= asOf) {
            draft.listeners.set(point.data.date, point.data.value);
            added++;
          }
        }
        if (added > 0 && !audienceArtistIds.includes(artistId)) {
          audienceArtistIds.push(artistId);
        }
        break;
      }
    }
  }

  function recordListeningMemory(artistId: string) {
    const draft = artists.get(artistId) ?? seedFromExisting(artistId);
    if (!draft) return;
    draft.explored = true;
    if (!memoryArtistIds.includes(artistId)) memoryArtistIds.push(artistId);
  }

  function toCandidate(draft: ArtistDraft, forcedRoute?: Route): Candidate {
    const routes = new Set<Route>(draft.routes);
    if (forcedRoute) routes.add(forcedRoute);
    if (routes.size === 0) routes.add("lookup");

    const tracks: Candidate["tracks"] = [];
    const seenUrls = new Set<string>();
    const orderedSongs = [
      ...draft.songs.filter((song) => Boolean(song.resolvedUrl)),
      ...draft.songs.filter((song) => !song.resolvedUrl && Boolean(song.fallbackUrl)),
    ];
    for (const song of orderedSongs) {
      const url = song.resolvedUrl ?? song.fallbackUrl;
      if (!url || seenUrls.has(url)) continue;
      seenUrls.add(url);
      tracks.push({ title: song.title, url });
      if (tracks.length === 2) break;
    }

    const listeners = [...draft.listeners.entries()]
      .map(([date, value]) => ({ date, value }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-40);
    const events = [...draft.events.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-8);

    return {
      id: draft.id,
      name: draft.name,
      routes: [...routes].slice(0, 3),
      ...(draft.discoveryCount !== undefined && {
        discoveryCount: draft.discoveryCount,
      }),
      ...(draft.sourceUrl && { sourceUrl: draft.sourceUrl }),
      ...(draft.imageUrl && { imageUrl: draft.imageUrl }),
      listeners,
      followers: [],
      events,
      tracks,
    };
  }

  function finalize(
    rawSnapshot: Snapshot,
    view: ScoutView,
  ): { snapshot: Snapshot; view: ScoutView } | null {
    const parsed = snapshotSchema.safeParse(rawSnapshot);
    if (!parsed.success) return null;
    if (JSON.stringify(parsed.data).length > 150_000) return null;
    return { snapshot: parsed.data, view };
  }

  function build(
    runKey: string,
    preset: Preset = "balanced",
  ): { snapshot: Snapshot; view: ScoutView } | null {
    // 1. Reference discovery (get_similar_artists)
    const similarEntries = [...similarBySeed.entries()];
    if (similarEntries.length > 0) {
      const [seedId, leadIds] = similarEntries[similarEntries.length - 1];
      const seed = artists.get(seedId);
      const leadDrafts = leadIds
        .map((id) => artists.get(id))
        .filter((item): item is ArtistDraft => Boolean(item));
      const exploredLeads = leadDrafts.filter((item) => item.explored);
      const chosenLeads = [
        ...exploredLeads,
        ...leadDrafts.filter((item) => !item.explored),
      ].slice(0, 3);
      if (chosenLeads.length > 0) {
        const primaryLead = chosenLeads[0];
        const candidates = [
          ...(seed ? [toCandidate(seed, "lookup")] : []),
          ...chosenLeads.map((lead) => toCandidate(lead, "reference")),
        ];
        return finalize(
          {
            version: 1,
            mode: "roster",
            source: "soundcharts",
            asOf,
            ...(seed && {
              reference: { name: seed.name, artistId: primaryLead.id },
            }),
            focusArtistId: primaryLead.id,
            candidates,
          },
          {
            kind: "reference-lead",
            runKey,
            preset,
            artistId: primaryLead.id,
          },
        );
      }
    }

    // 2. Release review (audience history + dated Release event)
    const releaseArtist = [...audienceArtistIds]
      .reverse()
      .map((id) => artists.get(id))
      .find(
        (draft): draft is ArtistDraft =>
          Boolean(draft) &&
          draft!.listeners.size > 0 &&
          [...draft!.events.values()].some((event) => event.type === "Release"),
      );
    if (releaseArtist) {
      return finalize(
        {
          version: 1,
          mode: "roster",
          source: "soundcharts",
          asOf,
          focusArtistId: releaseArtist.id,
          candidates: [toCandidate(releaseArtist, "lookup")],
        },
        {
          kind: "release-review",
          runKey,
          preset,
          artistId: releaseArtist.id,
        },
      );
    }

    // 3. Discovery ranking (discover_artists with audience histories)
    const discoveredWithAudience = [...discoveredIds]
      .map((id) => artists.get(id))
      .filter(
        (draft): draft is ArtistDraft =>
          Boolean(draft) && draft!.listeners.size > 0,
      );
    if (discoveredWithAudience.length >= 2) {
      return finalize(
        {
          version: 1,
          mode: "discovery",
          source: "soundcharts",
          asOf,
          candidates: discoveredWithAudience
            .slice(0, 16)
            .map((draft) => toCandidate(draft)),
        },
        {
          kind: "ranking",
          runKey,
          preset,
        },
      );
    }

    // 4. Focused artist listener history
    const audienceArtists = audienceArtistIds
      .map((id) => artists.get(id))
      .filter(
        (draft): draft is ArtistDraft =>
          Boolean(draft) && draft!.listeners.size > 0,
      );
    if (audienceArtists.length > 0) {
      const focus = audienceArtists[audienceArtists.length - 1];
      return finalize(
        {
          version: 1,
          mode: "roster",
          source: "soundcharts",
          asOf,
          focusArtistId: focus.id,
          candidates: audienceArtists
            .slice(-8)
            .map((draft) => toCandidate(draft, "lookup")),
        },
        {
          kind: "artist",
          runKey,
          preset,
          artistId: focus.id,
        },
      );
    }

    // 5. Listening memory revisit
    const memoryArtist = [...memoryArtistIds]
      .reverse()
      .map((id) => artists.get(id))
      .find((draft): draft is ArtistDraft => Boolean(draft));
    if (memoryArtist) {
      return finalize(
        {
          version: 1,
          mode: "roster",
          source: "soundcharts",
          asOf,
          focusArtistId: memoryArtist.id,
          candidates: [toCandidate(memoryArtist, "lookup")],
        },
        {
          kind: "listening-note",
          runKey,
          preset,
          artistId: memoryArtist.id,
        },
      );
    }

    return null;
  }

  return {
    recordSoundchartsTool,
    recordListeningMemory,
    build,
  };
}
