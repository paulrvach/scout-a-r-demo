import { mkdir, rename, writeFile } from "node:fs/promises";
import { openSoundcharts } from "../lib/soundcharts.ts";
import {
  rankCandidates,
  shiftDate,
  snapshotSchema,
  observationSchema,
  httpsUrl,
} from "../lib/scouting.ts";

const token = process.env.SOUNDCHARTS_MCP_ACCESS_TOKEN?.trim();
if (!token)
  throw new Error("Set SOUNDCHARTS_MCP_ACCESS_TOKEN before capturing data.");
const asOf = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const timeRange = {
  startDate: shiftDate(asOf, -35),
  endDate: asOf,
  limit: 36,
  platform: "spotify",
};
const signal = AbortSignal.timeout(120_000);
const client = await openSoundcharts(token, signal);
try {
  const tools = await client.tools();
  async function call(name, args, required = false) {
    try {
      const result = await tools[name]?.execute?.(args, {
        toolCallId: crypto.randomUUID(),
        messages: [],
        context: {},
        abortSignal: signal,
      });
      if (
        result &&
        !JSON.stringify(result).includes(token) &&
        !result.isError &&
        Array.isArray(result.structuredContent?.items)
      ) {
        return result.structuredContent.items;
      }
    } catch {
      signal.throwIfAborted();
    }
    if (required) throw new Error(`Soundcharts could not complete ${name}.`);
    return [];
  }

  const leads = new Map();
  const referenceName = "Glare";
  // Verified Glare artist ID. The search catalog has multiple artists with this name.
  const glareId = "11e81bbe-9172-8f80-aefb-a0369fe50396";
  const discovery = {
    platform: "spotify",
    metric: "monthly_listeners",
    genre: "alternative",
    minValue: 1000,
    maxValue: 499999,
    period: "month",
    sortOrder: "desc",
    limit: 5,
  };
  const [absolute, percentage, extra, related] = await Promise.all([
    call("discover_artists", { ...discovery, sortBy: "volume" }, true),
    call(
      "discover_artists",
      { ...discovery, sortBy: "percent", limit: 3 },
      true,
    ),
    call(
      "discover_artists",
      { ...discovery, maxValue: 399999, sortBy: "volume", limit: 3 },
      true,
    ),
    call("get_similar_artists", { artistId: glareId, limit: 8 }, true),
  ]);
  function add(item, route) {
    if (!item?.artistId || !(item.artistName || item.name)) return;
    const prior = leads.get(item.artistId);
    if (prior) {
      if (!prior.routes.includes(route)) prior.routes.push(route);
      return;
    }
    leads.set(item.artistId, {
      id: item.artistId,
      name: item.artistName ?? item.name,
      routes: [route],
      discoveryCount: item.value,
      sourceUrl: link(item.webUrl),
      listeners: [],
      followers: [],
      events: [],
      tracks: [],
    });
  }
  for (const item of [...absolute, ...extra]) add(item, "absolute");
  for (const item of percentage) add(item, "percentage");
  const recommended = related.find((item) => item.name === "Zeruel");
  if (!recommended)
    throw new Error(
      "Soundcharts did not include the verified Zeruel reference lead.",
    );
  add(recommended, "reference");

  function link(value) {
    const result = httpsUrl.safeParse(value);
    return result.success ? result.data : undefined;
  }

  function points(items, key) {
    return items.flatMap((item) => {
      const result = observationSchema.safeParse({
        date: item.date?.slice(0, 10),
        value: item[key],
      });
      return result.success ? [result.data] : [];
    });
  }

  const candidates = [...leads.values()];
  for (let i = 0; i < candidates.length; i += 4) {
    await Promise.all(
      candidates.slice(i, i + 4).map(async (artist) => {
        const [listeners, followers] = await Promise.all([
          call(
            "get_artist_platform_streaming_audience",
            { ...timeRange, artistId: artist.id },
            true,
          ),
          call("get_artist_platform_social_audience", {
            ...timeRange,
            artistId: artist.id,
          }),
        ]);
        artist.listeners = points(listeners, "value");
        artist.followers = points(followers, "followerCount");
      }),
    );
  }
  const snapshot = {
    version: 1,
    source: "soundcharts",
    asOf,
    reference: { name: referenceName, artistId: recommended.artistId },
    candidates,
  };
  const balanced = rankCandidates(snapshot, "balanced").ranked;
  const steady = rankCandidates(snapshot, "steady").ranked;
  if (balanced.length < 2)
    throw new Error("Too few candidates with supported growth for the demo.");
  const featured = new Set([
    ...balanced.map((row) => row.artist),
    ...steady.map((row) => row.artist),
    leads.get(recommended.artistId),
    ...candidates.filter(
      (candidate) =>
        candidate.name === "minibyball" || candidate.name === "IAKO",
    ),
  ]);
  for (const artist of candidates) {
    const artistId = artist.id;
    const [albums, playlists, catalog] = await Promise.all([
      featured.has(artist)
        ? call("get_artist_albums", {
            artistId,
            sortBy: "releaseDate",
            sortOrder: "desc",
            limit: 6,
          })
        : [],
      featured.has(artist)
        ? call("get_artist_playlist_placements", {
            artistId,
            platform: "spotify",
            type: "editorial",
            currentOnly: false,
            limit: 12,
          })
        : [],
      call("get_artist_songs", {
        artistId,
        sortBy: "spotifyPopularity",
        sortOrder: "desc",
        limit: 5,
      }),
    ]);
    const events = new Map();
    for (const album of albums) {
      const date = album.releaseDate?.slice(0, 10);
      if (date >= timeRange.startDate && date <= asOf && album.name) {
        const title = album.name.replace(/ - Single$/i, "");
        events.set(`release:${date}:${title.toLowerCase()}`, {
          date,
          type: "Release",
          title,
        });
      }
    }
    const editorial = playlists
      .filter((placement) => {
        const date = placement.positionDate?.slice(0, 10);
        return (
          placement.playlistName && date >= timeRange.startDate && date <= asOf
        );
      })
      .sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0));
    for (const placement of editorial.slice(0, 4)) {
      const date = placement.positionDate.slice(0, 10);
      const title =
        placement.playlistName +
        (placement.songName ? ` · ${placement.songName}` : "");
      events.set(`playlist:${placement.playlistId}`, {
        date,
        type: "Editorial placement",
        title: title.slice(0, 240),
      });
    }
    artist.events = Array.from(events.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-8);
    const relatedSong = editorial.find((item) => item.songId && item.songName);
    const choices = relatedSong
      ? [{ songId: relatedSong.songId, name: relatedSong.songName }, ...catalog]
      : catalog;
    const songs = new Map();
    for (const song of choices) {
      if (songs.size === 2) break;
      if (!song.songId || !song.name || songs.has(song.songId)) continue;
      const links = await call("get_song_links", { songId: song.songId });
      const match = ["Spotify", "Apple Music"]
        .flatMap((platform) =>
          links.filter((item) => item.platformName === platform),
        )
        .map((item) => link(item.url))
        .find(Boolean);
      if (match && ![...songs.values()].some((track) => track.url === match))
        songs.set(song.songId, { title: song.name.slice(0, 240), url: match });
    }
    artist.tracks = [...songs.values()];
    if (!artist.sourceUrl) {
      const links = await call("get_artist_links", { artistId });
      artist.sourceUrl = link(
        links.find((item) => item.platformName === "Spotify")?.url,
      );
    }
  }

  const parsed = snapshotSchema.parse(snapshot);
  const directory = new URL("../demo-data/", import.meta.url);
  await mkdir(directory, { recursive: true });
  const temporary = new URL(".soundcharts-capture.local.json", directory);
  await writeFile(temporary, JSON.stringify(parsed, null, 2) + "\n", {
    mode: 0o600,
  });
  await rename(temporary, new URL("soundcharts.local.json", directory));
  console.log(
    `Pinned ${parsed.candidates.length} candidates at ${parsed.asOf}.`,
  );
  console.log("Balanced:", balanced.map((row) => row.artist.name).join(", "));
  console.log("Steady:", steady.map((row) => row.artist.name).join(", "));
  console.log("Reference:", recommended.name);
} finally {
  await client.close().catch(() => {});
}
