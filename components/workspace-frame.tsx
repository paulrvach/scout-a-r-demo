"use client";

import { useMutation, useQuery } from "convex/react";
import {
  AudioLines,
  Compass,
  FlaskConical,
  Menu,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlertDialog } from "radix-ui";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { StatusDot } from "@/components/scout-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "scout:sidebar-open";
const sidebarListeners = new Set<() => void>();

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  return () => {
    sidebarListeners.delete(listener);
  };
}

function getSidebarOpenSnapshot() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function setSidebarOpenStorage(next: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "true" : "false");
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  for (const listener of sidebarListeners) listener();
}

export function NewResearchButton({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const create = useMutation(api.research.create);
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [navigating, startTransition] = useTransition();
  const [error, setError] = useState(false);

  async function startResearch() {
    setError(false);
    setCreating(true);
    try {
      const threadId = await create({});
      startTransition(() => router.push(`/research/${threadId}`));
      onNavigate?.();
    } catch {
      setError(true);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className={className}>
      <Button
        className="w-full justify-start gap-2.5 px-3.5"
        size="lg"
        disabled={creating || navigating}
        onClick={startResearch}
      >
        <Plus aria-hidden="true" className="size-4" />
        {creating || navigating ? "Opening research…" : "New research"}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          Could not create a thread. Try again.
        </p>
      )}
    </div>
  );
}

function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      className="flex w-fit items-center gap-3 rounded-sm"
    >
      <span className="grid size-9 place-items-center rounded-lg border border-primary/35 bg-primary/10 text-primary">
        <AudioLines aria-hidden="true" className="size-5" strokeWidth={1.8} />
      </span>
      <span>
        <span className="block text-lg leading-5 font-semibold tracking-tight">
          Scout
        </span>
        <span className="block text-xs leading-4 text-muted-foreground">
          A&R research
        </span>
      </span>
    </Link>
  );
}

type SessionGroup = {
  label: string;
  items: Doc<"researchSessions">[];
};

function groupSessions(
  sessions: Doc<"researchSessions">[],
  now: number,
): SessionGroup[] {
  const pinned: Doc<"researchSessions">[] = [];
  const today: Doc<"researchSessions">[] = [];
  const recentWeek: Doc<"researchSessions">[] = [];
  const older: Doc<"researchSessions">[] = [];
  const examples: Doc<"researchSessions">[] = [];

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const weekMs = todayMs - 6 * 24 * 60 * 60 * 1000;

  for (const session of sessions) {
    if (session.demoKey) {
      examples.push(session);
    } else if (session.pinned) {
      pinned.push(session);
    } else if (session.updatedAt >= todayMs) {
      today.push(session);
    } else if (session.updatedAt >= weekMs) {
      recentWeek.push(session);
    } else {
      older.push(session);
    }
  }

  return [
    { label: "Pinned", items: pinned },
    { label: "Today", items: today },
    { label: "Previous 7 days", items: recentWeek },
    { label: "Older", items: older },
    { label: "Examples", items: examples },
  ].filter((group) => group.items.length > 0);
}

function ResearchNav({
  onNavigate,
  guestAccess,
}: {
  onNavigate?: () => void;
  guestAccess: boolean;
}) {
  const sessions = useQuery(api.research.recent);
  const deleteThread = useMutation(api.research.deleteThread);
  const renameThread = useMutation(api.research.renameThread);
  const togglePin = useMutation(api.research.togglePin);
  const pathname = usePathname();
  const router = useRouter();
  const navRef = useRef<HTMLElement>(null);
  const deleteTrigger = useRef<HTMLButtonElement>(null);
  const [filter, setFilter] = useState("");
  const [editingId, setEditingId] =
    useState<Doc<"researchSessions">["_id"]>();
  const [draftTitle, setDraftTitle] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [threadToDelete, setThreadToDelete] =
    useState<Pick<Doc<"researchSessions">, "_id" | "title">>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [mountTime] = useState(() => Date.now());

  const filteredSessions = useMemo(() => {
    if (!sessions) return undefined;
    const query = filter.trim().toLowerCase();
    if (!query) return sessions;
    return sessions.filter((session) =>
      session.title.toLowerCase().includes(query),
    );
  }, [sessions, filter]);

  const groups = useMemo(
    () => (filteredSessions ? groupSessions(filteredSessions, mountTime) : []),
    [filteredSessions, mountTime],
  );

  async function commitRename(session: Doc<"researchSessions">) {
    const trimmed = draftTitle.trim().replace(/\s+/gu, " ");
    setEditingId(undefined);
    if (!trimmed || trimmed === session.title || renaming) return;
    setRenaming(true);
    try {
      await renameThread({ sessionId: session._id, title: trimmed.slice(0, 80) });
    } catch {
      // Revert silently to reactive server title on failure.
    } finally {
      setRenaming(false);
    }
  }

  async function confirmDelete() {
    if (!threadToDelete || deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await deleteThread({ sessionId: threadToDelete._id });
      setThreadToDelete(undefined);
      if (pathname === `/research/${threadToDelete._id}`) {
        router.replace("/");
        onNavigate?.();
      }
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="px-5 pt-5 pb-5">
        <Brand onNavigate={onNavigate} />
      </div>
      <NewResearchButton className="mx-3.5" onNavigate={onNavigate} />
      <div className="relative mx-3.5 mt-3">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Filter threads…"
          aria-label="Filter research threads"
          className="h-8 bg-sidebar-accent/40 pr-7 pl-8 text-xs"
        />
        {filter && (
          <button
            type="button"
            aria-label="Clear thread filter"
            onClick={() => setFilter("")}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        )}
      </div>
      <nav
        aria-label="Recent research"
        ref={navRef}
        tabIndex={-1}
        className="mt-4 min-h-0 flex-1 overflow-y-auto px-3.5 pb-4"
      >
        {sessions === undefined && (
          <p
            role="status"
            className="px-2.5 py-3 text-xs text-muted-foreground"
          >
            Loading threads…
          </p>
        )}
        {sessions?.length === 0 && (
          <p className="px-2.5 py-3 text-xs text-muted-foreground">
            No threads yet.
          </p>
        )}
        {filteredSessions &&
          sessions &&
          sessions.length > 0 &&
          filteredSessions.length === 0 && (
            <p className="px-2.5 py-3 text-xs text-muted-foreground">
              No threads match “{filter.trim()}”.
            </p>
          )}
        <div className="space-y-4">
          {groups.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h2 className="px-2.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {group.label}
              </h2>
              <ul className="space-y-0.5">
                {group.items.map((session) => {
                  const href = `/research/${session._id}`;
                  const active = pathname === href;
                  const editable =
                    !session.demoKey && Boolean(session.owner) === guestAccess;
                  const isEditing = editingId === session._id;

                  if (isEditing) {
                    return (
                      <li key={session._id} className="px-1 py-0.5">
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            void commitRename(session);
                          }}
                        >
                          <Input
                            autoFocus
                            value={draftTitle}
                            maxLength={80}
                            aria-label={`Rename thread ${session.title}`}
                            onChange={(event) =>
                              setDraftTitle(event.target.value)
                            }
                            onBlur={() => void commitRename(session)}
                            onKeyDown={(event) => {
                              if (event.key === "Escape") {
                                event.preventDefault();
                                setEditingId(undefined);
                              }
                            }}
                            className="h-8 text-xs"
                          />
                        </form>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={session._id}
                      className="group relative flex items-center"
                    >
                      <Link
                        aria-current={active ? "page" : undefined}
                        href={href}
                        onClick={onNavigate}
                        className={cn(
                          "flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
                          active &&
                            "bg-sidebar-accent font-medium text-foreground",
                          editable && "pr-8",
                        )}
                      >
                        {session.pinned ? (
                          <Pin
                            aria-hidden="true"
                            className={cn(
                              "size-3.5 shrink-0",
                              active
                                ? "text-primary"
                                : "text-muted-foreground",
                            )}
                          />
                        ) : session.demoKey ? (
                          <Sparkles
                            aria-hidden="true"
                            className={cn(
                              "size-3.5 shrink-0",
                              active
                                ? "text-primary"
                                : "text-muted-foreground",
                            )}
                          />
                        ) : (
                          <MessageSquare
                            aria-hidden="true"
                            className={cn(
                              "size-3.5 shrink-0",
                              active && "text-primary",
                            )}
                          />
                        )}
                        <span className="truncate">{session.title}</span>
                      </Link>
                      {editable && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Thread actions for ${session.title}`}
                              className={cn(
                                "absolute right-1 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100 data-[state=open]:opacity-100",
                                active && "opacity-100",
                              )}
                            >
                              <MoreHorizontal aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onSelect={() => {
                                setDraftTitle(session.title);
                                setEditingId(session._id);
                              }}
                            >
                              <Pencil aria-hidden="true" /> Rename
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => {
                                void togglePin({ sessionId: session._id });
                              }}
                            >
                              {session.pinned ? (
                                <>
                                  <PinOff aria-hidden="true" /> Unpin
                                </>
                              ) : (
                                <>
                                  <Pin aria-hidden="true" /> Pin thread
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => {
                                deleteTrigger.current = null;
                                setDeleteError(false);
                                setThreadToDelete(session);
                              }}
                            >
                              <Trash2 aria-hidden="true" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </nav>
      <div className="flex items-center justify-between gap-2 border-t border-sidebar-border px-4 py-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <StatusDot state="ready" />
          {guestAccess ? "Guest workspace" : "Local workspace"}
        </span>
        <kbd className="rounded border border-border bg-background/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          ⌘K
        </kbd>
      </div>
      <AlertDialog.Root
        open={Boolean(threadToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setThreadToDelete(undefined);
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
          <AlertDialog.Content
            className="fixed top-1/2 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-xl"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const trigger = deleteTrigger.current;
              if (trigger?.isConnected) trigger.focus();
              else navRef.current?.focus();
            }}
          >
            <AlertDialog.Title className="text-base font-semibold">
              Delete thread?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm break-words text-muted-foreground">
              Permanently delete “{threadToDelete?.title}” and its messages,
              saved results, and listening notes.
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
                onClick={confirmDelete}
              >
                {deleting ? "Deleting…" : "Delete thread"}
              </Button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}

function QuickSwitcherDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const sessions = useQuery(api.research.recent);
  const create = useMutation(api.research.create);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [creating, setCreating] = useState(false);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const actions = [
      {
        id: "__new__",
        kind: "new" as const,
        label: "New research thread",
        subtitle: "Start a fresh A&R scouting thread",
      },
      {
        id: "__home__",
        kind: "home" as const,
        label: "Explore Darkroom roster",
        subtitle: "View example workflows and recent demos",
      },
    ].filter(
      (action) =>
        !q ||
        action.label.toLowerCase().includes(q) ||
        action.subtitle.toLowerCase().includes(q),
    );

    const threads = (sessions ?? [])
      .filter((session) => !q || session.title.toLowerCase().includes(q))
      .map((session) => ({
        id: session._id,
        kind: "thread" as const,
        label: session.title,
        subtitle: session.demoKey
          ? "Example demo"
          : session.pinned
            ? "Pinned thread"
            : `${session.turnCount} ${session.turnCount === 1 ? "turn" : "turns"}`,
        pinned: Boolean(session.pinned),
        isDemo: Boolean(session.demoKey),
      }));

    return [...actions, ...threads];
  }, [query, sessions]);

  const clampedIndex =
    items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  const executeItem = useCallback(
    async (item: (typeof items)[number]) => {
      if (item.kind === "new") {
        if (creating) return;
        setCreating(true);
        try {
          const id = await create({});
          onOpenChange(false);
          setQuery("");
          router.push(`/research/${id}`);
        } finally {
          setCreating(false);
        }
        return;
      }
      onOpenChange(false);
      setQuery("");
      if (item.kind === "home") {
        router.push("/");
      } else {
        router.push(`/research/${item.id}`);
      }
    },
    [create, creating, onOpenChange, router],
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setQuery("");
          setActiveIndex(0);
        }
      }}
    >
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="sr-only">
          <DialogTitle>Quick switch research threads</DialogTitle>
          <DialogDescription>
            Search your threads or start a new research session.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((prev) =>
                  items.length ? (prev + 1) % items.length : 0,
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((prev) =>
                  items.length ? (prev - 1 + items.length) % items.length : 0,
                );
              } else if (event.key === "Enter" && items[clampedIndex]) {
                event.preventDefault();
                void executeItem(items[clampedIndex]);
              }
            }}
            placeholder="Jump to a thread or start new research…"
            aria-label="Search threads and actions"
            className="h-8 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              No matching threads.
            </p>
          ) : (
            <ul role="listbox" aria-label="Quick switcher results">
              {items.map((item, index) => {
                const selected = index === clampedIndex;
                return (
                  <li key={item.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => void executeItem(item)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                        selected
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      {item.kind === "new" ? (
                        <Plus aria-hidden="true" className="size-4 shrink-0 text-primary" />
                      ) : item.kind === "home" ? (
                        <Compass aria-hidden="true" className="size-4 shrink-0" />
                      ) : item.pinned ? (
                        <Pin aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                      ) : item.isDemo ? (
                        <Sparkles aria-hidden="true" className="size-3.5 shrink-0" />
                      ) : (
                        <MessageSquare aria-hidden="true" className="size-3.5 shrink-0" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-foreground">
                          {item.label}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {item.subtitle}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-3.5 py-2 text-[11px] text-muted-foreground">
          <span>↑↓ navigate · Enter open</span>
          <span>Esc close</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function WorkspaceFrame({
  children,
  guestAccess,
}: {
  children: ReactNode;
  guestAccess: boolean;
}) {
  const [navOpen, setNavOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const sidebarOpen = useSyncExternalStore(
    subscribeSidebar,
    getSidebarOpenSnapshot,
    () => true,
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSwitcherOpen((open) => !open);
      } else if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "b"
      ) {
        event.preventDefault();
        setSidebarOpenStorage(!getSidebarOpenSnapshot());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex h-dvh min-h-0 overflow-hidden">
      <aside
        className={cn(
          "hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:flex",
          sidebarOpen ? "w-[16rem]" : "w-0 overflow-hidden border-r-0",
        )}
      >
        <div className="flex min-h-0 w-[16rem] shrink-0 flex-col">
          <ResearchNav guestAccess={guestAccess} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Sheet open={navOpen} onOpenChange={setNavOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Open research navigation"
                  className="-ml-1 lg:hidden"
                >
                  <Menu aria-hidden="true" className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                aria-describedby={undefined}
                className="w-[min(20rem,90vw)] gap-0 bg-sidebar p-0"
              >
                <SheetTitle className="sr-only">Research navigation</SheetTitle>
                <ResearchNav
                  guestAccess={guestAccess}
                  onNavigate={() => setNavOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
                  aria-expanded={sidebarOpen}
                  className="-ml-1 hidden text-muted-foreground hover:text-foreground lg:inline-flex"
                  onClick={() => setSidebarOpenStorage(!sidebarOpen)}
                >
                  {sidebarOpen ? (
                    <PanelLeftClose aria-hidden="true" className="size-4" />
                  ) : (
                    <PanelLeftOpen aria-hidden="true" className="size-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {sidebarOpen ? "Hide sidebar (⌘B)" : "Show sidebar (⌘B)"}
              </TooltipContent>
            </Tooltip>
            <Link
              href="/"
              className="rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Research workspace
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setSwitcherOpen(true)}
              className="gap-1.5 text-muted-foreground hover:text-foreground"
              aria-label="Quick search threads"
            >
              <Search aria-hidden="true" className="size-3" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="rounded bg-muted px-1 font-mono text-[10px]">
                ⌘K
              </kbd>
            </Button>
            <span className="hidden shrink-0 items-center gap-1.5 text-xs text-muted-foreground sm:flex">
              <FlaskConical aria-hidden="true" className="size-3.5" /> Prototype
            </span>
          </div>
        </header>
        {children}
      </div>
      <QuickSwitcherDialog open={switcherOpen} onOpenChange={setSwitcherOpen} />
    </div>
  );
}
