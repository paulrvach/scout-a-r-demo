import { z } from "zod";

export function spotifyLink(value: string | undefined) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (
      url.origin !== "https://open.spotify.com" ||
      url.username ||
      url.password
    )
      return;
    const match =
      /^\/(?:intl-[a-z-]+\/)?(artist|track)\/([A-Za-z0-9]{22})\/?$/.exec(
        url.pathname,
      );
    if (match)
      return {
        kind: match[1],
        id: match[2],
        url: `https://open.spotify.com/${match[1]}/${match[2]}`,
      };
  } catch {
    return;
  }
}

const imageHosts = new Set([
  "i.scdn.co",
  "image-cdn-fa.spotifycdn.com",
  "image-cdn-ak.spotifycdn.com",
]);
export const artworkUrl = z
  .url({ protocol: /^https$/ })
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        imageHosts.has(url.hostname) &&
        !url.port &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  });
export type Artwork = Record<string, string>;

export function readArtwork(data: unknown): Artwork {
  const result = z.record(z.string(), z.unknown()).safeParse(data);
  if (!result.success) return {};
  const valid: Artwork = {};
  for (const [key, value] of Object.entries(result.data)) {
    const link = spotifyLink(key);
    const image = artworkUrl.safeParse(value);
    if (link && image.success) valid[link.url] = image.data;
  }
  return valid;
}
