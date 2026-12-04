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
  ChartNoAxesColumnIncreasing,
  Check,
  CircleAlert,
  Copy,
  MessageSquare,
  RotateCcw,
  Square,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import type { Artwork } from "@/lib/scout-media";
import { MAX_BRIEF_LENGTH, MODEL_NAME } from "@/lib/chat";
import { cn } from "@/lib/utils";
import {
  scoutActionSchema,
  scoutViewContext,
  type ScoutContext,
} from "@/lib/scouting";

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
  const [{ transport, setScope }] = useState(() => {
    let selection: ScoutContext | undefined;
    const transport = new AssistantChatTransport({
      api: "/api/chat",
      prepareSendMessagesRequest({ id, messages }) {
        const message = messages.at(-1);
        const action = scoutActionSchema.safeParse(
          (
            message?.metadata as
              { custom?: { scoutAction?: unknown } } | undefined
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
        return {
          body: {
            id,
            message,
            ...(action.success && { action: action.data }),
            ...(scope && { scope }),
            seenAssistantIds: messages
              .filter((message) => message.role === "assistant")
              .slice(-32)
              .map((message) => message.id),
          },
        };
      },
    });
    return {
      transport,
      setScope(scope: ScoutContext) {
        selection = scope;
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
  artwork,
  modelConnected,
  readOnly,
}: {
  session: Doc<"researchSessions">;
  setScope: (scope: ScoutContext) => void;
  artwork: Artwork;
  modelConnected: boolean;
  readOnly: boolean;
}) {
  const threadId = session._id;
  const currentSession = useQuery(api.research.byRoute, { threadId });
  const messages = useAuiState((state) => state.thread.messages);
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
  const [selected, setSelected] = useState<ScoutContext>();
  const [tab, setTab] = useState("chat");
  const selection = selected ?? latestSelection;
  const openResults = (next: ScoutContext, focus = false) => {
    const trigger = document.activeElement;
    setScope(next);
    setSelected(next);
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
        <div className="flex min-h-[4.25rem] shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-7">
          <h1 className="min-w-0 truncate text-lg font-semibold tracking-tight">
            {currentSession?.title ?? session.title}
          </h1>
          {readOnly ? (
            <CopyExample sessionId={threadId} />
          ) : (
            <Badge
              variant="outline"
              className={cn(
                "shrink-0 gap-1.5",
                !modelConnected && "text-muted-foreground",
              )}
            >
              <StatusDot state={modelConnected ? "ready" : "queued"} />
              {modelConnected ? MODEL_NAME : `${MODEL_NAME} · Offline`}
            </Badge>
          )}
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
              </TabsTrigger>
            </TabsList>
          </div>
          <div className="flex min-h-0 flex-1">
            <TabsContent
              forceMount
              value="chat"
              className="flex min-h-0 min-w-0 data-[state=inactive]:hidden lg:data-[state=inactive]:flex"
            >
              <ResearchChat
                modelConnected={modelConnected}
                readOnly={readOnly}
              />
            </TabsContent>
            <TabsContent
              forceMount
              value="results"
              className="flex min-h-0 min-w-0 data-[state=inactive]:hidden lg:flex-none lg:basis-[39%] lg:data-[state=inactive]:flex xl:basis-[27rem]"
            >
              <ResultsPanel selection={selection} />
            </TabsContent>
          </div>
        </Tabs>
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

const suggestedPrompts = [
  "Find growing alternative artists under 100,000 Spotify monthly listeners.",
  "Look up Billie Eilish’s latest Spotify monthly listeners and give me the observation date.",
];

function SuggestedPrompts() {
  const aui = useAui();
  const running = useAuiState((state) => state.thread.isRunning);
  return (
    <ul aria-label="Suggested prompts" className="mt-4 space-y-2">
      {suggestedPrompts.map((prompt) => (
        <li key={prompt}>
          <button
            type="button"
            disabled={running}
            onClick={() =>
              aui.thread().append({
                role: "user",
                content: [{ type: "text", text: prompt }],
              })
            }
            className="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-left text-sm text-muted-foreground hover:border-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50"
          >
            <MessageSquare aria-hidden="true" className="size-4 shrink-0" />
            {prompt}
          </button>
        </li>
      ))}
    </ul>
  );
}

const offlineNote =
  "Muse Wonder is offline. Add MODEL_API_KEY to .env.local and restart Scout to chat. The scouting demo still works.";

function ResearchChat({
  modelConnected,
  readOnly,
}: {
  modelConnected: boolean;
  readOnly: boolean;
}) {
  return (
    <ThreadPrimitive.Root className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <ThreadPrimitive.ViewportProvider>
        <ThreadPrimitive.Viewport className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          <ThreadPrimitive.Empty>
            <div className="grid min-h-52 flex-1 place-items-center px-5 py-8">
              <div className="w-full max-w-[31rem]">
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
                <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
                  Start with a genre, an audience range, or a question about
                  artist momentum.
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
          <div className="mx-auto w-full max-w-3xl space-y-7 px-4 pt-5 pb-2 sm:px-7 empty:hidden">
            <ThreadPrimitive.Messages>
              {({ message }) => (
                <ResearchMessage fromUser={message.role === "user"} />
              )}
            </ThreadPrimitive.Messages>
            <ResearchTurnStatus />
          </div>
        </ThreadPrimitive.Viewport>

        {!readOnly && (
          <div className="relative mx-auto w-full max-w-3xl shrink-0 bg-background px-4 pt-3 pb-4 sm:px-7 sm:pb-5">
            <ThreadPrimitive.ScrollToBottom asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Scroll to latest message"
                className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-full shadow-lg disabled:hidden"
              >
                <ArrowDown aria-hidden="true" />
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
            <ComposerPrimitive.Root className="flex items-end gap-2 rounded-xl border border-input bg-card px-2.5 py-2.5 focus-within:border-muted-foreground focus-within:ring-4 focus-within:ring-foreground/10">
              <ComposerPrimitive.Input
                aria-label="Scouting brief or follow-up"
                placeholder="Type a scouting brief or follow-up…"
                maxLength={MAX_BRIEF_LENGTH}
                maxRows={6}
                addAttachmentOnPaste={false}
                className="min-h-9 min-w-0 flex-1 resize-none px-2 py-2 text-sm leading-5 outline-none placeholder:text-muted-foreground"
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
                    <Square
                      aria-hidden="true"
                      className="size-3.5 fill-current"
                    />
                  </Button>
                </ComposerPrimitive.Cancel>
              </AuiIf>
            </ComposerPrimitive.Root>
            <p className="mt-2 hidden text-xs text-muted-foreground sm:block">
              Enter to send · Shift+Enter for a new line
            </p>
          </div>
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

function ResearchMessage({ fromUser }: { fromUser: boolean }) {
  if (fromUser) {
    return (
      <MessagePrimitive.Root className="ml-auto w-fit max-w-[94%] rounded-xl rounded-br-md border border-border bg-secondary px-4 py-3 text-sm leading-6 break-words whitespace-pre-wrap sm:max-w-[86%]">
        <span className="sr-only">You</span>
        <MessagePrimitive.Parts />
      </MessagePrimitive.Root>
    );
  }

  return (
    <MessagePrimitive.Root className="flex min-w-0 items-start gap-3">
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
            components={{ Text: MarkdownText, tools: { Fallback: ToolStatus } }}
          />
        </div>
        <ActionBarPrimitive.Root hideWhenRunning className="mt-2 flex">
          <ActionBarPrimitive.Copy asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Copy reply"
              title="Copy reply"
              className="text-muted-foreground"
            >
              <AuiIf condition={(state) => state.message.isCopied}>
                <Check aria-hidden="true" />
              </AuiIf>
              <AuiIf condition={(state) => !state.message.isCopied}>
                <Copy aria-hidden="true" />
              </AuiIf>
            </Button>
          </ActionBarPrimitive.Copy>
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
