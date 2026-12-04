import rosterData from "../demo-data/roster.json";
import rosterArtwork from "../demo-data/roster-artwork.json";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { dynamicTool } from "ai";
import { z } from "zod";
import {
  observationSchema,
  observationsThrough,
  parseSnapshot,
  type Candidate,
  type Snapshot,
} from "./scouting";
import { connectSoundcharts } from "./soundcharts";
import { readArtwork } from "./scout-media";

const demoBundleSchema = z.object({
  snapshot: z.unknown(),
  artwork: z.unknown(),
});

function hostedDemoData() {
  const bundle = process.env.SCOUT_DEMO_DATA?.trim();
  if (!bundle) return;
  return demoBundleSchema.parse(
    JSON.parse(
      gunzipSync(Buffer.from(bundle, "base64"), {
        maxOutputLength: 256_000,
      }).toString("utf8"),
    ),
  );
}

export async function loadDemoSnapshot(): Promise<Snapshot> {
  const snapshot = parseSnapshot(JSON.stringify(rosterData));
  if (!snapshot) throw new Error("Invalid roster demo snapshot.");
  return {
    ...snapshot,
    reference: undefined,
    candidates: snapshot.candidates.filter((artist) =>
      artist.routes.includes("lookup"),
    ),
  };
}

export async function loadDemoArtwork() {
  const hosted = hostedDemoData();
  if (hosted)
    return { ...readArtwork(hosted.artwork), ...readArtwork(rosterArtwork) };
  try {
    const file = await readFile(
      join(process.cwd(), "demo-data", "spotify-media.local.json"),
      "utf8",
    );
    return { ...readArtwork(JSON.parse(file)), ...readArtwork(rosterArtwork) };
  } catch {
    return readArtwork(rosterArtwork);
  }
}

const historyResult = z.object({
  structuredContent: z.object({
    items: z.array(z.object({ date: z.string(), value: z.number() })).max(10),
  }),
});

export async function liveObservation(artist: Candidate, signal: AbortSignal) {
  const token = process.env.SOUNDCHARTS_MCP_ACCESS_TOKEN?.trim();
  if (!token) return null;

  let connection: Awaited<ReturnType<typeof connectSoundcharts>> | undefined;
  try {
    connection = await connectSoundcharts(token, signal);
    const history = connection.tools.get_artist_platform_streaming_audience as
      ReturnType<typeof dynamicTool> | undefined;
    const result = await history?.execute?.(
      { artistId: artist.id, platform: "spotify", limit: 3 },
      {
        toolCallId: crypto.randomUUID(),
        messages: [],
        context: {},
        abortSignal: signal,
      },
    );
    const decoded = historyResult.safeParse(result);
    if (!decoded.success) return null;
    const points = decoded.data.structuredContent.items.flatMap((item) => {
      const point = observationSchema.safeParse({
        date: item.date.slice(0, 10),
        value: item.value,
      });
      return point.success ? [point.data] : [];
    });
    return (
      observationsThrough(points, new Date().toISOString().slice(0, 10)).at(
        -1,
      ) ?? null
    );
  } catch {
    signal.throwIfAborted();
    return null;
  } finally {
    await connection?.close();
  }
}
