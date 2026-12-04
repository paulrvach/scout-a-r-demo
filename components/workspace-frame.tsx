"use client";

import { useMutation, useQuery } from "convex/react";
import {
  AudioLines,
  FlaskConical,
  Menu,
  MessageSquare,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlertDialog } from "radix-ui";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { StatusDot } from "@/components/scout-ui";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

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

function ResearchNav({
  onNavigate,
  guestAccess,
}: {
  onNavigate?: () => void;
  guestAccess: boolean;
}) {
  const sessions = useQuery(api.research.recent);
  const deleteThread = useMutation(api.research.deleteThread);
  const pathname = usePathname();
  const router = useRouter();
  const navRef = useRef<HTMLElement>(null);
  const deleteTrigger = useRef<HTMLButtonElement>(null);
  const [threadToDelete, setThreadToDelete] =
    useState<Pick<Doc<"researchSessions">, "_id" | "title">>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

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
      <div className="px-5 pt-6 pb-7">
        <Brand onNavigate={onNavigate} />
      </div>
      <NewResearchButton className="mx-4" onNavigate={onNavigate} />
      <nav
        aria-label="Recent research"
        ref={navRef}
        tabIndex={-1}
        className="mt-8 min-h-0 flex-1 overflow-y-auto px-4"
      >
        <h2 className="px-2.5 text-xs font-medium text-muted-foreground">
          Recent research
        </h2>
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
        <ul className="mt-2 space-y-1">
          {sessions?.map((session) => {
            const href = `/research/${session._id}`;
            const active = pathname === href;
            const deletable =
              !session.demoKey && Boolean(session.owner) === guestAccess;
            return (
              <li key={session._id} className="flex items-center gap-0.5">
                <Link
                  aria-current={active ? "page" : undefined}
                  href={href}
                  onClick={onNavigate}
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
                    active && "bg-sidebar-accent text-foreground",
                  )}
                >
                  <MessageSquare
                    aria-hidden="true"
                    className={cn("size-4 shrink-0", active && "text-primary")}
                  />
                  <span className="truncate">{session.title}</span>
                </Link>
                {deletable && (
                  <Button
                    type="button"
                    size="icon-lg"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={`Delete thread: ${session.title}`}
                    aria-haspopup="dialog"
                    title="Delete thread"
                    onClick={(event) => {
                      deleteTrigger.current = event.currentTarget;
                      setDeleteError(false);
                      setThreadToDelete(session);
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="flex items-center gap-2 border-t border-sidebar-border px-5 py-4 text-xs text-muted-foreground">
        <StatusDot state="ready" />
        {guestAccess ? "Guest workspace" : "Local workspace"}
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

export function WorkspaceFrame({
  children,
  guestAccess,
}: {
  children: ReactNode;
  guestAccess: boolean;
}) {
  const [navOpen, setNavOpen] = useState(false);
  return (
    <div className="flex h-dvh min-h-0 overflow-hidden">
      <aside className="hidden w-[15.5rem] shrink-0 border-r border-sidebar-border bg-sidebar lg:flex">
        <ResearchNav guestAccess={guestAccess} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4 sm:px-7">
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
            <Link
              href="/"
              className="rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Research workspace
            </Link>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            <FlaskConical aria-hidden="true" className="size-3.5" /> Prototype
          </span>
        </header>
        {children}
      </div>
    </div>
  );
}
