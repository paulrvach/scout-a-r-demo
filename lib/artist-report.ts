import { z } from "zod";

export const reportSections = {
  identity: "Artist identity",
  social: "Social media",
  releases: "Music and release activity",
  live: "Live shows and industry context",
  takeaway: "Why this matters",
} as const;

const sectionKey = z.enum(
  Object.keys(reportSections) as [ReportSection, ...ReportSection[]],
);
export type ReportSection = keyof typeof reportSections;

const source = z.object({
  url: z.url({ protocol: /^https$/ }).max(1024),
  title: z.string().max(180),
});
const finding = z.object({
  section: sectionKey,
  text: z.string().min(1).max(600),
  sources: z.array(source).min(1).max(4),
});
const audience = z.object({
  source: z.enum(["soundcharts", "synthetic"]),
  asOf: z.iso.date(),
  latest: z.object({ date: z.iso.date(), value: z.number() }).optional(),
  change: z
    .object({ net: z.number(), start: z.iso.date(), end: z.iso.date() })
    .nullable(),
  profile: source.shape.url.optional(),
  tracks: z
    .array(z.object({ title: z.string(), url: source.shape.url }))
    .max(2),
});

export const artistReportSchema = z.object({
  artist: z.string().min(1).max(240),
  asOf: z.iso.date(),
  search: z.enum([
    "grounded",
    "no-sources",
    "unavailable",
    "disconnected",
    "synthetic",
  ]),
  findings: z.array(finding).max(14),
  gaps: z.array(z.string().max(600)).max(3),
  next: z.string().max(600).optional(),
  audience: audience.optional(),
});

export type ArtistReport = z.infer<typeof artistReportSchema>;

export const reportSearchLabel: Record<ArtistReport["search"], string> = {
  grounded: "Public web search",
  "no-sources": "No citable web findings returned",
  unavailable: "Web search is temporarily unavailable",
  disconnected: "Web search requires the Meta Model API connection",
  synthetic: "Web search is skipped for synthetic demo artists",
};
