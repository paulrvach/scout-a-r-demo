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

const youtubeId = /^[A-Za-z0-9_-]{11}$/;
const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);

export function youtubeLink(value: string | undefined) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.port ||
      url.username ||
      url.password
    )
      return;
    let videoId: string | null = null;
    if (url.hostname === "youtu.be") {
      const match = /^\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname);
      videoId = match ? match[1] : null;
    } else if (youtubeHosts.has(url.hostname)) {
      if (url.pathname === "/watch") {
        const candidate = url.searchParams.get("v");
        videoId = candidate && youtubeId.test(candidate) ? candidate : null;
      } else {
        const match = /^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})\/?$/.exec(
          url.pathname,
        );
        videoId = match ? match[1] : null;
      }
    }
    if (!videoId) return;
    return {
      id: videoId,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    };
  } catch {
    return;
  }
}

const imageHosts = new Set([
  "i.scdn.co",
  "image-cdn-fa.spotifycdn.com",
  "image-cdn-ak.spotifycdn.com",
  "assets.soundcharts.com",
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

export function candidateImageUrl(value: string | undefined) {
  const result = artworkUrl.safeParse(value);
  return result.success ? result.data : undefined;
}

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
