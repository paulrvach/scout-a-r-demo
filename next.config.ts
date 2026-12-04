import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  images: {
    remotePatterns: [
      "i.scdn.co",
      "image-cdn-fa.spotifycdn.com",
      "image-cdn-ak.spotifycdn.com",
      "assets.soundcharts.com",
    ].map((hostname) => ({ protocol: "https", hostname })),
  },
  // The build script runs TypeScript 7 before Next.js. Next still needs the
  // older TypeScript compiler API for configuration and editor tooling.
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
