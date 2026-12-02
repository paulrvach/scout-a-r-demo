"use client";

import { makeAssistantDataUI } from "@assistant-ui/react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  ExternalLink,
  Headphones,
  Minus,
  Radio,
} from "lucide-react";
import { useContext, useId, useState } from "react";
import { ScoutCover } from "@/components/scout-listening";
import { ScoutResultsContext } from "@/components/scout-results";
import {
  changeClass,
  Disclosure,
  sectionClass,
  sectionHeadingClass,
  textLinkClass,
  tileClass,
} from "@/components/scout-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  artistReportSchema,
  reportSearchLabel,
  reportSections,
  type ArtistReport,
} from "@/lib/artist-report";
import { spotifyLink, type Artwork } from "@/lib/scout-media";
import { number, signed } from "@/lib/scouting";
import { cn } from "@/lib/utils";

type Finding = ArtistReport["findings"][number];
type Audience = NonNullable<ArtistReport["audience"]>;

const dateLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const utcDate = (date: string) => new Date(date + "T00:00:00Z");

function ReportDate({ date }: { date: string }) {
  return <time dateTime={date}>{dateLabel.format(utcDate(date))}</time>;
}

function sourceLabel(href: string) {
  const { hostname, pathname } = new URL(href);
  const host = hostname.replace(/^(www|m)\./u, "");
  switch (host) {
    case "instagram.com": {
      const match = /^\/([\w.]{1,30})\/?$/u.exec(pathname);
      return match &&
        !["explore", "accounts", "reels", "stories"].includes(match[1])
        ? "Instagram · @" + match[1]
        : "Instagram";
    }
    case "tiktok.com":
      return /^\/@[\w.-]+\/?$/u.test(pathname)
        ? "TikTok · " + pathname.slice(1).replace(/\/$/u, "")
        : "TikTok";
    case "youtube.com":
      return /^\/@[\w.-]+\/?$/u.test(pathname)
        ? "YouTube · " + pathname.slice(1).replace(/\/$/u, "")
        : "YouTube";
    case "youtu.be":
      return "YouTube";
    case "open.spotify.com":
      return "Spotify";
    case "app.soundcharts.com":
      return "Soundcharts";
    default:
      return host.endsWith(".bandcamp.com") ? "Bandcamp" : host;
  }
}

function SourceLinks({ sources }: { sources: Finding["sources"] }) {
  const links = sources.map((source) => ({
    ...source,
    label: sourceLabel(source.url),
  }));
  return (
    <ul aria-label="Sources" className="mt-2 flex flex-wrap gap-1.5">
      {links.map(({ url, title, label }) => {
        const duplicate =
          links.filter((link) => link.label === label).length > 1;
        return (
          <li key={url} className="min-w-0 max-w-full">
            <Button asChild variant="outline" size="xs" className="max-w-full">
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                title={title || undefined}
                aria-label={
                  title && title !== label ? label + " · " + title : label
                }
              >
                <span className="min-w-0 truncate">
                  {duplicate && title ? title : label}
                </span>
                <ExternalLink aria-hidden="true" />
              </a>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

function Findings({ items }: { items: Finding[] }) {
  return (
    <ul className="divide-y divide-border text-sm leading-6">
      {items.map((item, index) => (
        <li key={index} className="py-3 first:pt-0 last:pb-0">
          <p className="[overflow-wrap:anywhere]">{item.text}</p>
          <SourceLinks sources={item.sources} />
        </li>
      ))}
    </ul>
  );
}

function AudienceSummary({ audience }: { audience: Audience }) {
  const { latest, change } = audience;
  const Direction =
    !change || change.net === 0
      ? Minus
      : change.net > 0
        ? ArrowUpRight
        : ArrowDownRight;
  return (
    <section aria-label="Saved Spotify evidence" className={sectionClass}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className={sectionHeadingClass}>Spotify audience</h3>
        <p className="text-xs text-muted-foreground">
          {audience.source === "soundcharts"
            ? "Soundcharts snapshot"
            : "Synthetic demo"}{" "}
          · <ReportDate date={audience.asOf} /> UTC
        </p>
      </div>
      <dl
        className={cn(
          "mt-3 grid gap-3",
          change && "@min-[18.75rem]/artist-report:grid-cols-2",
        )}
      >
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Monthly listeners</dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums">
            {latest ? (
              number.format(latest.value)
            ) : (
              <span className="text-sm">Unavailable</span>
            )}
          </dd>
          {latest && (
            <dd className="text-xs text-muted-foreground">
              <ReportDate date={latest.date} /> UTC
            </dd>
          )}
        </div>
        {change && (
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">
              Net listener change
            </dt>
            <dd
              className={cn(
                "mt-0.5 flex flex-wrap items-center gap-1 text-lg font-semibold tabular-nums",
                changeClass(change.net),
              )}
            >
              <Direction aria-hidden="true" className="size-4 shrink-0" />
              {signed.format(change.net)}
            </dd>
            <dd className="text-xs text-muted-foreground">
              {dateLabel.formatRange(
                utcDate(change.start),
                utcDate(change.end),
              )}{" "}
              UTC
            </dd>
          </div>
        )}
      </dl>
      {audience.profile && (
        <a
          href={audience.profile}
          target="_blank"
          rel="noreferrer"
          className={cn(textLinkClass, "mt-3")}
        >
          Artist source <ExternalLink aria-hidden="true" className="size-3" />
        </a>
      )}
    </section>
  );
}

export function ArtistReportCard({
  report,
  artwork,
}: {
  report: ArtistReport;
  artwork: Artwork;
}) {
  const headingId = useId();
  const [unavailableImages, setUnavailableImages] = useState<string[]>([]);
  const { audience } = report;
  const tracks = (audience?.tracks ?? []).map((track) => {
    const spotify = spotifyLink(track.url);
    return {
      ...track,
      image: spotify?.kind === "track" ? artwork[spotify.url] : undefined,
      platform: sourceLabel(track.url),
    };
  });
  const profile = spotifyLink(audience?.profile);
  const cachedPortrait =
    profile?.kind === "artist" ? artwork[profile.url] : undefined;
  const portrait =
    cachedPortrait && !unavailableImages.includes(cachedPortrait)
      ? cachedPortrait
      : undefined;
  const cover = tracks.find(
    ({ image }) => image && !unavailableImages.includes(image),
  );
  const heroImage = portrait ?? cover?.image;
  const takeaways = report.findings.filter(
    ({ section }) => section === "takeaway",
  );
  const NextHeading = takeaways.length ? "h4" : "h3";
  const showTakeaway = takeaways.length > 0 || Boolean(report.next);
  const social = report.findings.filter(({ section }) => section === "social");
  const showSocial =
    social.length > 0 ||
    report.search === "grounded" ||
    report.search === "no-sources";
  const supporting = (["identity", "releases", "live"] as const)
    .map((section) => ({
      label: reportSections[section],
      items: report.findings.filter((item) => item.section === section),
    }))
    .filter(({ items }) => items.length);

  return (
    <Card
      size="sm"
      role="article"
      aria-labelledby={headingId}
      className="@container/artist-report min-w-0 whitespace-normal bg-background ring-border"
    >
      <CardHeader>
        <div className="flex min-w-0 items-center gap-3">
          {heroImage ? (
            <ScoutCover
              src={heroImage}
              size={44}
              onImageError={(src) =>
                setUnavailableImages((images) =>
                  images.includes(src) ? images : [...images, src],
                )
              }
            />
          ) : (
            <ScoutCover
              size={44}
              initials={report.artist.slice(0, 2).toUpperCase()}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Artist report</p>
            <CardTitle>
              <h2 id={headingId} className="[overflow-wrap:anywhere]">
                {report.artist}
              </h2>
            </CardTitle>
          </div>
          <Badge
            variant={
              report.search === "grounded"
                ? "info"
                : report.search === "no-sources"
                  ? "outline"
                  : "warning"
            }
            className="max-w-full whitespace-normal"
          >
            <ReportDate date={report.asOf} /> UTC ·{" "}
            {reportSearchLabel[report.search]}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {audience && <AudienceSummary audience={audience} />}

        {(showTakeaway || showSocial) && (
          <div
            className={cn(
              "grid gap-3",
              showTakeaway &&
                showSocial &&
                "@min-[40rem]/artist-report:grid-cols-2",
            )}
          >
            {showTakeaway && (
              <section className={sectionClass}>
                {takeaways.length > 0 && (
                  <>
                    <h3 className={cn(sectionHeadingClass, "mb-2")}>
                      <Compass aria-hidden="true" />
                      Scout take
                    </h3>
                    <Findings items={takeaways} />
                  </>
                )}
                {report.next && (
                  <div
                    className={cn(
                      "min-w-0",
                      takeaways.length > 0 && "mt-3 border-t border-border pt-3",
                    )}
                  >
                    <NextHeading className={sectionHeadingClass}>
                      <ArrowRight aria-hidden="true" />
                      Next step
                    </NextHeading>
                    <p className="mt-1 text-sm leading-6 [overflow-wrap:anywhere]">
                      {report.next}
                    </p>
                  </div>
                )}
              </section>
            )}

            {showSocial && (
              <section className={cn(sectionClass, "min-w-0")}>
                <h3 className={cn(sectionHeadingClass, "mb-2")}>
                  <Radio aria-hidden="true" />
                  Social media
                </h3>
                {social.length > 0 ? (
                  <Findings items={social} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No citable public social findings returned.
                  </p>
                )}
              </section>
            )}
          </div>
        )}

        {tracks.length > 0 && (
          <section className="space-y-2">
            <h3 className={sectionHeadingClass}>
              <Headphones aria-hidden="true" />
              Tracks to hear
            </h3>
            <ul className="grid gap-2 @min-[27rem]/artist-report:grid-cols-2">
              {tracks.map(({ url, title, image, platform }) => (
                <li key={url} className="min-w-0">
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(tileClass, "group h-full")}
                  >
                    <ScoutCover src={image} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold [overflow-wrap:anywhere]">
                        {title}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {platform}
                      </span>
                    </span>
                    <ExternalLink
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {supporting.length > 0 && (
          <section className="space-y-2">
            <h3 className={sectionHeadingClass}>Supporting evidence</h3>
            {supporting.map(({ label, items }) => (
              <Disclosure key={label} summary={label}>
                <Findings items={items} />
              </Disclosure>
            ))}
          </section>
        )}

        {report.gaps.length > 0 && (
          <section className="space-y-1">
            <h3 className={sectionHeadingClass}>Public web coverage gaps</h3>
            <ul className="list-disc space-y-1 pl-5 text-xs leading-5 text-muted-foreground">
              {report.gaps.map((gap, index) => (
                <li key={index} className="[overflow-wrap:anywhere]">
                  {gap}
                </li>
              ))}
            </ul>
          </section>
        )}
      </CardContent>
    </Card>
  );
}

function SavedArtistReport({ data }: { data: unknown }) {
  const context = useContext(ScoutResultsContext);
  const parsed = artistReportSchema.safeParse(data);
  return parsed.success ? (
    <ArtistReportCard report={parsed.data} artwork={context?.artwork ?? {}} />
  ) : null;
}

export const ScoutArtistReport = makeAssistantDataUI({
  name: "artist-report",
  render: SavedArtistReport,
});
