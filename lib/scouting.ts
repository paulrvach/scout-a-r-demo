import type { UIMessage } from "ai";
import { z } from "zod";
import type { ArtistReport } from "./artist-report";

export const LISTENER_CAP = 500_000;
export const RESULT_LIMIT = 5;
export const DEMO_BRIEF =
  "Review Wisp, Waylon Wyatt and hey, nothing using dated Spotify audience evidence and listening notes.";
const DAY = 86_400_000;

export const presetSchema = z.enum(["balanced", "steady"]);
export type Preset = z.infer<typeof presetSchema>;
export const presets = {
  balanced: { listeners: 50, followers: 30, consistency: 20 },
  steady: { listeners: 30, followers: 20, consistency: 50 },
} as const;
export const presetLabel = {
  balanced: "Balanced",
  steady: "Favor steady growth",
};

const id = z.string().min(1).max(128);
const label = z.string().trim().min(1).max(240);
export const httpsUrl = z.url({ protocol: /^https$/ }).max(1_024);
export const observationSchema = z.object({
  date: z.iso.date(),
  value: z.int().nonnegative(),
});
export const candidateSchema = z.object({
  id,
  name: label,
  routes: z
    .array(z.enum(["absolute", "percentage", "reference", "lookup"]))
    .min(1)
    .max(3),
  discoveryCount: z.int().nonnegative().optional(),
  sourceUrl: httpsUrl.optional(),
  imageUrl: httpsUrl.optional(),
  listeners: z.array(observationSchema).max(40),
  followers: z.array(observationSchema).max(40),
  events: z
    .array(
      z.object({
        date: z.iso.date(),
        type: z.enum(["Release", "Editorial placement"]),
        title: label,
        url: httpsUrl.optional(),
      }),
    )
    .max(8),
  tracks: z.array(z.object({ title: label, url: httpsUrl })).max(2),
});

export const snapshotSchema = z
  .object({
    version: z.literal(1),
    mode: z.enum(["discovery", "roster"]).optional(),
    source: z.enum(["soundcharts", "synthetic"]),
    asOf: z.iso.date(),
    reference: z.object({ name: label, artistId: id }).optional(),
    focusArtistId: id.optional(),
    candidates: z.array(candidateSchema).min(1).max(16),
  })
  .refine(
    ({ candidates, reference, focusArtistId }) =>
      new Set(candidates.map((artist) => artist.id)).size ===
        candidates.length &&
      (!reference ||
        candidates.some(
          (artist) =>
            artist.id === reference.artistId &&
            artist.routes.includes("reference"),
        )) &&
      (!focusArtistId ||
        candidates.some((artist) => artist.id === focusArtistId)),
    {
      message:
        "The run must contain distinct artists and include its focus and reference lead when provided.",
    },
  );

export const demoViewKindSchema = z.enum([
  "reference-lead",
  "release-review",
  "listening-note",
]);
export const scoutViewSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ranking"), runKey: id, preset: presetSchema }),
  z.object({
    kind: z.literal("artist"),
    runKey: id,
    preset: presetSchema,
    artistId: id,
  }),
  z.object({
    kind: z.literal("reference-lead"),
    runKey: id,
    preset: presetSchema,
    artistId: id,
  }),
  z.object({
    kind: z.literal("release-review"),
    runKey: id,
    preset: presetSchema,
    artistId: id,
  }),
  z.object({
    kind: z.literal("listening-note"),
    runKey: id,
    preset: presetSchema,
    artistId: id,
  }),
  z.object({
    kind: z.literal("live"),
    runKey: id,
    artistId: id,
    observation: observationSchema,
  }),
]);
export const scoutActionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("run-demo") }),
  z.object({ kind: z.literal("check-live"), runKey: id, artistId: id }),
  z.object({ kind: z.literal("research-artist"), runKey: id, artistId: id }),
]);
export const scoutContextSchema = z.object({
  runKey: id,
  preset: presetSchema,
  artistId: id.optional(),
  viewKind: demoViewKindSchema.optional(),
});

export type Candidate = z.infer<typeof candidateSchema>;
export type Observation = z.infer<typeof observationSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type DemoViewKind = z.infer<typeof demoViewKindSchema>;
export type ScoutView = z.infer<typeof scoutViewSchema>;
export type ScoutAction = z.infer<typeof scoutActionSchema>;
export type ScoutContext = z.infer<typeof scoutContextSchema>;
export function scoutViewContext(data: unknown): ScoutContext | undefined {
  const { data: view } = scoutViewSchema.safeParse(data);
  if (!view || view.kind === "live") return;
  const { runKey, preset } = view;
  if (view.kind === "ranking") return { runKey, preset };
  if (view.kind === "artist") return { runKey, preset, artistId: view.artistId };
  return { runKey, preset, artistId: view.artistId, viewKind: view.kind };
}

export type ScoutMessage = UIMessage<
  unknown,
  { "scout-view": ScoutView; "artist-report": ArtistReport }
>;

const time = (date: string) => Date.parse(date + "T00:00:00Z");
export const daysBetween = (start: string, end: string) =>
  (time(end) - time(start)) / DAY;
export function shiftDate(date: string, days: number) {
  return new Date(time(date) + days * DAY).toISOString().slice(0, 10);
}

export function observationsThrough(series: Observation[], asOf: string) {
  return Array.from(
    new Map(
      series
        .filter((point) => point.date <= asOf)
        .map((point) => [point.date, point]),
    ).values(),
  ).sort((left, right) => left.date.localeCompare(right.date));
}

function near(series: Observation[], date: string, tolerance = 2) {
  return series.reduce<Observation | undefined>((best, point) => {
    const distance = Math.abs(daysBetween(date, point.date));
    return distance <= tolerance &&
      (!best || distance < Math.abs(daysBetween(date, best.date)))
      ? point
      : best;
  }, undefined);
}

function change(series: Observation[], endDate: string) {
  const end = near(series, endDate, 3);
  const start = end && near(series, shiftDate(end.date, -30));
  if (!start || !end) return null;
  const net = end.value - start.value;
  return {
    start,
    end,
    net,
    percent: start.value > 0 ? (100 * net) / start.value : null,
  };
}

/** Exact observed endpoints keep a seven-day claim tied to seven actual days. */
export function audienceChanges(artist: Candidate, asOf: string) {
  const series = observationsThrough(artist.listeners, asOf);
  const end = series.at(-1);
  function between(startDate: string) {
    const start = series.find((point) => point.date === startDate);
    if (!start || !end || start.date >= end.date) return null;
    const net = end.value - start.value;
    return {
      start,
      end,
      net,
      percent: start.value > 0 ? (100 * net) / start.value : null,
    };
  }
  return {
    latest: end ?? null,
    week: end ? between(shiftDate(end.date, -7)) : null,
    month: end ? between(shiftDate(end.date, -30)) : null,
    releases: artist.events
      .filter((event) => event.type === "Release" && event.date <= asOf)
      .map((event) => ({ event, change: between(event.date) })),
  };
}

export function measureArtist(artist: Candidate, asOf: string) {
  const series = observationsThrough(artist.listeners, asOf);
  const latest = series.at(-1);
  const listeners =
    latest && daysBetween(latest.date, asOf) <= 3
      ? change(series, latest.date)
      : null;
  const followers = latest
    ? change(observationsThrough(artist.followers, asOf), latest.date)
    : null;
  const weekly = listeners
    ? [
        listeners.start,
        ...[-21, -14, -7].map((offset) =>
          near(series, shiftDate(listeners.end.date, offset)),
        ),
        listeners.end,
      ]
    : [];
  let consistency: number | null = null;
  if (weekly.length && weekly.every((point) => point !== undefined)) {
    const gains = weekly
      .slice(1)
      .map((point, index) => Math.max(0, point.value - weekly[index].value));
    const total = gains.reduce((sum, gain) => sum + gain, 0);
    // Four equal, positive intervals earn 1. A single surge earns 0.
    consistency = total > 0 ? (1 - Math.max(...gains) / total) / 0.75 : 0;
  }
  const status =
    latest && latest.value >= LISTENER_CAP
      ? "over-cap"
      : !listeners
        ? "incomplete"
        : listeners.percent === null
          ? "zero-baseline"
          : listeners.net <= 0
            ? "no-growth"
            : "ranked";
  return { artist, latest, listeners, followers, consistency, status } as const;
}

export type MeasuredArtist = ReturnType<typeof measureArtist>;
const scoreLabel = {
  "over-cap": "At or above the 500,000 listener cap",
  incomplete: "30-day listener history incomplete",
  "zero-baseline": "Percentage unavailable with a zero baseline",
  "no-growth": "No net listener growth in this window",
  ranked: "Eligible for ranking",
} as const;
export const artistStatus = (row: MeasuredArtist) => scoreLabel[row.status];

function normalize(value: number, cohort: number[]) {
  const low = Math.min(...cohort);
  const high = Math.max(...cohort);
  return high === low ? 0.5 : (value - low) / (high - low);
}

export function rankCandidates(snapshot: Snapshot, preset: Preset) {
  const measured = snapshot.candidates.map((artist) =>
    measureArtist(artist, snapshot.asOf),
  );
  const cohort = measured.flatMap((row) => {
    const listeners = row.listeners;
    return row.status === "ranked" && listeners?.percent != null
      ? [{ ...row, listeners: { ...listeners, percent: listeners.percent } }]
      : [];
  });
  const gains = cohort.map((row) => row.listeners.net);
  const percentages = cohort.map((row) => row.listeners.percent);
  const followerPercentages = cohort.flatMap(
    (row) => row.followers?.percent ?? [],
  );
  const weights = presets[preset];
  const ranked = cohort
    .map((row) => {
      const listenerScore =
        (normalize(row.listeners.net, gains) +
          normalize(row.listeners.percent, percentages)) /
        2;
      const followerPercent = row.followers?.percent;
      const availableWeight =
        weights.listeners +
        (followerPercent == null ? 0 : weights.followers) +
        (row.consistency == null ? 0 : weights.consistency);
      const points = {
        listeners: (100 * listenerScore * weights.listeners) / availableWeight,
        followers:
          followerPercent == null
            ? null
            : (100 *
                normalize(followerPercent, followerPercentages) *
                weights.followers) /
              availableWeight,
        consistency:
          row.consistency == null
            ? null
            : (100 * row.consistency * weights.consistency) / availableWeight,
      };
      const score =
        points.listeners + (points.followers ?? 0) + (points.consistency ?? 0);
      return { ...row, score, points };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.listeners.net - left.listeners.net ||
        left.artist.id.localeCompare(right.artist.id),
    );
  return {
    ranked: ranked.slice(0, RESULT_LIMIT),
    qualifyingCount: ranked.length,
    measured,
  };
}

export function parseSnapshot(payload: string) {
  try {
    const result = snapshotSchema.safeParse(JSON.parse(payload));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export const number = new Intl.NumberFormat("en-US");
export const signed = new Intl.NumberFormat("en-US", {
  signDisplay: "exceptZero",
  maximumFractionDigits: 1,
});
export const scoreNumber = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});
