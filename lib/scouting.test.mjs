import assert from "node:assert/strict";
import { test } from "node:test";
import {
  rankCandidates,
  audienceChanges,
  measureArtist,
  parseSnapshot,
  scoutViewContext,
  shiftDate,
} from "./scouting.ts";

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
