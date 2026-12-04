"use client";

import { makeAssistantDataUI, useAui, useAuiState } from "@assistant-ui/react";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChartNoAxesColumnIncreasing,
  ExternalLink,
  FileText,
  MessageSquare,
  Radio,
  Search,
} from "lucide-react";
import {
  createContext,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { spotifyLink, type Artwork } from "@/lib/scout-media";
import { ScoutCover, ScoutListening } from "@/components/scout-listening";
import { AudienceChart, RankingChart } from "@/components/scout-charts";
import {
  changeClass,
  Disclosure,
  textLinkClass,
  tileClass,
} from "@/components/scout-ui";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  artistStatus,
  audienceChanges,
  DEMO_BRIEF,
  measureArtist,
  number,
  parseSnapshot,
  presetLabel,
  presets,
  rankCandidates,
  scoreNumber,
  scoutViewSchema,
  signed,
  type MeasuredArtist,
  type Preset,
  type ScoutAction,
  type ScoutContext,
  type Snapshot,
} from "@/lib/scouting";

export const ScoutResultsContext = createContext<{
  sessionId: Id<"researchSessions">;
  artwork: Artwork;
  openResults: (selection: ScoutContext, focus?: boolean) => void;
  showChat: () => void;
  readOnly: boolean;
} | null>(null);

function useResultsContext() {
  const context = useContext(ScoutResultsContext);
  if (!context) throw new Error("Scout results require a research thread.");
  return context;
}

function useScoutMessage() {
  const aui = useAui();
  const { showChat } = useResultsContext();
  const running = useAuiState((state) => state.thread.isRunning);
  return {
    running,
    send(text: string, action?: ScoutAction) {
      showChat();
      aui.thread().append({
        role: "user",
        content: [{ type: "text", text }],
        ...(action && { metadata: { custom: { scoutAction: action } } }),
      });
    },
  };
}

export function DemoButton() {
  const { send, running } = useScoutMessage();
  return (
    <Button
      disabled={running}
      onClick={() => send(DEMO_BRIEF, { kind: "run-demo" })}
    >
      <Search aria-hidden="true" /> Review the roster
    </Button>
  );
}

function SnapshotBadge({ snapshot }: { snapshot: Snapshot }) {
  return (
    <Badge
      variant={snapshot.source === "soundcharts" ? "info" : "warning"}
      className="max-w-full whitespace-normal"
    >
      {snapshot.source === "soundcharts"
        ? "Soundcharts snapshot"
        : "Synthetic demo"}{" "}
      · {snapshot.asOf} UTC
    </Badge>
  );
}

function useSnapshot(sessionId: Id<"researchSessions">, runKey?: string) {
  const run = useQuery(
    api.research.byRun,
    runKey ? { sessionId, runKey } : "skip",
  );
  const snapshot = useMemo(
    () => (run ? parseSnapshot(run.payload) : null),
    [run],
  );
  return { snapshot, loading: !!runKey && run === undefined };
}

function ChatArtistCard({
  row,
  label,
  artwork,
  onOpen,
}: {
  row: MeasuredArtist;
  label?: string;
  artwork: Artwork;
  onOpen: () => void;
}) {
  const { artist, latest, listeners } = row;
  const detailsId = useId();
  const profile = spotifyLink(artist.sourceUrl);
  return (
    <button
      type="button"
      aria-label={`View ${artist.name} in Results`}
      aria-describedby={detailsId}
      onClick={onOpen}
      className={cn(tileClass, "group h-full w-full items-start")}
    >
      <ScoutCover
        size={44}
        src={profile?.kind === "artist" ? artwork[profile.url] : undefined}
        initials={artist.name.slice(0, 2).toUpperCase()}
      />
      <span className="min-w-0 flex-1">
        {label && (
          <span className="block text-xs text-muted-foreground">{label}</span>
        )}
        <span className="block break-words text-sm font-semibold">
          {artist.name}
        </span>
        <span id={detailsId} className="block">
          <span className="block text-xs tabular-nums text-muted-foreground">
            {latest
              ? `${number.format(latest.value)} monthly listeners`
              : "Listener count unavailable"}
          </span>
          {listeners?.percent != null ? (
            <span className="block text-xs tabular-nums text-muted-foreground">
              <span
                className={cn("font-medium", changeClass(listeners.percent))}
              >
                {signed.format(listeners.percent)}%
              </span>{" "}
              from {listeners.start.date} to {listeners.end.date}
            </span>
          ) : (
            <span className="block text-xs text-muted-foreground">
              {artistStatus(row)}
            </span>
          )}
        </span>
      </span>
      <ArrowRight
        aria-hidden="true"
        className="mt-1 size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground"
      />
    </button>
  );
}

function ChatScoutView({ data }: { data: unknown }) {
  const { sessionId, openResults, artwork } = useResultsContext();
  const parsed = scoutViewSchema.safeParse(data);
  const view = parsed.success ? parsed.data : undefined;
  const { snapshot, loading } = useSnapshot(sessionId, view?.runKey);
  if (!view) return null;
  if (loading)
    return (
      <span className="text-xs text-muted-foreground" role="status">
        Loading saved evidence…
      </span>
    );
  if (!snapshot)
    return (
      <p className="mt-2 text-sm text-muted-foreground">
        The saved evidence is unavailable.
      </p>
    );
  const artist =
    view.kind === "ranking"
      ? undefined
      : snapshot.candidates.find((item) => item.id === view.artistId);
  const heading =
    view.kind === "ranking"
      ? snapshot.mode === "roster"
        ? "Darkroom roster review"
        : "Scouting ranks"
      : view.kind === "artist"
        ? `${artist?.name ?? "Artist"} · Listener history`
        : `${artist?.name ?? "Artist"} · Live check`;
  const ranking =
    view.kind === "ranking" ? rankCandidates(snapshot, view.preset) : undefined;
  const referenceLead = snapshot.reference;
  const reference = ranking?.measured.find(
    (row) => row.artist.id === referenceLead?.artistId,
  );
  const openArtist = (artistId: string) =>
    openResults(
      {
        runKey: view.runKey,
        preset: view.kind === "live" ? "balanced" : view.preset,
        artistId,
      },
      true,
    );
  return (
    <Card
      size="sm"
      className="min-w-0 whitespace-normal bg-background ring-border"
    >
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{heading}</CardTitle>
          {view.kind === "live" ? (
            <Badge variant="success">
              <Radio aria-hidden="true" /> Soundcharts check
            </Badge>
          ) : (
            <SnapshotBadge snapshot={snapshot} />
          )}
        </div>
      </CardHeader>
      <CardContent>
        {view.kind === "ranking" && ranking && (
          <div className="space-y-3">
            {(snapshot.mode === "roster" ? ranking.measured : ranking.ranked)
              .length ? (
              <ol
                aria-label="Ranked artists"
                className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]"
              >
                {(snapshot.mode === "roster"
                  ? ranking.measured
                  : ranking.ranked
                ).map((row, index) => (
                  <li key={row.artist.id} className="min-w-0">
                    <ChatArtistCard
                      row={row}
                      label={
                        snapshot.mode === "roster"
                          ? "Roster review"
                          : `Rank ${index + 1}`
                      }
                      artwork={artwork}
                      onOpen={() => openArtist(row.artist.id)}
                    />
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">
                No artists met the ranking criteria.
              </p>
            )}
            {referenceLead &&
              reference &&
              !ranking.ranked.some(
                (row) => row.artist.id === reference.artist.id,
              ) && (
                <ChatArtistCard
                  row={reference}
                  label={`Reference lead via ${referenceLead.name}`}
                  artwork={artwork}
                  onOpen={() => openArtist(reference.artist.id)}
                />
              )}
            {snapshot.mode !== "roster" && ranking.ranked.length > 0 && (
              <Disclosure summary="Score breakdown">
                <RankingChart snapshot={snapshot} preset={view.preset} />
              </Disclosure>
            )}
          </div>
        )}
        {view.kind === "artist" && artist && (
          <div className="space-y-3">
            <ChatArtistCard
              row={measureArtist(artist, snapshot.asOf)}
              artwork={artwork}
              onOpen={() => openArtist(artist.id)}
            />
            <AudienceChart primary={artist} asOf={snapshot.asOf} />
          </div>
        )}
        {view.kind === "live" && (
          <p className="text-sm">
            <span className="mr-2 text-lg font-semibold tabular-nums">
              {number.format(view.observation.value)}
            </span>
            Spotify monthly listeners · {view.observation.date} UTC
          </p>
        )}
        <Button
          className="mt-3"
          variant="outline"
          onClick={() =>
            openResults(
              {
                runKey: view.runKey,
                preset: view.kind === "live" ? "balanced" : view.preset,
                artistId: artist?.id,
              },
              true,
            )
          }
        >
          Open Results <ArrowRight aria-hidden="true" />
        </Button>
      </CardContent>
    </Card>
  );
}

export const ScoutVisuals = makeAssistantDataUI({
  name: "scout-view",
  render: ChatScoutView,
});

type ShortlistEntry = Doc<"shortlist">;
const fieldClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-muted-foreground focus-visible:ring-4 focus-visible:ring-foreground/10";

function DecisionForm({
  sessionId,
  runKey,
  artistId,
  preset,
  previous: stored,
  readOnly,
}: {
  sessionId: Id<"researchSessions">;
  runKey: string;
  artistId: string;
  preset: Preset;
  previous?: ShortlistEntry;
  readOnly: boolean;
}) {
  const saveDecision = useMutation(api.research.saveDecision);
  const memory = useQuery(api.research.listeningMemory, {
    sessionId,
    artistId,
  });
  const previous = memory?.[0] ?? stored;
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  if (readOnly) {
    if (!previous) return null;
    return (
      <section className="space-y-2 border-t border-border pt-3">
        <h3 className="text-sm font-semibold">
          {previous.example
            ? "Example listening note"
            : "Saved listening decision"}
        </h3>
        <p className="text-sm">
          {previous.decision === "listen" ? "Listen" : "Watch"} ·{" "}
          {previous.note}
        </p>
        <p className="text-xs text-muted-foreground">
          Revisit when {previous.revisit}
        </p>
      </section>
    );
  }
  return (
    <form
      key={`${previous?._id}-${previous?.updatedAt}`}
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const decision = data.get("decision") === "watch" ? "watch" : "listen";
        const note = String(data.get("note") ?? "").trim();
        const revisit = String(data.get("revisit") ?? "").trim();
        if (!note || !revisit || saving) {
          setStatus("Enter a listening note and a condition to revisit.");
          return;
        }
        setStatus("");
        setSaving(true);
        try {
          await saveDecision({
            sessionId,
            runKey,
            artistId,
            preset,
            decision,
            note,
            revisit,
            recording: String(data.get("recording") ?? "").trim(),
          });
          setStatus("Decision saved.");
        } catch {
          setStatus("Could not save the decision. Please try again.");
        } finally {
          setSaving(false);
        }
      }}
    >
      {previous?.example && (
        <p className="text-xs text-muted-foreground">
          Example listening note. Save your own review below.
        </p>
      )}
      <label className="block space-y-1 text-xs font-medium">
        Recording or version
        <input
          name="recording"
          className={fieldClass}
          maxLength={240}
          defaultValue={previous?.recording}
          placeholder="e.g. Hound · live performance"
        />
      </label>
      <fieldset className="border-t border-border pt-3">
        <legend className="pr-2 text-sm font-semibold">
          Shortlist decision
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {(["listen", "watch"] as const).map((decision) => (
            <label
              key={decision}
              className="flex cursor-pointer flex-col gap-1 rounded-md border border-input px-2.5 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-secondary has-[:focus-visible]:outline-2"
            >
              <span className="font-medium">
                {decision === "listen" ? "Listen" : "Watch"}
              </span>
              <span className="text-xs text-muted-foreground">
                {decision === "listen"
                  ? "Review the music"
                  : "Monitor momentum"}
              </span>
              <input
                className="sr-only"
                type="radio"
                name="decision"
                value={decision}
                defaultChecked={(previous?.decision ?? "listen") === decision}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1 text-xs font-medium">
        Listening note
        <textarea
          name="note"
          className={fieldClass}
          rows={2}
          placeholder="What stood out while listening?"
          maxLength={1000}
          required
          defaultValue={previous?.note}
        />
      </label>
      <label className="block space-y-1 text-xs font-medium">
        Revisit when
        <input
          name="revisit"
          placeholder="e.g. When their next single drops"
          className={fieldClass}
          maxLength={300}
          required
          defaultValue={previous?.revisit}
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save decision"}
        </Button>
        <span className="text-xs text-muted-foreground" role="status">
          {status ||
            (previous ? `Saved under ${presetLabel[previous.preset]}` : "")}
        </span>
      </div>
    </form>
  );
}

function Metrics({ row }: { row: MeasuredArtist }) {
  const changes = audienceChanges(row.artist, row.latest?.date ?? "1970-01-01");
  const windows = [
    { label: "7-day change", change: changes.week },
    { label: "30-day change", change: changes.month },
    ...changes.releases.map(({ event, change }) => ({
      label: `Since ${event.title}`,
      change,
    })),
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div>
        <dt className="text-xs text-muted-foreground">
          Latest monthly listeners
        </dt>
        <dd className="tabular-nums">
          {row.latest ? number.format(row.latest.value) : "Unavailable"}
        </dd>
        <dd className="text-xs text-muted-foreground">
          {row.latest?.date} UTC
        </dd>
      </div>
      {windows.map(({ label, change }) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className={cn("tabular-nums", changeClass(change?.net))}>
            {change
              ? `${signed.format(change.net)}${change.percent === null ? "" : ` (${signed.format(change.percent)}%)`}`
              : "History incomplete"}
          </dd>
          {change && (
            <dd className="text-xs text-muted-foreground">
              {change.start.date} to {change.end.date} UTC
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

function RunResults({
  snapshot,
  selection,
  select,
  previousDecisions,
}: {
  snapshot: Snapshot;
  selection: ScoutContext;
  select: (selection: ScoutContext) => void;
  previousDecisions: ShortlistEntry[] | undefined;
}) {
  const { sessionId, artwork, readOnly } = useResultsContext();
  const { send, running } = useScoutMessage();
  const [compareId, setCompareId] = useState<string>();
  const evidenceTitle = useRef<HTMLHeadingElement>(null);
  const { ranked, measured, qualifyingCount } = useMemo(
    () => rankCandidates(snapshot, selection.preset),
    [snapshot, selection.preset],
  );
  const baselineOrder = useMemo(
    () => rankCandidates(snapshot, "balanced").ranked,
    [snapshot],
  );
  const roster = snapshot.mode === "roster";
  const focused = roster || Boolean(snapshot.focusArtistId);
  const active =
    measured.find((row) => row.artist.id === selection.artistId) ??
    measured.find((row) => row.artist.id === snapshot.focusArtistId) ??
    ranked[0] ??
    measured[0];
  const eligibleComparisons = measured.filter(
    (row) =>
      row.artist.id !== active.artist.id && row.artist.listeners.length > 0,
  );
  const defaultComparison = ranked.find(
    (row) => row.artist.id !== active.artist.id,
  );
  const comparison =
    compareId === undefined
      ? defaultComparison
      : eligibleComparisons.find((row) => row.artist.id === compareId);
  const added = ranked.find(
    (row) => !baselineOrder.some((prior) => prior.artist.id === row.artist.id),
  );
  const removed = baselineOrder.find(
    (row) => !ranked.some((next) => next.artist.id === row.artist.id),
  );
  const referenceLead = snapshot.reference;
  const reference = measured.find(
    (row) => row.artist.id === referenceLead?.artistId,
  );
  const early = measured.filter(
    (row) => row.status === "incomplete" || row.status === "zero-baseline",
  );
  const heldOut = measured.filter(
    (row) =>
      row.artist.id !== referenceLead?.artistId &&
      (row.status === "over-cap" || row.status === "no-growth"),
  );
  const previous = previousDecisions?.find(
    (entry) => entry.artistId === active.artist.id,
  );
  const choose = (artistId: string) => {
    if (artistId === compareId) setCompareId(active.artist.id);
    select({ ...selection, artistId });
  };
  const showEvidence = () => {
    evidenceTitle.current?.scrollIntoView({ block: "start" });
    evidenceTitle.current?.focus({ preventScroll: true });
  };
  const currentRank = focused
    ? undefined
    : ranked.find((row) => row.artist.id === active.artist.id);
  return (
    <div className="space-y-4 pt-4">
      <div className="space-y-2">
        <SnapshotBadge snapshot={snapshot} />
        {!focused && (
          <p className="text-sm text-muted-foreground">
            Alternative · Spotify monthly listeners under 500,000 · 30-day
            growth
          </p>
        )}
      </div>
      {roster && snapshot.candidates.length > 1 && (
        <section aria-label="Roster artists" className="flex flex-wrap gap-2">
          {measured.map((row) => (
            <Button
              key={row.artist.id}
              size="sm"
              variant={
                active.artist.id === row.artist.id ? "default" : "outline"
              }
              aria-pressed={active.artist.id === row.artist.id}
              onClick={() => choose(row.artist.id)}
            >
              {row.artist.name}
            </Button>
          ))}
        </section>
      )}
      {!focused && (
        <section aria-label="Artist ranking" className="space-y-2">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Ranking preset"
          >
            {(["balanced", "steady"] as const).map((preset) => (
              <Button
                key={preset}
                size="sm"
                className="transition-none"
                variant={selection.preset === preset ? "default" : "outline"}
                aria-pressed={selection.preset === preset}
                onClick={() => select({ ...selection, preset })}
              >
                {presetLabel[preset]}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {qualifyingCount} qualified
              {qualifyingCount > ranked.length
                ? ` · top ${ranked.length} shown`
                : ""}
            </p>
            <Button
              variant="link"
              size="xs"
              className="px-0"
              onClick={showEvidence}
            >
              {comparison ? "View comparison" : "View artist evidence"}{" "}
              <ArrowDown aria-hidden="true" />
            </Button>
          </div>
          <ol className="divide-y divide-border rounded-lg border border-border">
            {ranked.map((row, index) => {
              const previousIndex = baselineOrder.findIndex(
                (entry) => entry.artist.id === row.artist.id,
              );
              const change = previousIndex - index;
              return (
                <li key={row.artist.id}>
                  <button
                    type="button"
                    aria-pressed={row.artist.id === active.artist.id}
                    className="flex w-full min-w-0 items-center gap-2 px-2.5 py-2.5 text-left text-sm hover:bg-muted/60 aria-pressed:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                    onClick={() => choose(row.artist.id)}
                  >
                    <span className="w-4 shrink-0 text-xs tabular-nums text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="flex-1 break-words font-medium">
                      {row.artist.name}
                    </span>
                    {selection.preset === "steady" &&
                      (previousIndex < 0 ? (
                        <Badge variant="info">New in top five</Badge>
                      ) : (
                        change !== 0 && (
                          <span
                            className={cn(
                              "flex shrink-0 items-center text-xs",
                              changeClass(change),
                            )}
                            title="Place change from Balanced"
                          >
                            {change > 0 ? (
                              <ArrowUp className="size-3" aria-label="Up" />
                            ) : (
                              <ArrowDown className="size-3" aria-label="Down" />
                            )}
                            {Math.abs(change)}
                          </span>
                        )
                      ))}
                    <span className="shrink-0 font-medium tabular-nums">
                      {scoreNumber.format(row.score)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {selection.preset === "steady" && (
            <p
              className="text-xs leading-relaxed text-muted-foreground"
              role="status"
            >
              {added && removed && (
                <>
                  <span className="font-medium text-foreground">
                    {added.artist.name}
                  </span>{" "}
                  replaced {removed.artist.name} in the top five.{" "}
                </>
              )}
              Consistency weight rose from {presets.balanced.consistency}% to{" "}
              {presets.steady.consistency}%.
            </p>
          )}
        </section>
      )}
      {referenceLead && reference && (
        <section
          aria-label="Reference lead"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
        >
          <p className="text-xs">
            <span className="font-semibold">Reference lead</span>{" "}
            <span className="text-muted-foreground">
              · {referenceLead.name} → {reference.artist.name}
            </span>
            <br />
            <span className="text-muted-foreground">
              {snapshot.source === "soundcharts"
                ? "Spotify listening affinity"
                : "Illustrative listening affinity"}
              {reference.listeners && reference.listeners.percent !== null && (
                <>
                  {" · "}
                  <span className={changeClass(reference.listeners.percent)}>
                    {signed.format(reference.listeners.percent)}%
                  </span>{" "}
                  listeners
                </>
              )}
            </span>
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => choose(reference.artist.id)}
          >
            View {reference.artist.name}
          </Button>
        </section>
      )}
      <Card size="sm" className="bg-background ring-border">
        <CardHeader>
          <h3
            ref={evidenceTitle}
            tabIndex={-1}
            className="scroll-mt-3 text-sm font-medium"
          >
            {active.artist.name} · Spotify monthly listeners
          </h3>
        </CardHeader>
        <CardContent className="space-y-4">
          {eligibleComparisons.length > 0 && (
            <label className="block space-y-1 text-xs font-medium">
              Compare with
              <select
                className={fieldClass}
                value={comparison?.artist.id ?? ""}
                onChange={(event) => setCompareId(event.target.value)}
              >
                <option value="">No comparison</option>
                {eligibleComparisons.map((row) => (
                  <option key={row.artist.id} value={row.artist.id}>
                    {row.artist.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <AudienceChart
            primary={active.artist}
            comparison={comparison?.artist}
            asOf={snapshot.asOf}
          />
          <Metrics row={active} />
          {comparison && (
            <div className="border-t border-border pt-2">
              <p className="mb-1 text-xs font-medium">
                {comparison.artist.name}
              </p>
              <Metrics row={comparison} />
            </div>
          )}
          {currentRank && (
            <p className="text-xs text-muted-foreground">
              Score points · Listeners{" "}
              {scoreNumber.format(currentRank.points.listeners)} · Followers{" "}
              {currentRank.points.followers === null
                ? "Unavailable"
                : scoreNumber.format(currentRank.points.followers)}{" "}
              · Consistency{" "}
              {currentRank.points.consistency === null
                ? "Unavailable"
                : scoreNumber.format(currentRank.points.consistency)}
            </p>
          )}
          {!focused && active.status !== "ranked" && (
            <p className="text-xs text-muted-foreground">
              {artistStatus(active)}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {!readOnly && (
              <>
                <Button
                  disabled={running}
                  size="sm"
                  onClick={() =>
                    send(
                      `Build an artist report on ${active.artist.name}, including social media.`,
                      {
                        kind: "research-artist",
                        runKey: selection.runKey,
                        artistId: active.artist.id,
                      },
                    )
                  }
                >
                  <FileText aria-hidden="true" /> Build artist report
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={running}
                  onClick={() => {
                    select({ ...selection, artistId: active.artist.id });
                    send(
                      `Chart ${active.artist.name}'s saved listener history and explain what changed.`,
                    );
                  }}
                >
                  <MessageSquare aria-hidden="true" /> Ask Scout to explain
                </Button>
                {snapshot.source === "soundcharts" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={running}
                    title="Fetch one fresh Soundcharts observation"
                    onClick={() =>
                      send(
                        `Check live Spotify monthly listeners for ${active.artist.name}.`,
                        {
                          kind: "check-live",
                          runKey: selection.runKey,
                          artistId: active.artist.id,
                        },
                      )
                    }
                  >
                    <Radio aria-hidden="true" /> Check live
                  </Button>
                )}
              </>
            )}
            {active.artist.sourceUrl && (
              <a
                href={active.artist.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className={textLinkClass}
              >
                Artist source{" "}
                <ExternalLink aria-hidden="true" className="size-3" />
              </a>
            )}
            {snapshot.source === "soundcharts" && (
              <a
                href="https://developers.soundcharts.com/mcp/artist/get_artist_platform_streaming_audience"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-muted-foreground underline underline-offset-3"
              >
                Metric source
              </a>
            )}
          </div>
          <ScoutListening
            key={`listening-${active.artist.id}`}
            row={active}
            artwork={artwork}
            referenceName={
              active.artist.id === referenceLead?.artistId
                ? referenceLead.name
                : undefined
            }
          />
          {previousDecisions !== undefined && (
            <DecisionForm
              key={`decision-${active.artist.id}`}
              sessionId={sessionId}
              runKey={selection.runKey}
              artistId={active.artist.id}
              preset={selection.preset}
              previous={previous}
              readOnly={readOnly}
            />
          )}
        </CardContent>
      </Card>
      {!focused && early.length > 0 && (
        <section aria-label="Early leads" className="space-y-2">
          <h3 className="text-sm font-semibold">Early leads</h3>
          {early.map((row) => (
            <p key={row.artist.id} className="text-xs">
              <button
                className="font-medium underline underline-offset-3"
                onClick={() => choose(row.artist.id)}
              >
                {row.artist.name}
              </button>{" "}
              <span className="text-muted-foreground">
                · {artistStatus(row)}
              </span>
            </p>
          ))}
        </section>
      )}
      {!focused && heldOut.length > 0 && (
        <Disclosure summary="Outside the ranking">
          <ul className="space-y-2 text-xs">
            {heldOut.map((row) => (
              <li key={row.artist.id}>
                <button
                  type="button"
                  className="font-medium underline underline-offset-3"
                  onClick={() => choose(row.artist.id)}
                >
                  {row.artist.name}
                </button>{" "}
                · {artistStatus(row)}
                {row.artist.discoveryCount !== undefined && row.latest && (
                  <p className="text-muted-foreground">
                    Discovery {number.format(row.artist.discoveryCount)} · Dated
                    history {number.format(row.latest.value)} on{" "}
                    {row.latest.date}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
      {previousDecisions && previousDecisions.length > 0 && (
        <section aria-label="Shortlist" className="space-y-2">
          <h3 className="text-sm font-semibold">Shortlist</h3>
          <ul className="space-y-2">
            {previousDecisions.map((entry) => (
              <li
                key={entry._id}
                className="rounded-md border border-border p-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() => choose(entry.artistId)}
                  className="font-medium underline underline-offset-3"
                >
                  {
                    measured.find((row) => row.artist.id === entry.artistId)
                      ?.artist.name
                  }
                </button>{" "}
                <Badge
                  variant={entry.decision === "listen" ? "info" : "warning"}
                  className="ml-1"
                >
                  {entry.decision === "listen" ? "Listen" : "Watch"}
                </Badge>
                <p className="mt-1 break-words text-muted-foreground">
                  {entry.example ? "Example · " : ""}
                  {entry.note}
                </p>
                <p className="break-words text-muted-foreground">
                  Revisit when {entry.revisit}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function ResultsPanel({ selection }: { selection?: ScoutContext }) {
  const { sessionId, openResults } = useResultsContext();
  const { snapshot, loading } = useSnapshot(sessionId, selection?.runKey);
  const decisions = useQuery(
    api.research.shortlistForRun,
    selection ? { sessionId, runKey: selection.runKey } : "skip",
  );
  return (
    <section
      aria-labelledby="results-title"
      className="flex min-h-0 w-full flex-col overflow-y-auto bg-card/50 px-4 pb-7 lg:border-l lg:border-border xl:px-5"
    >
      <div className="flex items-center gap-2.5 border-b border-border py-4">
        <ChartNoAxesColumnIncreasing
          aria-hidden="true"
          className="size-4 text-muted-foreground"
        />
        <h2 id="results-title" tabIndex={-1} className="text-sm font-semibold">
          Research results
        </h2>
      </div>
      {snapshot && selection ? (
        <RunResults
          key={selection.runKey}
          snapshot={snapshot}
          selection={selection}
          select={openResults}
          previousDecisions={decisions}
        />
      ) : loading ? (
        <p className="mt-5 text-sm text-muted-foreground" role="status">
          Loading saved results…
        </p>
      ) : (
        <div className="mt-5 space-y-3 rounded-xl border border-dashed border-border p-4">
          <p className="text-sm text-muted-foreground">
            {selection
              ? "This saved run is unavailable."
              : "Run the demo to compare artist momentum and save a listening decision."}
          </p>
          {!selection && <DemoButton />}
        </div>
      )}
    </section>
  );
}
