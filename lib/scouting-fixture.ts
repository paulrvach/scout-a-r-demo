import { shiftDate, type Candidate, type Snapshot } from "./scouting";

const asOf = "2026-12-01";
const points = (values: number[]) =>
  values.map((value, index) => ({
    date: shiftDate(asOf, [-30, -21, -14, -7, 0][index]),
    value,
  }));

function artist(
  id: string,
  name: string,
  listeners: number[],
  followers: number[] = [],
): Candidate {
  return {
    id,
    name,
    routes: ["absolute"],
    listeners: points(listeners),
    followers: points(followers),
    events: [],
    tracks: [],
  };
}

export const syntheticSnapshot: Snapshot = {
  version: 1,
  source: "synthetic",
  asOf,
  reference: { name: "Glare", artistId: "fixture-reference" },
  candidates: [
    artist(
      "fixture-rush",
      "Glass Arithmetic",
      [21000, 21500, 22000, 23000, 98000],
      [1200, 1210, 1220, 1230, 2100],
    ),
    artist(
      "fixture-steady",
      "North of Static",
      [48000, 58000, 68000, 80000, 93000],
      [900, 970, 1050, 1140, 1240],
    ),
    artist(
      "fixture-middle",
      "Velvet Transit",
      [52000, 58000, 66000, 74000, 78000],
    ),
    artist(
      "fixture-quiet",
      "Paper Receiver",
      [18000, 19000, 20500, 21200, 25000],
      [500, 530, 550, 590, 620],
    ),
    {
      ...artist("fixture-early", "Tide Letter", []),
      routes: ["percentage"],
      listeners: [
        { date: "2026-11-29", value: 1200 },
        { date: asOf, value: 4400 },
      ],
    },
    {
      ...artist(
        "fixture-cap",
        "After the Antenna",
        [95000, 190000, 290000, 412000, 521895],
      ),
      discoveryCount: 479408,
    },
    {
      ...artist(
        "fixture-reference",
        "Soft Signal",
        [388000, 372000, 361000, 340000, 324000],
      ),
      routes: ["reference"],
    },
  ],
};
syntheticSnapshot.candidates[0].events.push({
  date: "2026-11-26",
  type: "Editorial placement",
  title: "Synthetic editorial placement",
});
syntheticSnapshot.candidates[1].events.push({
  date: "2026-11-13",
  type: "Release",
  title: "Synthetic single release",
});
