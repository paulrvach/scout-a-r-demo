import assert from "node:assert/strict";
import { test } from "node:test";
import { rankCandidates, measureArtist, shiftDate } from "./scouting.ts";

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
