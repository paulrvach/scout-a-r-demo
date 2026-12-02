import { readFile, rename, writeFile } from "node:fs/promises";
import { artworkUrl, readArtwork, spotifyLink } from "../lib/scout-media.ts";
import { parseSnapshot } from "../lib/scouting.ts";

const folder = new URL("../demo-data/", import.meta.url);
const target = new URL("spotify-media.local.json", folder);
const snapshot = parseSnapshot(
  await readFile(new URL("soundcharts.local.json", folder), "utf8"),
);
if (!snapshot) throw new Error("The pinned snapshot is invalid.");
const artwork = await readFile(target, "utf8")
  .then((file) => readArtwork(JSON.parse(file)))
  .catch(() => ({}));
const links = new Set(
  snapshot.candidates.flatMap((artist) =>
    [artist.sourceUrl, ...artist.tracks.map((track) => track.url)].flatMap(
      (url) => spotifyLink(url)?.url ?? [],
    ),
  ),
);
for (const link of links) {
  if (artwork[link]) continue;
  const endpoint = new URL("https://open.spotify.com/oembed");
  endpoint.searchParams.set("url", link);
  try {
    const result = await fetch(endpoint, {
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    if (result.status === 429) break;
    if (!result.ok) continue;
    const data = await result.json();
    const image = artworkUrl.safeParse(data?.thumbnail_url);
    if (image.success) artwork[link] = image.data;
  } catch {
    // Keep the cached images and allow an individual link to fall back.
  }
}
const temp = new URL(".spotify-media-capture.local.json", folder);
await writeFile(temp, JSON.stringify(artwork, null, 2) + "\n", { mode: 0o600 });
await rename(temp, target);
console.log(
  `Cached Spotify artwork for ${[...links].filter((link) => artwork[link]).length} of ${links.size} saved links.`,
);
