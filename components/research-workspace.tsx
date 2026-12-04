"use client";

import {
  AISDKChat,
  AssistantChatTransport,
  useAISDKError,
} from "@assistant-ui/ai-sdk";
import {
  ActionBarPrimitive,
  AuiConfig,
  AuiIf,
  AuiProvider,
  ComposerPrimitive,
  ErrorPrimitive,
  MessagePrimitive,
  type ThreadMessage,
  ThreadPrimitive,
  type ToolCallMessagePartProps,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import type { UIMessage } from "ai";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowDown,
  ArrowUp,
  AudioLines,
  Calendar,
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronDown,
  CircleAlert,
  Compass,
  Copy,
  FileText,
  LoaderCircle,
  MessageSquare,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "radix-ui";
import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import NotFound from "@/app/not-found";
import { ScoutArtistReport } from "@/components/scout-artist-report";
import {
  DemoButton,
  ResultsPanel,
  ScoutResultsContext,
  ScoutVisuals,
} from "@/components/scout-results";
import { MarkdownText, StatusDot, StatusLine } from "@/components/scout-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { MAX_BRIEF_LENGTH, MODEL_NAME } from "@/lib/chat";
import type { Artwork } from "@/lib/scout-media";
import {
  parseSnapshot,
  scoutActionSchema,
  scoutViewContext,
  type DemoViewKind,
  type ScoutContext,
} from "@/lib/scouting";
import { cn } from "@/lib/utils";

const viewKindLabel: Record<DemoViewKind | "default", string> = {
  "reference-lead": "Listening workbench",
  "release-review": "Release analytics",
  "listening-note": "Listening memory",
  default: "Research results",
};

function formatThreadMarkdown(
  title: string,
  messages: readonly ThreadMessage[],
) {
  const lines = [`# ${title}`, ""];
  for (const message of messages) {
    const role = message.role === "user" ? "You" : "Scout";
    const text = message.content
      .filter((part) => part.type === "text")
      .map((part) => part.text.trim())
      .filter(Boolean)
      .join("\n\n");
    if (!text) continue;
    lines.push(`## ${role}`, "", text, "");
  }
  return lines.join("\n").trim() + "\n";
}

export function ResearchWorkspace({
  session,
  messages,
  artwork,
  modelConnected,
  readOnly,
}: {
  session: Doc<"researchSessions">;
  messages: UIMessage[];
  artwork: Artwork;
  modelConnected: boolean;
  readOnly: boolean;
}) {
  const threadId = session._id;
  const [{ transport, setScope, setLatestAssistantId }] = useState(() => {
    let selection: ScoutContext | undefined;
    let latestAssistantId: string | null =
      messages.findLast((item) => item.role === "assistant")?.id ??
      session.lastAssistantId ??
      null;

    const transport = new AssistantChatTransport({
      api: "/api/chat",
      prepareSendMessagesRequest({ id, messages, trigger }) {
        const message = messages.at(-1);
        const action = scoutActionSchema.safeParse(
          (
            message?.metadata as
              | { custom?: { scoutAction?: unknown } }
              | undefined
          )?.custom?.scoutAction,
        );
        const latest = [...messages]
          .reverse()
          .flatMap((item) => item.parts)
          .map((part) =>
            part.type === "data-scout-view" && "data" in part
              ? scoutViewContext(part.data)
              : undefined,
          )
          .find(Boolean);
        const scope = selection ?? latest;
        const seenAssistantIds = messages
          .filter((item) => item.role === "assistant")
          .slice(-32)
          .map((item) => item.id);
        const lastClientAssistantId = seenAssistantIds.at(-1) ?? null;
        const isRegenerate = trigger === "regenerate-message";
        const isEditOfPriorTurn =
          !isRegenerate &&
          latestAssistantId !== null &&
          lastClientAssistantId !== latestAssistantId;

        return {
          body: {
            id,
            message,
            ...(action.success && { action: action.data }),
            ...(scope && { scope }),
            seenAssistantIds,
            ...((isRegenerate || isEditOfPriorTurn) && {
              replaceAfterAssistantId: lastClientAssistantId,
            }),
            ...(isRegenerate && { regenerate: true }),
          },
        };
      },
    });
    return {
      transport,
      setScope(scope: ScoutContext) {
        selection = scope;
      },
      setLatestAssistantId(next: string | null) {
        latestAssistantId = next;
      },
    };
  });
  const configuration = AuiConfig({
    threads: AISDKChat({ id: threadId, transport, messages }),
  });

  return (
    <AuiProvider config={configuration}>
      <ResearchPanels
        session={session}
        setScope={setScope}
        setLatestAssistantId={setLatestAssistantId}
        artwork={artwork}
        modelConnected={modelConnected}
        readOnly={readOnly}
      />
    </AuiProvider>
  );
}

function ResearchPanels({
  session,
  setScope,
  setLatestAssistantId,
  artwork,
  modelConnected,
  readOnly,
}: {
  session: Doc<"researchSessions">;
  setScope: (scope: ScoutContext) => void;
  setLatestAssistantId: (id: string | null) => void;
  artwork: Artwork;
  modelConnected: boolean;
  readOnly: boolean;
}) {
  const threadId = session._id;
  const router = useRouter();
  const currentSession = useQuery(api.research.byRoute, { threadId });
  const renameThread = useMutation(api.research.renameThread);
  const togglePin = useMutation(api.research.togglePin);
  const deleteThread = useMutation(api.research.deleteThread);
  const messages = useAuiState((state) => state.thread.messages);
  const isRunning = useAuiState((state) => state.thread.isRunning);

  const activeTitle = currentSession?.title ?? session.title;
  const isPinned = Boolean(currentSession?.pinned ?? session.pinned);
  const isDemo = Boolean(currentSession?.demoKey ?? session.demoKey);
  const canManageThread = !readOnly && !isDemo;

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [copiedThread, setCopiedThread] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  // Keep transport aware of the latest persisted assistant message for edit/regenerate detection.
  useEffect(() => {
    if (isRunning) return;
    const latestFromMessages =
      messages.findLast((item) => item.role === "assistant")?.id ?? null;
    const synced =
      latestFromMessages ?? currentSession?.lastAssistantId ?? null;
    setLatestAssistantId(synced);
  }, [
    messages,
    isRunning,
    currentSession?.lastAssistantId,
    setLatestAssistantId,
  ]);

  const latestSelection = useMemo(() => {
    for (const message of [...messages].reverse()) {
      if (message.role !== "assistant") continue;
      for (const part of message.content) {
        if (part.type === "data" && part.name === "scout-view") {
          const scope = scoutViewContext(part.data);
          if (scope) return scope;
        }
      }
    }
    return undefined;
  }, [messages]);

  const [selected, setSelected] = useState<{
    latestRunKey?: string;
    value: ScoutContext;
  }>();
  const [tab, setTab] = useState("chat");
  const selection =
    selected && selected.latestRunKey === latestSelection?.runKey
      ? selected.value
      : latestSelection;

  // Smart collapsible desktop Results pane: collapsed on empty/chat-only threads, auto-opens when evidence arrives.
  const hasEvidence = Boolean(selection);
  const [resultsManual, setResultsManual] = useState<{
    forRunKey?: string;
    open: boolean;
  }>();
  const resultsOpen =
    resultsManual && resultsManual.forRunKey === latestSelection?.runKey
      ? resultsManual.open
      : hasEvidence;

  const toggleResultsPane = () => {
    setResultsManual({
      forRunKey: latestSelection?.runKey,
      open: !resultsOpen,
    });
  };

  const openResults = (next: ScoutContext, focus = false) => {
    const trigger = document.activeElement;
    setScope(next);
    setSelected({ latestRunKey: latestSelection?.runKey, value: next });
    setResultsManual({ forRunKey: latestSelection?.runKey, open: true });
    setTab("results");
    if (focus)
      requestAnimationFrame(() => {
        if (
          next.artistId &&
          trigger?.matches("button") &&
          trigger.getClientRects().length
        )
          return;
        document
          .getElementById("results-title")
          ?.focus({ preventScroll: true });
      });
  };

  async function commitTitle() {
    const cleaned = titleDraft.trim().replace(/\s+/gu, " ");
    setEditingTitle(false);
    if (!cleaned || cleaned === activeTitle) return;
    try {
      await renameThread({ sessionId: threadId, title: cleaned.slice(0, 80) });
    } catch {
      // Reactive server state restores the previous title.
    }
  }

  async function copyThreadMarkdown() {
    if (messages.length === 0) return;
    try {
      await navigator.clipboard.writeText(
        formatThreadMarkdown(activeTitle, messages),
      );
      setCopiedThread(true);
      window.setTimeout(() => setCopiedThread(false), 1800);
    } catch {
      // Clipboard unavailable.
    }
  }

  async function confirmDeleteThread() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await deleteThread({ sessionId: threadId });
      setDeleteOpen(false);
      router.replace("/");
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  if (currentSession === null) return <NotFound />;

  return (
    <ScoutResultsContext.Provider
      value={{
        sessionId: threadId,
        artwork,
        openResults,
        readOnly,
        showChat: () => setTab("chat"),
      }}
    >
      <ScoutVisuals />
      <ScoutArtistReport />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex min-h-[3.75rem] shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {editingTitle && canManageThread ? (
              <form
                className="min-w-0 flex-1 max-w-md"
                onSubmit={(event) => {
                  event.preventDefault();
                  void commitTitle();
                }}
              >
                <Input
                  autoFocus
                  value={titleDraft}
                  maxLength={80}
                  aria-label="Edit thread title"
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onBlur={() => void commitTitle()}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setEditingTitle(false);
                    }
                  }}
                  className="h-8 text-sm font-semibold"
                />
              </form>
            ) : canManageThread ? (
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(activeTitle);
                  setEditingTitle(true);
                }}
                title="Click to rename thread"
                className="group flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 -ml-1.5 text-left transition-colors hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <h1 className="min-w-0 truncate text-base font-semibold tracking-tight sm:text-lg">
                  {activeTitle}
                </h1>
                <Pencil
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                />
              </button>
            ) : (
              <h1 className="min-w-0 truncate text-base font-semibold tracking-tight sm:text-lg">
                {activeTitle}
              </h1>
            )}
            {isPinned && (
              <Badge
                variant="secondary"
                className="hidden shrink-0 gap-1 sm:inline-flex"
              >
                <Pin aria-hidden="true" className="size-3" /> Pinned
              </Badge>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {readOnly ? (
              <CopyExample sessionId={threadId} />
            ) : (
              <Badge
                variant="outline"
                className={cn(
                  "hidden shrink-0 gap-1.5 sm:inline-flex",
                  !modelConnected && "text-muted-foreground",
                )}
              >
                <StatusDot
                  state={
                    !modelConnected
                      ? "queued"
                      : isRunning
                        ? "building"
                        : "ready"
                  }
                />
                {modelConnected ? MODEL_NAME : `${MODEL_NAME} · Offline`}
              </Badge>
            )}

            {canManageThread && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={isPinned ? "Unpin thread" : "Pin thread"}
                    aria-pressed={isPinned}
                    className={cn(
                      "text-muted-foreground hover:text-foreground",
                      isPinned && "text-primary",
                    )}
                    onClick={() => void togglePin({ sessionId: threadId })}
                  >
                    {isPinned ? (
                      <PinOff aria-hidden="true" className="size-4" />
                    ) : (
                      <Pin aria-hidden="true" className="size-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {isPinned ? "Unpin thread" : "Pin thread"}
                </TooltipContent>
              </Tooltip>
            )}

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={resultsOpen ? "secondary" : "ghost"}
                  size="icon-sm"
                  aria-label={
                    resultsOpen ? "Hide Results panel" : "Show Results panel"
                  }
                  aria-expanded={resultsOpen}
                  className="relative hidden text-muted-foreground hover:text-foreground lg:inline-flex"
                  onClick={toggleResultsPane}
                >
                  {resultsOpen ? (
                    <PanelRightClose aria-hidden="true" className="size-4" />
                  ) : (
                    <PanelRightOpen aria-hidden="true" className="size-4" />
                  )}
                  {hasEvidence && !resultsOpen && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
                    />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {resultsOpen ? "Hide Results panel" : "Show Results panel"}
              </TooltipContent>
            </Tooltip>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Thread options"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <MoreHorizontal aria-hidden="true" className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>Thread</DropdownMenuLabel>
                {canManageThread && (
                  <DropdownMenuItem
                    onSelect={() => {
                      setTitleDraft(activeTitle);
                      setEditingTitle(true);
                    }}
                  >
                    <Pencil aria-hidden="true" /> Rename thread
                  </DropdownMenuItem>
                )}
                {canManageThread && (
                  <DropdownMenuItem
                    onSelect={() => void togglePin({ sessionId: threadId })}
                  >
                    {isPinned ? (
                      <>
                        <PinOff aria-hidden="true" /> Unpin thread
                      </>
                    ) : (
                      <>
                        <Pin aria-hidden="true" /> Pin thread
                      </>
                    )}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  disabled={messages.length === 0}
                  onSelect={() => void copyThreadMarkdown()}
                >
                  {copiedThread ? (
                    <>
                      <Check aria-hidden="true" className="text-success" />{" "}
                      Copied Markdown
                    </>
                  ) : (
                    <>
                      <Copy aria-hidden="true" /> Copy thread as Markdown
                    </>
                  )}
                </DropdownMenuItem>
                {canManageThread && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => {
                        setDeleteError(false);
                        setDeleteOpen(true);
                      }}
                    >
                      <Trash2 aria-hidden="true" /> Delete thread
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <Tabs
          value={tab}
          onValueChange={setTab}
          className="min-h-0 flex-1 gap-0"
        >
          <div className="flex shrink-0 border-b border-border px-4 py-2 lg:hidden">
            <TabsList aria-label="Research panels">
              <TabsTrigger value="chat" className="px-3">
                <MessageSquare aria-hidden="true" /> Chat
              </TabsTrigger>
              <TabsTrigger value="results" className="px-3">
                <ChartNoAxesColumnIncreasing aria-hidden="true" /> Results
                {hasEvidence && (
                  <span
                    aria-hidden="true"
                    className="ml-1 size-1.5 rounded-full bg-primary"
                  />
                )}
              </TabsTrigger>
            </TabsList>
          </div>
          <div className="flex min-h-0 flex-1">
            <TabsContent
              forceMount
              value="chat"
              className="flex min-h-0 min-w-0 flex-1 data-[state=inactive]:hidden lg:data-[state=inactive]:flex"
            >
              <ResearchChat
                sessionId={threadId}
                selection={selection}
                resultsOpen={resultsOpen}
                onOpenResults={toggleResultsPane}
                modelConnected={modelConnected}
                readOnly={readOnly}
              />
            </TabsContent>
            <TabsContent
              forceMount
              value="results"
              className={cn(
                "flex min-h-0 min-w-0 data-[state=inactive]:hidden",
                resultsOpen
                  ? "lg:flex-none lg:basis-[39%] lg:data-[state=inactive]:flex xl:basis-[27rem]"
                  : "lg:hidden",
              )}
            >
              <ResultsPanel selection={selection} />
            </TabsContent>
          </div>
        </Tabs>

        <AlertDialog.Root
          open={deleteOpen}
          onOpenChange={(open) => {
            if (!open && !deleting) setDeleteOpen(false);
          }}
        >
          <AlertDialog.Portal>
            <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
            <AlertDialog.Content className="fixed top-1/2 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-xl">
              <AlertDialog.Title className="text-base font-semibold">
                Delete thread?
              </AlertDialog.Title>
              <AlertDialog.Description className="mt-2 text-sm break-words text-muted-foreground">
                Permanently delete “{activeTitle}” and its messages, saved
                results, and listening notes.
              </AlertDialog.Description>
              {deleteError && (
                <p role="alert" className="mt-3 text-sm text-destructive">
                  Could not delete this thread. Try again.
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <AlertDialog.Cancel asChild>
                  <Button type="button" variant="outline" disabled={deleting}>
                    Cancel
                  </Button>
                </AlertDialog.Cancel>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={deleting}
                  onClick={() => void confirmDeleteThread()}
                >
                  {deleting ? "Deleting…" : "Delete thread"}
                </Button>
              </div>
            </AlertDialog.Content>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      </main>
    </ScoutResultsContext.Provider>
  );
}

function CopyExample({
  sessionId,
}: {
  sessionId: Doc<"researchSessions">["_id"];
}) {
  const copy = useMutation(api.research.copyExample);
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div className="shrink-0 text-right">
      <Button
        size="sm"
        disabled={pending}
        onClick={async () => {
          setError(false);
          setPending(true);
          try {
            const threadId = await copy({ sessionId });
            router.push(`/research/${threadId}`);
          } catch {
            setError(true);
            setPending(false);
          }
        }}
      >
        <Copy aria-hidden="true" /> {pending ? "Opening…" : "Use this demo"}
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          Could not copy this demo.
        </p>
      )}
    </div>
  );
}

const starterCards = [
  {
    category: "Reference discovery",
    icon: Compass,
    prompt: "I like Wisp’s Your face. Who else should I hear?",
    description: "Find similar artists & playable tracks",
  },
  {
    category: "Release review",
    icon: Calendar,
    prompt:
      "Review Waylon Wyatt’s latest release and 30-day Spotify listener trend.",
    description: "Compare listeners since release",
  },
  {
    category: "Audience discovery",
    icon: TrendingUp,
    prompt:
      "Find growing alternative artists under 100,000 Spotify monthly listeners.",
    description: "Surface rising artists in Soundcharts",
  },
  {
    category: "Audience lookup",
    icon: FileText,
    prompt:
      "Look up Billie Eilish’s latest Spotify monthly listeners and give me the observation date.",
    description: "Check a dated Spotify reading",
  },
] as const;

const slashTemplates = [
  {
    command: "/similar",
    label: "Find similar artists",
    description: "Pair a seed track with Soundcharts leads",
    template: "I like [Artist]'s [Track]. Who else should I hear?",
  },
  {
    command: "/release",
    label: "Review a release",
    description: "Check 7d, 30d, and since-release listener changes",
    template:
      "Review [Artist]'s latest release and Spotify monthly listener trend.",
  },
  {
    command: "/listeners",
    label: "Check Spotify listeners",
    description: "Get latest dated Spotify monthly listeners",
    template:
      "Look up [Artist]'s latest Spotify monthly listeners and 30-day trend.",
  },
  {
    command: "/report",
    label: "Build an artist report",
    description: "Generate a full A&R brief with web and social sources",
    template: "Build an A&R artist report on [Artist], including social media.",
  },
] as const;

function SuggestedPrompts() {
  const aui = useAui();
  const running = useAuiState((state) => state.thread.isRunning);
  return (
    <div
      aria-label="Suggested prompts"
      className="mt-5 grid gap-2.5 sm:grid-cols-2"
    >
      {starterCards.map(({ category, icon: Icon, prompt, description }) => (
        <button
          key={category}
          type="button"
          disabled={running}
          onClick={() =>
            aui.thread().append({
              role: "user",
              content: [{ type: "text", text: prompt }],
            })
          }
          className="group flex flex-col items-start gap-1.5 rounded-xl border border-border bg-card/80 p-3.5 text-left transition-colors hover:border-muted-foreground/60 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Icon
              aria-hidden="true"
              className="size-3.5 text-primary/80 transition-colors group-hover:text-primary"
            />
            {category}
          </span>
          <span className="text-sm font-medium leading-snug text-foreground">
            {prompt}
          </span>
          <span className="text-xs text-muted-foreground">{description}</span>
        </button>
      ))}
    </div>
  );
}

const offlineNote =
  "Muse Wonder is offline. Add MODEL_API_KEY to .env.local and restart Scout to chat. The scouting demo still works.";

function ActiveContextPill({
  sessionId,
  selection,
  resultsOpen,
  onOpenResults,
}: {
  sessionId: Id<"researchSessions">;
  selection: ScoutContext;
  resultsOpen: boolean;
  onOpenResults: () => void;
}) {
  const run = useQuery(api.research.byRun, {
    sessionId,
    runKey: selection.runKey,
  });
  const artistName = useMemo(() => {
    if (!run || !selection.artistId) return undefined;
    const snap = parseSnapshot(run.payload);
    return snap?.candidates.find((c) => c.id === selection.artistId)?.name;
  }, [run, selection.artistId]);

  const label = viewKindLabel[selection.viewKind ?? "default"];
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <button
        type="button"
        onClick={() => {
          if (!resultsOpen) onOpenResults();
        }}
        className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-muted-foreground/50 hover:text-foreground"
      >
        <Sparkles aria-hidden="true" className="size-3 shrink-0 text-primary" />
        <span className="truncate">
          {artistName ? `Scoped to ${artistName} · ${label}` : label}
        </span>
        {!resultsOpen && (
          <span className="shrink-0 font-medium text-primary">Open</span>
        )}
      </button>
    </div>
  );
}

function ResearchComposer({
  sessionId,
  selection,
  resultsOpen,
  onOpenResults,
  modelConnected,
}: {
  sessionId: Id<"researchSessions">;
  selection?: ScoutContext;
  resultsOpen: boolean;
  onOpenResults: () => void;
  modelConnected: boolean;
}) {
  const aui = useAui();
  const isRunning = useAuiState((state) => state.thread.isRunning);
  const composerText = useAuiState((state) => state.composer.text);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [slashDismissed, setSlashDismissed] = useState(false);

  const slashQuery = composerText.startsWith("/")
    ? composerText.slice(1).split(/\s/)[0]?.toLowerCase() ?? ""
    : null;
  const matchingTemplates = useMemo(() => {
    if (slashQuery === null || composerText.includes(" ")) return [];
    return slashTemplates.filter(
      (item) =>
        item.command.slice(1).includes(slashQuery) ||
        item.label.toLowerCase().includes(slashQuery),
    );
  }, [slashQuery, composerText]);
  const showSlashMenu =
    slashQuery !== null &&
    !slashDismissed &&
    matchingTemplates.length > 0 &&
    !isRunning;

  useEffect(() => {
    if (!isRunning) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        aui.thread().cancelRun();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isRunning, aui]);

  function applyTemplate(template: string) {
    aui.composer().setText(template);
    setSlashDismissed(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  const nearLimit = composerText.length >= Math.floor(MAX_BRIEF_LENGTH * 0.8);
  const atLimit = composerText.length >= MAX_BRIEF_LENGTH;

  return (
    <div className="relative mx-auto w-full max-w-3xl shrink-0 bg-background px-4 pt-2 pb-4 sm:px-7 sm:pb-5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-full h-8 bg-gradient-to-t from-background to-transparent"
      />
      <ThreadPrimitive.ScrollToBottom asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label="Scroll to latest message"
          className="absolute bottom-full left-1/2 mb-3 -translate-x-1/2 rounded-full bg-background/95 shadow-lg backdrop-blur disabled:hidden"
        >
          <ArrowDown aria-hidden="true" className="size-3.5" />
          Latest
        </Button>
      </ThreadPrimitive.ScrollToBottom>

      <ChatError />
      {!modelConnected && (
        <AuiIf condition={(state) => !state.thread.isEmpty}>
          <p className="mb-2 text-xs leading-5 text-muted-foreground">
            {offlineNote}
          </p>
        </AuiIf>
      )}

      {selection && (
        <ActiveContextPill
          sessionId={sessionId}
          selection={selection}
          resultsOpen={resultsOpen}
          onOpenResults={onOpenResults}
        />
      )}

      {showSlashMenu && (
        <div
          role="listbox"
          aria-label="Prompt templates"
          className="mb-2 overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-lg"
        >
          {matchingTemplates.map((item) => (
            <button
              key={item.command}
              type="button"
              onClick={() => applyTemplate(item.template)}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted"
            >
              <span className="min-w-0">
                <span className="font-mono font-medium text-primary">
                  {item.command}
                </span>
                <span className="ml-2 font-medium text-foreground">
                  {item.label}
                </span>
                <span className="mt-0.5 block truncate text-muted-foreground">
                  {item.description}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      <ComposerPrimitive.Root className="flex items-end gap-2 rounded-xl border border-input bg-card px-2.5 py-2 transition-shadow focus-within:border-muted-foreground focus-within:ring-4 focus-within:ring-foreground/10">
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={isRunning}
                  aria-label="Insert A&R prompt template"
                  className="mb-0.5 shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <Plus aria-hidden="true" className="size-4" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="top">Prompt templates (/)</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="start" side="top" className="w-64">
            <DropdownMenuLabel>A&R prompt templates</DropdownMenuLabel>
            {slashTemplates.map((item) => (
              <DropdownMenuItem
                key={item.command}
                onSelect={() => applyTemplate(item.template)}
                className="flex-col items-start gap-0.5 py-2"
              >
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  <span className="font-mono text-primary">{item.command}</span>
                  <span>{item.label}</span>
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {item.description}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <ComposerPrimitive.Input
          ref={inputRef}
          aria-label="Scouting brief or follow-up"
          placeholder="Ask Scout or type / for templates…"
          maxLength={MAX_BRIEF_LENGTH}
          maxRows={6}
          addAttachmentOnPaste={false}
          onChange={() => {
            if (slashDismissed) setSlashDismissed(false);
          }}
          onKeyDown={(event) => {
            if (showSlashMenu && event.key === "Escape") {
              event.preventDefault();
              setSlashDismissed(true);
            } else if (
              showSlashMenu &&
              (event.key === "Tab" || event.key === "Enter") &&
              matchingTemplates[0]
            ) {
              event.preventDefault();
              applyTemplate(matchingTemplates[0].template);
            }
          }}
          className="min-h-9 min-w-0 flex-1 resize-none px-1.5 py-2 text-sm leading-5 outline-none placeholder:text-muted-foreground"
        />
        <AuiIf condition={(state) => !state.thread.isRunning}>
          <ComposerPrimitive.Send asChild>
            <Button size="icon-lg" aria-label="Send message">
              <ArrowUp aria-hidden="true" />
            </Button>
          </ComposerPrimitive.Send>
        </AuiIf>
        <AuiIf condition={(state) => state.thread.isRunning}>
          <ComposerPrimitive.Cancel asChild>
            <Button size="icon-lg" aria-label="Stop response">
              <Square aria-hidden="true" className="size-3.5 fill-current" />
            </Button>
          </ComposerPrimitive.Cancel>
        </AuiIf>
      </ComposerPrimitive.Root>

      <div className="mt-2 hidden items-center justify-between gap-2 text-xs text-muted-foreground sm:flex">
        <span>
          {isRunning
            ? "Esc to stop streaming"
            : "Enter to send · Shift+Enter for new line · / for templates"}
        </span>
        {nearLimit && (
          <span
            className={cn(
              "tabular-nums",
              atLimit ? "text-destructive" : "text-warning",
            )}
          >
            {composerText.length.toLocaleString()} /{" "}
            {MAX_BRIEF_LENGTH.toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
}

const threadMessageComponents = {
  UserMessage: UserResearchMessage,
  EditComposer: UserEditComposer,
  AssistantMessage: AssistantResearchMessage,
};

function ResearchChat({
  sessionId,
  selection,
  resultsOpen,
  onOpenResults,
  modelConnected,
  readOnly,
}: {
  sessionId: Id<"researchSessions">;
  selection?: ScoutContext;
  resultsOpen: boolean;
  onOpenResults: () => void;
  modelConnected: boolean;
  readOnly: boolean;
}) {
  return (
    <ThreadPrimitive.Root className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <ThreadPrimitive.ViewportProvider>
        <ThreadPrimitive.Viewport className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          <ThreadPrimitive.Empty>
            <div className="grid min-h-52 flex-1 place-items-center px-5 py-8">
              <div className="w-full max-w-[38rem]">
                <div className="mb-5 grid size-12 place-items-center rounded-xl border border-primary/35 bg-primary/10 text-primary">
                  <AudioLines
                    aria-hidden="true"
                    className="size-6"
                    strokeWidth={1.65}
                  />
                </div>
                <h2 className="text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">
                  What are you scouting?
                </h2>
                <p className="mt-2.5 max-w-md text-sm leading-6 text-muted-foreground">
                  Start with a reference track, a release window, an audience
                  range, or a roster question.
                </p>
                <div className="mt-5">
                  <DemoButton />
                </div>
                {modelConnected ? (
                  <SuggestedPrompts />
                ) : (
                  <p className="mt-4 text-xs leading-5 text-muted-foreground">
                    {offlineNote}
                  </p>
                )}
              </div>
            </div>
          </ThreadPrimitive.Empty>
          <div className="mx-auto w-full max-w-3xl space-y-7 px-4 pt-5 pb-6 sm:px-7 empty:hidden">
            <ThreadPrimitive.Messages components={threadMessageComponents} />
            <ResearchTurnStatus />
          </div>
        </ThreadPrimitive.Viewport>

        {!readOnly && (
          <ResearchComposer
            sessionId={sessionId}
            selection={selection}
            resultsOpen={resultsOpen}
            onOpenResults={onOpenResults}
            modelConnected={modelConnected}
          />
        )}
      </ThreadPrimitive.ViewportProvider>
    </ThreadPrimitive.Root>
  );
}

export function researchTurnKind(messages: readonly ThreadMessage[]) {
  const turnStart = messages.findLastIndex(({ role }) => role === "user");
  const request = messages[turnStart];
  const action = scoutActionSchema.safeParse(
    request?.metadata.custom.scoutAction,
  );
  if (action.data?.kind === "research-artist") return "artist-report";

  const reportStarted = messages
    .slice(turnStart + 1)
    .some(
      (message) =>
        message.role === "assistant" &&
        message.content.some(
          (part) =>
            part.type === "tool-call" && part.toolName === "research_artist",
        ),
    );
  return reportStarted ? "artist-report" : "reply";
}

function ResearchTurnStatus() {
  const activity = useAuiState(({ thread }) => {
    if (!thread.isRunning) return null;
    const last = thread.messages.at(-1);
    const toolRunning =
      last?.role === "assistant" &&
      last.content.some(
        (part) => part.type === "tool-call" && part.result === undefined,
      );
    return toolRunning ? null : researchTurnKind(thread.messages);
  });

  if (!activity) return null;
  return (
    <div role="status" className="pb-2 pl-10">
      <StatusLine>
        {activity === "artist-report"
          ? "Building artist report…"
          : "Muse Wonder is responding…"}
      </StatusLine>
    </div>
  );
}

const toolLabels: Record<string, [running: string, done: string]> = {
  research_artist: ["Building artist report", "Built artist report"],
  read_listening_memory: ["Reading listening notes", "Read listening notes"],
  get_similar_artists: ["Finding related artists", "Found related artists"],
  get_artist_albums: ["Checking releases", "Checked releases"],
  get_artist_songs: ["Finding recordings", "Found recordings"],
  get_song_links: ["Finding listening links", "Found listening links"],
  show_scout_evidence: ["Reading saved evidence", "Read saved evidence"],
  search_artist: ["Searching Soundcharts", "Searched Soundcharts"],
  discover_artists: [
    "Discovering artists in Soundcharts",
    "Discovered artists in Soundcharts",
  ],
  get_artist: ["Looking up the artist", "Looked up the artist"],
  get_artist_links: ["Fetching artist links", "Fetched artist links"],
  get_artist_platform_streaming_audience: [
    "Fetching Spotify listener history",
    "Fetched Spotify listener history",
  ],
};

function ToolStatus({
  toolName,
  status,
  result,
  isError,
}: ToolCallMessagePartProps) {
  const [running, done] = toolLabels[toolName] ?? [
    `Running ${toolName}`,
    `Ran ${toolName}`,
  ];
  if (status.type === "running" || status.type === "requires-action")
    return <StatusLine>{running}…</StatusLine>;
  const failed =
    isError ||
    status.type === "incomplete" ||
    (typeof result === "object" && result !== null && "error" in result);
  return (
    <StatusLine
      icon={
        failed ? (
          <CircleAlert aria-hidden="true" className="text-destructive" />
        ) : (
          <Check aria-hidden="true" className="text-success" />
        )
      }
    >
      {failed ? `${running} didn’t finish` : done}
    </StatusLine>
  );
}

function CollapsibleToolGroup({
  startIndex,
  endIndex,
  children,
}: PropsWithChildren<{ startIndex: number; endIndex: number }>) {
  const [open, setOpen] = useState(false);
  const content = useAuiState(({ message }) => message.content);
  const summary = useMemo(() => {
    const slice = content.slice(startIndex, endIndex + 1);
    const tools = slice.filter((part) => part.type === "tool-call");
    const active = [...tools]
      .reverse()
      .find((part) => part.result === undefined);
    const failedCount = tools.filter(
      (part) =>
        part.isError ||
        (typeof part.result === "object" &&
          part.result !== null &&
          "error" in part.result),
    ).length;
    return {
      count: tools.length,
      activeName: active?.toolName,
      failedCount,
    };
  }, [content, startIndex, endIndex]);

  if (summary.count <= 1) {
    return <div className="space-y-1">{children}</div>;
  }

  const runningLabel = summary.activeName
    ? `${toolLabels[summary.activeName]?.[0] ?? `Running ${summary.activeName}`}…`
    : undefined;

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-lg border border-border/80 bg-card/50"
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
        >
          <span className="flex min-w-0 items-center gap-2">
            {runningLabel ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-3.5 shrink-0 animate-spin text-status-building motion-reduce:animate-none"
              />
            ) : summary.failedCount > 0 ? (
              <CircleAlert
                aria-hidden="true"
                className="size-3.5 shrink-0 text-warning"
              />
            ) : (
              <Check
                aria-hidden="true"
                className="size-3.5 shrink-0 text-success"
              />
            )}
            <span className="truncate font-medium text-foreground">
              {runningLabel ??
                `Used ${summary.count} research steps${summary.failedCount > 0 ? ` · ${summary.failedCount} partial` : ""}`}
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-1.5 border-t border-border/70 px-3 py-2.5">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

function UserResearchMessage() {
  const readOnly = useContext(ScoutResultsContext)?.readOnly ?? false;
  return (
    <MessagePrimitive.Root className="group flex flex-col items-end gap-1.5">
      <div className="ml-auto w-fit max-w-[94%] rounded-xl rounded-br-md border border-border bg-secondary px-4 py-3 text-sm leading-6 break-words whitespace-pre-wrap sm:max-w-[86%]">
        <span className="sr-only">You</span>
        <MessagePrimitive.Parts />
      </div>
      <ActionBarPrimitive.Root
        hideWhenRunning
        className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <ActionBarPrimitive.Copy asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Copy message"
                className="text-muted-foreground hover:text-foreground"
              >
                <AuiIf condition={(state) => state.message.isCopied}>
                  <Check aria-hidden="true" className="text-success" />
                </AuiIf>
                <AuiIf condition={(state) => !state.message.isCopied}>
                  <Copy aria-hidden="true" />
                </AuiIf>
              </Button>
            </ActionBarPrimitive.Copy>
          </TooltipTrigger>
          <TooltipContent side="bottom">Copy message</TooltipContent>
        </Tooltip>
        {!readOnly && (
          <Tooltip>
            <TooltipTrigger asChild>
              <ActionBarPrimitive.Edit asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Edit message"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <Pencil aria-hidden="true" />
                </Button>
              </ActionBarPrimitive.Edit>
            </TooltipTrigger>
            <TooltipContent side="bottom">Edit &amp; re-run</TooltipContent>
          </Tooltip>
        )}
      </ActionBarPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

function UserEditComposer() {
  return (
    <MessagePrimitive.Root className="ml-auto w-full max-w-[94%] sm:max-w-[86%]">
      <ComposerPrimitive.Root className="rounded-xl border border-primary/50 bg-card p-3 shadow-sm">
        <ComposerPrimitive.Input
          autoFocus
          aria-label="Edit your message"
          maxLength={MAX_BRIEF_LENGTH}
          maxRows={6}
          className="w-full resize-none bg-transparent text-sm leading-6 outline-none"
        />
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">
            Re-running replaces replies after this turn
          </span>
          <div className="flex items-center gap-1.5">
            <ComposerPrimitive.Cancel asChild>
              <Button type="button" variant="ghost" size="xs">
                Cancel
              </Button>
            </ComposerPrimitive.Cancel>
            <ComposerPrimitive.Send asChild>
              <Button type="submit" size="xs">
                Save &amp; send
              </Button>
            </ComposerPrimitive.Send>
          </div>
        </div>
      </ComposerPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

function AssistantResearchMessage() {
  const readOnly = useContext(ScoutResultsContext)?.readOnly ?? false;
  return (
    <MessagePrimitive.Root className="group flex min-w-0 items-start gap-3">
      <div
        aria-hidden="true"
        className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"
      >
        <AudioLines className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
          Scout
        </p>
        <div className="space-y-3 text-sm leading-6 break-words">
          <MessagePrimitive.Parts
            components={{
              Text: MarkdownText,
              ToolGroup: CollapsibleToolGroup,
              tools: { Fallback: ToolStatus },
            }}
          />
        </div>
        <ActionBarPrimitive.Root
          hideWhenRunning
          autohide="not-last"
          autohideFloat="single-branch"
          className="mt-2 flex items-center gap-0.5"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <ActionBarPrimitive.Copy asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Copy reply"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <AuiIf condition={(state) => state.message.isCopied}>
                    <Check aria-hidden="true" className="text-success" />
                  </AuiIf>
                  <AuiIf condition={(state) => !state.message.isCopied}>
                    <Copy aria-hidden="true" />
                  </AuiIf>
                </Button>
              </ActionBarPrimitive.Copy>
            </TooltipTrigger>
            <TooltipContent side="bottom">Copy reply</TooltipContent>
          </Tooltip>
          {!readOnly && (
            <Tooltip>
              <TooltipTrigger asChild>
                <ActionBarPrimitive.Reload asChild>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Regenerate reply"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw aria-hidden="true" />
                  </Button>
                </ActionBarPrimitive.Reload>
              </TooltipTrigger>
              <TooltipContent side="bottom">Regenerate reply</TooltipContent>
            </Tooltip>
          )}
        </ActionBarPrimitive.Root>
      </div>
    </MessagePrimitive.Root>
  );
}

function ChatError() {
  const error = useAISDKError();
  const aui = useAui();
  const running = useAuiState(({ thread }) => thread.isRunning);
  const lastUserId = useAuiState(
    ({ thread }) => thread.messages.findLast(({ role }) => role === "user")?.id,
  );
  if (!error) return null;

  const showReload = error.message.includes("Reload the thread");
  return (
    <ErrorPrimitive.Root className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive-subtle px-3 py-2.5 text-sm text-foreground">
      <CircleAlert
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-destructive"
      />
      <div>
        <p>{error.message}</p>
        {showReload ? (
          <Button
            variant="link"
            size="sm"
            className="h-auto px-0"
            onClick={() => window.location.reload()}
          >
            Reload thread
          </Button>
        ) : (
          lastUserId && (
            <Button
              variant="link"
              size="sm"
              className="h-auto px-0"
              disabled={running}
              onClick={() => aui.thread().startRun({ parentId: lastUserId })}
            >
              <RotateCcw aria-hidden="true" /> Try again
            </Button>
          )
        )}
      </div>
    </ErrorPrimitive.Root>
  );
}
