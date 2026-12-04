"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { ArrowRight } from "lucide-react";
import { api } from "@/convex/_generated/api";

const descriptions: Record<string, string> = {
  "roster-wisp-v1":
    "Find a listening lead through Wisp and refine what you want to hear.",
  "roster-waylon-v1":
    "Compare weekly and monthly audience changes around a release.",
  "roster-hey-v1":
    "Recall an example listening note, then save your own impression.",
};

export function DemoList() {
  const sessions = useQuery(api.research.recent);
  const examples = sessions?.filter(
    (session) => session.demoKey && !session.owner,
  );
  return (
    <section aria-label="Darkroom artist demos" className="mt-6 grid gap-3">
      {examples?.map((session) => (
        <Link
          key={session._id}
          href={`/research/${session._id}`}
          className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:bg-muted focus-visible:outline-2"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{session.title}</span>
            <span className="mt-1 block text-sm leading-5 text-muted-foreground">
              {descriptions[session.demoKey ?? ""]}
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      ))}
      {sessions === undefined && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading demos…
        </p>
      )}
    </section>
  );
}
