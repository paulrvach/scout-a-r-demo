import assert from "node:assert/strict";
import { test } from "node:test";
import {
  rankCandidates,
  audienceChanges,
  measureArtist,
  parseSnapshot,
  scoutViewContext,
  scoutViewSchema,
  shiftDate,
} from "./scouting.ts";
import { youtubeLink } from "./scout-media.ts";
import { createLiveEvidenceCollector } from "./live-snapshot.ts";

const asOf = "2026-12-01";
const observations = (values) =>
  values.map((value, i) => ({
    date: shiftDate(asOf, [-30, -21, -14, -7, 0][i]),
    value,
  }));
const artist = (id, values, followerValues = []) => ({
  id,
  name: id,
  routes: ["absolute"],
  discoveryCount: 479408,
  listeners: observations(values),
  followers: observations(followerValues),
  events: [],
  tracks: [],
});

test("uses the dated listener cap and leaves sparse and zero baselines out of the rank", () => {
  const cap = artist("cap", [100000, 200000, 300000, 400000, 500000]);
  const sparse = {
    ...artist("sparse", []),
    listeners: [{ date: asOf, value: 20 }],
  };
  const zero = artist("zero", [0, 10, 20, 30, 40]);
  const steady = artist("steady", [10, 20, 30, 40, 50]);
  const reference = artist("reference", [100, 90, 80, 70, 60]);
  const result = rankCandidates(
    { candidates: [cap, sparse, zero, steady, reference], asOf },
    "balanced",
  );
  assert.deepEqual(
    result.measured.map((row) => row.status),
    ["over-cap", "incomplete", "zero-baseline", "ranked", "no-growth"],
  );
  assert.equal(result.measured[2].listeners.percent, null);
  assert.equal(result.measured[4].listeners.net, -40);
  assert.deepEqual(
    result.ranked.map((row) => row.artist.id),
    ["steady"],
  );
});

test("reweights the same cohort and redistributes missing follower weight", () => {
  const surge = artist(
    "surge",
    [1000, 1000, 1000, 1000, 20000],
    [10, 12, 15, 20, 60],
  );
  const consistent = artist("consistent", [3000, 3500, 4000, 4500, 5000]);
  const snapshot = { candidates: [surge, consistent], asOf };
  const balanced = rankCandidates(snapshot, "balanced");
  const steady = rankCandidates(snapshot, "steady");
  assert.deepEqual(
    balanced.ranked.map((row) => row.artist.id),
    ["surge", "consistent"],
  );
  assert.deepEqual(
    steady.ranked.map((row) => row.artist.id),
    ["consistent", "surge"],
  );
  assert.equal(steady.ranked[0].points.followers, null);
  assert.equal(steady.ranked[0].points.consistency, 62.5);
  assert.equal(balanced.qualifyingCount, steady.qualifyingCount);
});

test("rejects stale latest observations and does not use dates after the run", () => {
  const candidate = artist("stale", [20, 30, 40, 60]);
  candidate.listeners.push({ date: shiftDate(asOf, 1), value: 80 });
  const row = measureArtist(candidate, asOf);
  assert.equal(row.latest.date, shiftDate(asOf, -7));
  assert.equal(row.status, "incomplete");
});

test("personalizes Results for an artist lookup and still reads saved reference runs", () => {
  const lookup = {
    ...artist("lookup", [30, 40, 50, 60, 70]),
    routes: ["lookup"],
  };
  const snapshot = {
    version: 1,
    source: "soundcharts",
    asOf,
    candidates: [lookup],
    focusArtistId: lookup.id,
  };
  assert.deepEqual(parseSnapshot(JSON.stringify(snapshot)), snapshot);
  assert.equal(
    parseSnapshot(JSON.stringify({ ...snapshot, focusArtistId: "missing" })),
    null,
  );
  assert.deepEqual(
    scoutViewContext({
      kind: "artist",
      runKey: "run",
      preset: "balanced",
      artistId: lookup.id,
    }),
    { runKey: "run", preset: "balanced", artistId: lookup.id },
  );

  const referenceRun = {
    version: 1,
    source: "synthetic",
    asOf,
    candidates: [{ ...lookup, routes: ["reference"] }],
    reference: { name: "Reference artist", artistId: lookup.id },
  };
  assert.deepEqual(parseSnapshot(JSON.stringify(referenceRun)), referenceRun);
});

test("roster changes retain opposite weekly and monthly directions and require observed endpoints", () => {
  const candidate = {
    ...artist("roster", [1, 2, 3, 4, 5]),
    listeners: [
      { date: "2026-11-03", value: 2604889 },
      { date: "2026-11-26", value: 2423302 },
      { date: "2026-12-03", value: 2488851 },
      { date: "2026-12-04", value: 9999999 },
    ],
    events: [{ type: "Release", date: "2026-11-20", title: "Live" }],
  };
  const changes = audienceChanges(candidate, "2026-12-03");
  assert.equal(changes.week.net, 65549);
  assert.equal(changes.month.net, -116038);
  assert.equal(changes.releases[0].change, null);
  assert.equal(
    audienceChanges(
      {
        ...candidate,
        listeners: candidate.listeners.filter((p) => p.date !== "2026-11-26"),
      },
      "2026-12-03",
    ).week,
    null,
  );
});

test("supports intent-specific scout views and preserves viewKind in context", () => {
  for (const kind of ["reference-lead", "release-review", "listening-note"]) {
    const view = {
      kind,
      runKey: "run-1",
      preset: "balanced",
      artistId: "artist-1",
    };
    assert.deepEqual(scoutViewSchema.parse(view), view);
    assert.deepEqual(scoutViewContext(view), {
      runKey: "run-1",
      preset: "balanced",
      artistId: "artist-1",
      viewKind: kind,
    });
  }
});

test("validates YouTube watch and short links safely", () => {
  assert.deepEqual(youtubeLink("https://www.youtube.com/watch?v=PbqODkBBUkA"), {
    id: "PbqODkBBUkA",
    url: "https://www.youtube.com/watch?v=PbqODkBBUkA",
    embedUrl: "https://www.youtube-nocookie.com/embed/PbqODkBBUkA",
  });
  assert.deepEqual(youtubeLink("https://youtu.be/oPlju-0rr_s"), {
    id: "oPlju-0rr_s",
    url: "https://www.youtube.com/watch?v=oPlju-0rr_s",
    embedUrl: "https://www.youtube-nocookie.com/embed/oPlju-0rr_s",
  });
  assert.equal(youtubeLink("http://www.youtube.com/watch?v=PbqODkBBUkA"), undefined);
  assert.equal(youtubeLink("https://evil.example/watch?v=PbqODkBBUkA"), undefined);
  assert.equal(youtubeLink("https://www.youtube.com/watch?v=too-short"), undefined);
});

test("synthesizes a multi-lead reference-lead snapshot with playable links from live Soundcharts MCP calls", () => {
  const collector = createLiveEvidenceCollector("2026-12-03");
  const wispId = "11e81bca-6b3a-45cc-bbfc-a0369fe50396";
  const glareId = "22e81bca-6b3a-45cc-bbfc-a0369fe50396";
  const ivriId = "33e81bca-6b3a-45cc-bbfc-a0369fe50396";

  collector.recordSoundchartsTool(
    "search_artist",
    { term: "Wisp" },
    {
      structuredContent: {
        items: [
          {
            uuid: wispId,
            name: "Wisp",
            imageUrl: "https://assets.soundcharts.com/artist/w/i/s/wisp.jpg",
          },
        ],
      },
    },
  );
  collector.recordSoundchartsTool(
    "get_similar_artists",
    { artist_uuid: wispId },
    {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            items: [
              {
                uuid: glareId,
                name: "Glare",
                imageUrl: "https://assets.soundcharts.com/artist/g/l/a/glare.jpg",
              },
              {
                uuid: ivriId,
                name: "ivri",
                imageUrl: "https://assets.soundcharts.com/artist/i/v/r/ivri.jpg",
              },
            ],
          }),
        },
      ],
    },
  );
  collector.recordSoundchartsTool(
    "get_artist_songs",
    { artist_uuid: wispId },
    {
      structuredContent: {
        items: [
          {
            uuid: "song-your-face",
            name: "Your face",
            webUrl: "https://app.soundcharts.com/app/song/song-your-face/overview",
          },
        ],
      },
    },
  );
  collector.recordSoundchartsTool(
    "get_artist_songs",
    { artist_uuid: glareId },
    {
      structuredContent: {
        items: [
          {
            uuid: "song-into-me",
            name: "Into Me",
            webUrl: "https://app.soundcharts.com/app/song/song-into-me/overview",
          },
        ],
      },
    },
  );
  collector.recordSoundchartsTool(
    "get_artist_songs",
    { artist_uuid: ivriId },
    {
      structuredContent: {
        items: [
          {
            uuid: "song-ivri",
            name: "tower of memories",
            webUrl: "https://app.soundcharts.com/app/song/song-ivri/overview",
          },
        ],
      },
    },
  );
  collector.recordSoundchartsTool(
    "get_song_links",
    { song_uuid: "song-your-face" },
    {
      structuredContent: {
        items: [
          {
            platformCode: "spotify",
            url: "https://open.spotify.com/track/5323251234567890123456",
          },
        ],
      },
    },
  );
  collector.recordSoundchartsTool(
    "get_song_links",
    { song_uuid: "song-into-me" },
    {
      structuredContent: {
        items: [
          {
            platformCode: "spotify",
            url: "https://open.spotify.com/track/4223251234567890123456",
          },
        ],
      },
    },
  );

  const built = collector.build("msg-1", "balanced");
  assert.ok(built);
  assert.equal(built.view.kind, "reference-lead");
  assert.equal(built.view.runKey, "msg-1");
  assert.equal(built.view.artistId, glareId);
  assert.equal(built.snapshot.reference?.name, "Wisp");
  assert.equal(built.snapshot.reference?.artistId, glareId);
  assert.equal(built.snapshot.candidates.length, 3);
  const wisp = built.snapshot.candidates.find((c) => c.id === wispId);
  const glare = built.snapshot.candidates.find((c) => c.id === glareId);
  const ivri = built.snapshot.candidates.find((c) => c.id === ivriId);
  assert.equal(
    wisp?.tracks[0]?.url,
    "https://open.spotify.com/track/5323251234567890123456",
  );
  assert.equal(
    glare?.tracks[0]?.url,
    "https://open.spotify.com/track/4223251234567890123456",
  );
  assert.equal(
    ivri?.tracks[0]?.url,
    "https://app.soundcharts.com/app/song/song-ivri/overview",
  );
  assert.equal(
    glare?.imageUrl,
    "https://assets.soundcharts.com/artist/g/l/a/glare.jpg",
  );
});

test("synthesizes a release-review snapshot when live albums and audience history are fetched", () => {
  const collector = createLiveEvidenceCollector("2026-12-03");
  const artistId = "44e81bca-6b3a-45cc-bbfc-a0369fe50396";

  collector.recordSoundchartsTool(
    "search_artist",
    { term: "Waylon Wyatt" },
    {
      structuredContent: {
        items: [{ uuid: artistId, name: "Waylon Wyatt" }],
      },
    },
  );
  collector.recordSoundchartsTool(
    "get_artist_albums",
    { artist_uuid: artistId },
    {
      structuredContent: {
        items: [
          {
            name: "Out of the Blue",
            releaseDate: "2026-11-20T00:00:00+00:00",
            webUrl: "https://app.soundcharts.com/app/album/out-of-the-blue",
          },
        ],
      },
    },
  );
  collector.recordSoundchartsTool(
    "get_artist_platform_streaming_audience",
    { artist_uuid: artistId, platform: "spotify" },
    {
      structuredContent: {
        items: [
          { date: "2026-11-03T00:00:00+00:00", value: 2600000 },
          { date: "2026-11-20T00:00:00+00:00", value: 2450000 },
          { date: "2026-12-03T00:00:00+00:00", value: 2510000 },
        ],
      },
    },
  );

  const built = collector.build("msg-release", "balanced");
  assert.ok(built);
  assert.equal(built.view.kind, "release-review");
  assert.equal(built.view.artistId, artistId);
  assert.equal(built.snapshot.candidates[0]?.events[0]?.title, "Out of the Blue");
  assert.equal(built.snapshot.candidates[0]?.events[0]?.date, "2026-11-20");
  assert.equal(built.snapshot.candidates[0]?.listeners.length, 3);
});

test("synthesizes a listening-note snapshot for live memory lookup and returns null on conversational turns", () => {
  const emptyCollector = createLiveEvidenceCollector("2026-12-03");
  assert.equal(emptyCollector.build("msg-chat", "balanced"), null);

  const memoryCollector = createLiveEvidenceCollector("2026-12-03");
  const artistId = "55e81bca-6b3a-45cc-bbfc-a0369fe50396";
  memoryCollector.recordSoundchartsTool(
    "search_artist",
    { term: "hey, nothing" },
    {
      structuredContent: {
        items: [{ uuid: artistId, name: "hey, nothing" }],
      },
    },
  );
  memoryCollector.recordListeningMemory(artistId);

  const built = memoryCollector.build("msg-memory", "balanced");
  assert.ok(built);
  assert.equal(built.view.kind, "listening-note");
  assert.equal(built.view.artistId, artistId);
});
