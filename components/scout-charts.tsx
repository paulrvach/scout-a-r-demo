"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { Disclosure } from "@/components/scout-ui";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  number,
  scoreNumber,
  observationsThrough,
  shiftDate,
  type Candidate,
  type Preset,
  type Snapshot,
  rankCandidates,
} from "@/lib/scouting";

const scoreConfig = {
  listeners: { label: "Listener growth", color: "var(--chart-1)" },
  followers: { label: "Follower growth", color: "var(--chart-3)" },
  consistency: { label: "Consistency", color: "var(--chart-5)" },
} satisfies ChartConfig;

export function RankingChart({
  snapshot,
  preset,
}: {
  snapshot: Snapshot;
  preset: Preset;
}) {
  const { ranked } = rankCandidates(snapshot, preset);
  const data = ranked.slice(0, 3).map((row) => ({
    id: row.artist.id,
    name: row.artist.name,
    ...row.points,
    score: row.score,
  }));
  if (!data.length)
    return (
      <p className="text-sm text-muted-foreground">
        No artists met the ranking criteria.
      </p>
    );

  return (
    <div>
      <ChartContainer
        config={scoreConfig}
        className="h-40 w-full min-w-0 aspect-auto"
        aria-label="Top artist score contributions"
      >
        <BarChart
          data={data}
          layout="vertical"
          accessibilityLayer
          margin={{ left: 0, right: 10, top: 0, bottom: 0 }}
        >
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis
            type="number"
            domain={[0, 100]}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={88}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                formatter={(value, key) => {
                  const label =
                    scoreConfig[key as keyof typeof scoreConfig]?.label ?? key;
                  return (
                    <span>
                      {label} · {scoreNumber.format(Number(value))} points
                    </span>
                  );
                }}
              />
            }
          />
          <Bar
            dataKey="listeners"
            stackId="score"
            fill="var(--color-listeners)"
            isAnimationActive={false}
          />
          <Bar
            dataKey="followers"
            stackId="score"
            fill="var(--color-followers)"
            isAnimationActive={false}
          />
          <Bar
            dataKey="consistency"
            stackId="score"
            fill="var(--color-consistency)"
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {Object.entries(scoreConfig).map(([key, entry]) => (
          <span key={key} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2 rounded-[2px]"
              style={{ backgroundColor: entry.color }}
            />
            {entry.label}
          </span>
        ))}
      </div>
      <Disclosure plain summary="Score values" className="mt-3 text-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Artist</TableHead>
              <TableHead scope="col">Listeners</TableHead>
              <TableHead scope="col">Followers</TableHead>
              <TableHead scope="col">Consistency</TableHead>
              <TableHead scope="col">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.name}</TableCell>
                <TableCell>{scoreNumber.format(row.listeners)}</TableCell>
                <TableCell>
                  {row.followers === null
                    ? "—"
                    : scoreNumber.format(row.followers)}
                </TableCell>
                <TableCell>
                  {row.consistency === null
                    ? "—"
                    : scoreNumber.format(row.consistency)}
                </TableCell>
                <TableCell>{scoreNumber.format(row.score)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Disclosure>
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function dateLabel(value: unknown) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : "";
}

export function AudienceChart({
  primary,
  comparison,
  asOf,
}: {
  primary: Candidate;
  comparison?: Candidate;
  asOf: string;
}) {
  const start = shiftDate(asOf, -32);
  const audience = (artist?: Candidate) =>
    new Map(
      observationsThrough(artist?.listeners ?? [], asOf)
        .filter((point) => point.date >= start)
        .map((point) => [point.date, point.value]),
    );
  const one = audience(primary);
  const two = audience(comparison);
  const events = [primary, comparison].flatMap(
    (artist) =>
      artist?.events
        .filter((event) => event.date >= start && event.date <= asOf)
        .map((event) => ({ ...event, artist })) ?? [],
  );
  if (!one.size && !two.size)
    return (
      <p className="text-sm text-muted-foreground">
        No listener observations in this window.
      </p>
    );
  const dates = [
    ...new Set([
      ...one.keys(),
      ...two.keys(),
      ...events.map((event) => event.date),
    ]),
  ].sort();
  const data = dates.map((date) => ({
    date,
    timestamp: Date.parse(date),
    primary: one.get(date) ?? null,
    comparison: two.get(date) ?? null,
  }));
  const config = {
    primary: { label: primary.name, color: "var(--chart-1)" },
    ...(comparison
      ? { comparison: { label: comparison.name, color: "var(--chart-2)" } }
      : {}),
  } satisfies ChartConfig;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-2">
          <span className="w-4 border-t-2 border-chart-1" aria-hidden="true" />
          {primary.name}
        </span>
        {comparison && (
          <span className="inline-flex items-center gap-2">
            <span
              className="w-4 border-t-2 border-dashed border-chart-2"
              aria-hidden="true"
            />
            {comparison.name}
          </span>
        )}
      </div>
      <ChartContainer
        config={config}
        className="mt-2 h-44 w-full min-w-0 aspect-auto"
        aria-label="Spotify monthly listeners over time"
      >
        <LineChart
          data={data}
          accessibilityLayer
          margin={{ left: 0, right: 10, top: 12, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="timestamp"
            type="number"
            domain={[Date.parse(start), Date.parse(asOf)]}
            tickCount={4}
            tickFormatter={dateLabel}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <YAxis
            width={45}
            domain={[0, "auto"]}
            tickFormatter={(value: number) =>
              value >= 1000 ? `${Math.round(value / 1000)}k` : String(value)
            }
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <ChartTooltip
            filterNull
            content={
              <ChartTooltipContent
                labelFormatter={(_label, payload) =>
                  dateLabel(payload?.[0]?.payload?.date)
                }
              />
            }
          />
          {[...new Set(events.map((event) => event.date))].map((date) => (
            <ReferenceLine
              key={date}
              x={Date.parse(date)}
              stroke="var(--muted-foreground)"
              strokeDasharray="2 4"
            />
          ))}
          <Line
            type="linear"
            dataKey="primary"
            stroke="var(--color-primary)"
            strokeWidth={2}
            connectNulls
            dot={data.length <= 8 ? { r: 2 } : false}
            isAnimationActive={false}
          />
          {comparison && (
            <Line
              type="linear"
              dataKey="comparison"
              stroke="var(--color-comparison)"
              strokeWidth={2}
              strokeDasharray="5 4"
              connectNulls
              dot={data.length <= 8 ? { r: 2 } : false}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ChartContainer>
      <p className="mt-1 text-xs text-muted-foreground">
        Lines connect available observations.
      </p>
      {events.length > 0 && (
        <ul
          aria-label="Dated chart annotations"
          className="mt-2 space-y-1 text-xs text-muted-foreground"
        >
          {events
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((event, index) => (
              <li key={`${event.artist.id}-${index}`}>
                <time
                  dateTime={event.date}
                  className="mr-2 font-medium text-foreground"
                >
                  {dateLabel(event.date)}
                </time>
                {comparison && `${event.artist.name} · `}
                {event.type} ·{" "}
                {event.url ? (
                  <a
                    className="underline"
                    href={event.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {event.title}
                  </a>
                ) : (
                  event.title
                )}
              </li>
            ))}
        </ul>
      )}
      <Disclosure plain summary="Listener values" className="mt-3 text-xs">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Date (UTC)</TableHead>
              <TableHead scope="col">{primary.name}</TableHead>
              {comparison && (
                <TableHead scope="col">{comparison.name}</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data
              .filter((row) => row.primary !== null || row.comparison !== null)
              .map((row) => (
                <TableRow key={row.date}>
                  <TableCell>{row.date}</TableCell>
                  <TableCell>
                    {row.primary === null ? "—" : number.format(row.primary)}
                  </TableCell>
                  {comparison && (
                    <TableCell>
                      {row.comparison === null
                        ? "—"
                        : number.format(row.comparison)}
                    </TableCell>
                  )}
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Disclosure>
    </div>
  );
}
