"use client";

import { makeAssistantDataUI, useAui, useAuiState } from "@assistant-ui/react";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  Clock,
  Compass,
  Disc3,
  ExternalLink,
  FileText,
  Headphones,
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
import {
  ListeningNoteChatCard,
  ReferenceLeadChatCard,
  ReleaseReviewChatCard,
} from "@/components/scout-demo-views";
import {
  AudienceChart,
  RankingChart,
  ReleaseAudienceChart,
} from "@/components/scout-charts";
import {
  ScoutCover,
  ScoutListening,
  ScoutTrackList,
} from "@/components/scout-listening";
import {
  changeClass,
  Disclosure,
  textLinkClass,
  tileClass,
} from "@/components/scout-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { candidateImageUrl, spotifyLink, type Artwork } from "@/lib/scout-media";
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
  type DemoViewKind,
  type MeasuredArtist,
  type Preset,
  type ScoutAction,
  type ScoutContext,
  type Snapshot,
} from "@/lib/scouting";
import { cn } from "@/lib/utils";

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
        src={
          (profile?.kind === "artist" ? artwork[profile.url] : undefined) ??
          candidateImageUrl(artist.imageUrl)
        }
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
  const { sessionId, openResults, artwork, readOnly } = useResultsContext();
  const { send, running } = useScoutMessage();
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

  if (view.kind === "reference-lead") {
    return (
      <ReferenceLeadChatCard
        snapshot={snapshot}
        runKey={view.runKey}
        preset={view.preset}
        artistId={view.artistId}
        artwork={artwork}
        readOnly={readOnly}
        running={running}
        onOpenResults={(next) => openResults(next, true)}
        onSendPrompt={(text) => send(text)}
      />
    );
  }

  if (view.kind === "release-review") {
    return (
      <ReleaseReviewChatCard
        snapshot={snapshot}
        runKey={view.runKey}
        preset={view.preset}
        artistId={view.artistId}
        artwork={artwork}
        onOpenResults={(next) => openResults(next, true)}
      />
    );
  }

  if (view.kind === "listening-note") {
    return (
      <ListeningNoteChatCard
        sessionId={sessionId}
        snapshot={snapshot}
        runKey={view.runKey}
        preset={view.preset}
        artistId={view.artistId}
        artwork={artwork}
        readOnly={readOnly}
        onOpenResults={(next) => openResults(next, true)}
      />
    );
  }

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
const selectClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function NoteHistoryList({ entries }: { entries: ShortlistEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <section aria-label="Listening note history" className="space-y-2">
      <h4 className="text-xs font-semibold text-muted-foreground">
        Note history
      </h4>
      <ItemGroup className="gap-2">
        {entries.map((entry) => (
          <Item
            key={entry._id}
            variant={entry.example ? "muted" : "outline"}
            size="xs"
            className="flex-col items-stretch gap-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={entry.example ? "secondary" : "success"}>
                  {entry.example ? "Example" : "Your note"}
                </Badge>
                <Badge
                  variant={entry.decision === "listen" ? "info" : "warning"}
                >
                  {entry.decision === "listen" ? "Listen" : "Watch"}
                </Badge>
              </div>
              {entry.evidenceAsOf && (
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {entry.evidenceAsOf}
                </span>
              )}
            </div>
            {entry.recording && (
              <p className="text-xs font-medium text-foreground">
                {entry.recording}
              </p>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              {entry.note}
            </p>
            <p className="text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">Revisit:</span>{" "}
              {entry.revisit}
            </p>
          </Item>
        ))}
      </ItemGroup>
    </section>
  );
}

function DecisionForm({
  sessionId,
  runKey,
  artistId,
  preset,
  previous: stored,
  readOnly,
  showHistory = false,
}: {
  sessionId: Id<"researchSessions">;
  runKey: string;
  artistId: string;
  preset: Preset;
  previous?: ShortlistEntry;
  readOnly: boolean;
  showHistory?: boolean;
}) {
  const formId = useId();
  const saveDecision = useMutation(api.research.saveDecision);
  const memory = useQuery(api.research.listeningMemory, {
    sessionId,
    artistId,
  });
  const previous = memory?.[0] ?? stored;
  const [decision, setDecision] = useState<"listen" | "watch">(
    previous?.decision ?? "listen",
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const currentDecision = previous?.decision ?? decision;

  if (readOnly) {
    if (!previous) return null;
    return (
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={previous.example ? "secondary" : "success"}>
              {previous.example
                ? "Example listening note"
                : "Saved listening decision"}
            </Badge>
            <Badge
              variant={previous.decision === "listen" ? "info" : "warning"}
            >
              {previous.decision === "listen" ? "Listen" : "Watch"}
            </Badge>
          </div>
          {previous.evidenceAsOf && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {previous.evidenceAsOf}
            </span>
          )}
        </div>
        {previous.recording && (
          <p className="text-xs font-medium text-muted-foreground">
            {previous.recording}
          </p>
        )}
        <blockquote className="rounded-lg border border-border border-l-2 border-l-chart-3 bg-muted/40 px-3 py-2 text-sm leading-relaxed">
          “{previous.note}”
        </blockquote>
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Clock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <span className="font-medium text-foreground">Revisit when: </span>
            {previous.revisit}
          </span>
        </p>
        <p className="text-xs text-muted-foreground">
          Choose <span className="font-medium text-foreground">Use this demo</span>{" "}
          above to record your own listening note.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <form
        key={`${previous?._id}-${previous?.updatedAt}`}
        className="space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const chosen =
            data.get("decision") === "watch" ? "watch" : "listen";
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
              decision: chosen,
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
          <p className="rounded-md border border-border bg-muted/50 px-2.5 py-2 text-xs text-muted-foreground">
            Pre-filled from the labeled example note. Save your own impression
            below to supersede it.
          </p>
        )}
        <FieldGroup className="gap-3.5">
          <Field>
            <FieldLabel htmlFor={`${formId}-recording`} className="text-xs">
              Recording or version
            </FieldLabel>
            <Input
              id={`${formId}-recording`}
              name="recording"
              maxLength={240}
              defaultValue={previous?.recording}
              placeholder="e.g. Hound · live performance"
            />
          </Field>

          <FieldSet className="gap-2">
            <FieldLegend variant="label" className="mb-0 text-xs">
              Shortlist decision
            </FieldLegend>
            <RadioGroup
              name="decision"
              defaultValue={currentDecision}
              onValueChange={(value) => {
                if (value === "listen" || value === "watch") setDecision(value);
              }}
              className="grid-cols-2"
            >
              {(["listen", "watch"] as const).map((option) => (
                <FieldLabel
                  key={option}
                  htmlFor={`${formId}-${option}`}
                  className="cursor-pointer"
                >
                  <Field orientation="horizontal" className="gap-2">
                    <RadioGroupItem
                      id={`${formId}-${option}`}
                      value={option}
                    />
                    <FieldContent>
                      <FieldTitle className="text-xs">
                        {option === "listen" ? "Listen" : "Watch"}
                      </FieldTitle>
                      <FieldDescription className="text-[11px]">
                        {option === "listen"
                          ? "Review the music"
                          : "Monitor momentum"}
                      </FieldDescription>
                    </FieldContent>
                  </Field>
                </FieldLabel>
              ))}
            </RadioGroup>
          </FieldSet>

          <Field>
            <FieldLabel htmlFor={`${formId}-note`} className="text-xs">
              Listening note
            </FieldLabel>
            <Textarea
              id={`${formId}-note`}
              name="note"
              rows={2}
              placeholder="What stood out while listening?"
              maxLength={1000}
              required
              defaultValue={previous?.note}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={`${formId}-revisit`} className="text-xs">
              Revisit when
            </FieldLabel>
            <Input
              id={`${formId}-revisit`}
              name="revisit"
              placeholder="e.g. When their next single drops"
              maxLength={300}
              required
              defaultValue={previous?.revisit}
            />
          </Field>
        </FieldGroup>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving…" : "Save decision"}
          </Button>
          <span className="text-xs text-muted-foreground" role="status">
            {status ||
              (previous && !previous.example
                ? `Saved under ${presetLabel[previous.preset]}`
                : "")}
          </span>
        </div>
      </form>
      {showHistory && memory && memory.length > 0 && (
        <>
          <Separator />
          <NoteHistoryList entries={memory} />
        </>
      )}
    </div>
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

function ArtistActionRow({
  snapshot,
  selection,
  active,
  readOnly,
  running,
  send,
  select,
}: {
  snapshot: Snapshot;
  selection: ScoutContext;
  active: MeasuredArtist;
  readOnly: boolean;
  running: boolean;
  send: (text: string, action?: ScoutAction) => void;
  select: (selection: ScoutContext) => void;
}) {
  return (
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
          Artist source <ExternalLink aria-hidden="true" className="size-3" />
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
  );
}

function AudienceContextCollapsible({
  title,
  subtitle,
  active,
  comparison,
  asOf,
}: {
  title: string;
  subtitle?: string;
  active: MeasuredArtist;
  comparison?: MeasuredArtist;
  asOf: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-xl border border-border bg-background"
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left text-sm hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
        >
          <span className="min-w-0">
            <span className="block font-medium">{title}</span>
            {subtitle && (
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {subtitle}
              </span>
            )}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 border-t border-border px-3.5 py-3.5">
        <AudienceChart
          primary={active.artist}
          comparison={comparison?.artist}
          asOf={asOf}
        />
        <Metrics row={active} />
        {comparison && (
          <div className="border-t border-border pt-2">
            <p className="mb-1 text-xs font-medium">{comparison.artist.name}</p>
            <Metrics row={comparison} />
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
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
  const defaultComparison =
    ranked.find((row) => row.artist.id !== active.artist.id) ??
    eligibleComparisons[0];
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

  // 1. Listening-first Discovery Workbench (Wisp -> Glare or multi-lead live discovery)
  if (selection.viewKind === "reference-lead") {
    const seedArtist = measured.find((row) =>
      referenceLead?.name
        ? row.artist.name.toLowerCase() === referenceLead.name.toLowerCase()
        : row.artist.routes.includes("lookup") &&
          !row.artist.routes.includes("reference"),
    );
    const primaryLead =
      measured.find((row) => row.artist.id === referenceLead?.artistId) ??
      measured.find((row) => row.artist.id !== seedArtist?.artist.id);
    const isSeedActive = Boolean(
      seedArtist && active.artist.id === seedArtist.artist.id,
    );
    const otherArtist = isSeedActive
      ? primaryLead
      : seedArtist ??
        measured.find((row) => row.artist.id !== active.artist.id);
    const activeChanges = audienceChanges(active.artist, snapshot.asOf);
    const hasAudienceHistory =
      active.artist.listeners.length > 0 ||
      Boolean(otherArtist?.artist.listeners.length);
    return (
      <div className="space-y-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="info">
            <Compass aria-hidden="true" /> Discovery workbench
          </Badge>
          <SnapshotBadge snapshot={snapshot} />
        </div>

        {measured.length > 1 && (
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={measured.length > 2 ? 1 : 0}
            value={active.artist.id}
            onValueChange={(value) => {
              if (value) choose(value);
            }}
            aria-label="Switch between seed and lead artists"
            className="w-full flex-wrap"
          >
            {measured.map((row) => {
              const isSeed = row.artist.id === seedArtist?.artist.id;
              return (
                <ToggleGroupItem
                  key={row.artist.id}
                  value={row.artist.id}
                  className="min-w-[8rem] flex-1 gap-1.5"
                >
                  <span className="text-[11px] text-muted-foreground">
                    {isSeed ? "Seed" : "Lead"}
                  </span>
                  <span className="truncate font-medium">
                    {row.artist.name}
                  </span>
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        )}

        <Card size="sm" className="bg-background ring-border">
          <CardContent className="space-y-4">
            <ScoutListening
              key={`listening-${active.artist.id}`}
              row={active}
              artwork={artwork}
              referenceName={
                !isSeedActive ? referenceLead?.name : undefined
              }
              className="border-t-0 pt-0"
            />
            {otherArtist && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  {!isSeedActive && otherArtist.artist.id === seedArtist?.artist.id
                    ? `Compare back against seed ${otherArtist.artist.name}`
                    : `Switch to related lead ${otherArtist.artist.name}`}
                  {otherArtist.artist.tracks[0]
                    ? ` · ${otherArtist.artist.tracks[0].title}`
                    : ""}
                </span>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => choose(otherArtist.artist.id)}
                >
                  Switch to {otherArtist.artist.name}
                </Button>
              </div>
            )}
            <Separator />
            <ArtistActionRow
              snapshot={snapshot}
              selection={selection}
              active={active}
              readOnly={readOnly}
              running={running}
              send={send}
              select={select}
            />
            {previousDecisions !== undefined && (!readOnly || previous) && (
              <>
                <Separator />
                <DecisionForm
                  key={`decision-${active.artist.id}`}
                  sessionId={sessionId}
                  runKey={selection.runKey}
                  artistId={active.artist.id}
                  preset={selection.preset}
                  previous={previous}
                  readOnly={readOnly}
                />
              </>
            )}
          </CardContent>
        </Card>

        {hasAudienceHistory ? (
          <AudienceContextCollapsible
            title={
              otherArtist && otherArtist.artist.listeners.length > 0
                ? `Audience context · ${active.artist.name} vs. ${otherArtist.artist.name}`
                : `Audience context · ${active.artist.name}`
            }
            subtitle={
              active.latest
                ? `${number.format(active.latest.value)} monthly listeners${activeChanges.week?.percent != null ? ` · ${signed.format(activeChanges.week.percent)}% 7d` : ""}`
                : undefined
            }
            active={active}
            comparison={
              otherArtist && otherArtist.artist.listeners.length > 0
                ? otherArtist
                : undefined
            }
            asOf={snapshot.asOf}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-background/60 px-3.5 py-3 text-xs text-muted-foreground">
            No dated listener history was fetched in this discovery pass yet.
            Use <span className="font-medium text-foreground">Check live</span>{" "}
            above or ask Scout for {active.artist.name}&apos;s listener trend.
          </div>
        )}
      </div>
    );
  }

  // 2. Analytics-first Release Review (Waylon Wyatt)
  if (selection.viewKind === "release-review") {
    const changes = audienceChanges(active.artist, snapshot.asOf);
    const release = changes.releases[0];
    return (
      <div className="space-y-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="warning">
            <Calendar aria-hidden="true" /> Release review
          </Badge>
          <SnapshotBadge snapshot={snapshot} />
        </div>

        <Card size="sm" className="bg-background ring-border">
          <CardHeader className="gap-1">
            <CardTitle ref={evidenceTitle} tabIndex={-1}>
              {release ? release.event.title : `${active.artist.name} · Release impact`}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {active.artist.name}
              {release ? ` · Released ${release.event.date} UTC` : ""}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Metrics row={active} />
            <Separator />
            <ReleaseAudienceChart
              primary={active.artist}
              asOf={snapshot.asOf}
            />
            <Separator />
            <ArtistActionRow
              snapshot={snapshot}
              selection={selection}
              active={active}
              readOnly={readOnly}
              running={running}
              send={send}
              select={select}
            />
          </CardContent>
        </Card>

        <Card size="sm" className="bg-background ring-border">
          <CardHeader>
            <CardTitle>Compare recordings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ScoutTrackList
              tracks={active.artist.tracks}
              artwork={artwork}
              heading={null}
            />
            {release?.event.url && (
              <ItemGroup>
                <Item variant="outline" size="sm" className="flex-nowrap bg-card/60">
                  <ItemMedia>
                    <div
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-sm bg-warning-subtle text-warning"
                    >
                      <Disc3 className="size-4" />
                    </div>
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="truncate">{release.event.title}</ItemTitle>
                    <ItemDescription className="line-clamp-1 text-xs">
                      Release · {release.event.date}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button asChild variant="outline" size="xs">
                      <a
                        href={release.event.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open <ExternalLink aria-hidden="true" />
                      </a>
                    </Button>
                  </ItemActions>
                </Item>
              </ItemGroup>
            )}
            {previousDecisions !== undefined && (!readOnly || previous) && (
              <>
                <Separator />
                <DecisionForm
                  key={`decision-${active.artist.id}`}
                  sessionId={sessionId}
                  runKey={selection.runKey}
                  artistId={active.artist.id}
                  preset={selection.preset}
                  previous={previous}
                  readOnly={readOnly}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // 3. Memory-first Listening Workspace (hey, nothing)
  if (selection.viewKind === "listening-note") {
    const profile = spotifyLink(active.artist.sourceUrl);
    const portrait =
      (profile?.kind === "artist" ? artwork[profile.url] : undefined) ??
      candidateImageUrl(active.artist.imageUrl);
    return (
      <div className="space-y-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="secondary">
            <Headphones aria-hidden="true" /> Listening memory
          </Badge>
          <SnapshotBadge snapshot={snapshot} />
        </div>

        <Card size="sm" className="bg-background ring-border">
          <CardHeader>
            <div className="flex min-w-0 items-center gap-3">
              <ScoutCover
                src={portrait}
                initials={active.artist.name.slice(0, 2).toUpperCase()}
                size={46}
              />
              <div className="min-w-0 flex-1">
                <CardTitle ref={evidenceTitle} tabIndex={-1} className="truncate">
                  {active.artist.name}
                </CardTitle>
                {active.latest && (
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {number.format(active.latest.value)} Spotify monthly
                    listeners · {active.latest.date}
                  </p>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ScoutTrackList
              tracks={active.artist.tracks}
              artwork={artwork}
              heading="Performances to compare"
            />
            <Separator />
            {previousDecisions !== undefined && (
              <DecisionForm
                key={`decision-${active.artist.id}`}
                sessionId={sessionId}
                runKey={selection.runKey}
                artistId={active.artist.id}
                preset={selection.preset}
                previous={previous}
                readOnly={readOnly}
                showHistory
              />
            )}
            <Separator />
            <ArtistActionRow
              snapshot={snapshot}
              selection={selection}
              active={active}
              readOnly={readOnly}
              running={running}
              send={send}
              select={select}
            />
          </CardContent>
        </Card>

        {active.artist.listeners.length > 0 && (
          <AudienceContextCollapsible
            title={`Audience context · ${active.artist.name}`}
            subtitle={
              active.latest
                ? `${number.format(active.latest.value)} monthly listeners · ${snapshot.asOf} UTC`
                : undefined
            }
            active={active}
            asOf={snapshot.asOf}
          />
        )}
      </div>
    );
  }

  // Default general scouting / ranking / roster review layout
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
                className={selectClass}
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
          <ArtistActionRow
            snapshot={snapshot}
            selection={selection}
            active={active}
            readOnly={readOnly}
            running={running}
            send={send}
            select={select}
          />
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

const resultsHeaderMeta: Record<
  DemoViewKind | "default",
  { title: string; icon: typeof ChartNoAxesColumnIncreasing }
> = {
  "reference-lead": { title: "Listening workbench", icon: Compass },
  "release-review": { title: "Release analytics", icon: Calendar },
  "listening-note": { title: "Listening memory", icon: Headphones },
  default: { title: "Research results", icon: ChartNoAxesColumnIncreasing },
};

export function ResultsPanel({ selection }: { selection?: ScoutContext }) {
  const { sessionId, openResults } = useResultsContext();
  const { snapshot, loading } = useSnapshot(sessionId, selection?.runKey);
  const decisions = useQuery(
    api.research.shortlistForRun,
    selection ? { sessionId, runKey: selection.runKey } : "skip",
  );
  const header = resultsHeaderMeta[selection?.viewKind ?? "default"];
  const HeaderIcon = header.icon;

  return (
    <section
      aria-labelledby="results-title"
      className="flex min-h-0 w-full flex-col overflow-y-auto bg-card/50 px-4 pb-7 lg:border-l lg:border-border xl:px-5"
    >
      <div className="flex items-center gap-2.5 border-b border-border py-4">
        <HeaderIcon
          aria-hidden="true"
          className="size-4 text-muted-foreground"
        />
        <h2 id="results-title" tabIndex={-1} className="text-sm font-semibold">
          {header.title}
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
