"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { ArrowRight, Calendar, Compass, Headphones } from "lucide-react";
import { ScoutCover } from "@/components/scout-listening";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { api } from "@/convex/_generated/api";
import type { Artwork } from "@/lib/scout-media";
import { cn } from "@/lib/utils";

const demoMeta: Record<
  string,
  {
    order: number;
    tag: string;
    variant: "info" | "warning" | "secondary";
    icon: typeof Compass;
    artistUrl: string;
    initials: string;
    description: string;
    accentClass: string;
  }
> = {
  "roster-wisp-v1": {
    order: 0,
    tag: "Discovery",
    variant: "info",
    icon: Compass,
    artistUrl: "https://open.spotify.com/artist/3TJZG17pjOKXwx1ELKJPfm",
    initials: "WI",
    description:
      "Pair Wisp’s Your face with a Soundcharts lead and refine what you want to hear.",
    accentClass: "hover:border-info/50",
  },
  "roster-waylon-v1": {
    order: 1,
    tag: "Release review",
    variant: "warning",
    icon: Calendar,
    artistUrl: "https://open.spotify.com/artist/6Ff2omMMZOd8FWNqb980Ol",
    initials: "WW",
    description:
      "Inspect 7-day, 30-day, and since-release listener movement around Live from Cain’s Ballroom.",
    accentClass: "hover:border-warning/50",
  },
  "roster-hey-v1": {
    order: 2,
    tag: "Listening memory",
    variant: "secondary",
    icon: Headphones,
    artistUrl: "https://open.spotify.com/artist/6YWqJQS9TETSb8LgZONUzI",
    initials: "HN",
    description:
      "Pick up an example revisit note for Hound, compare performances, and save your own.",
    accentClass: "hover:border-chart-3/50",
  },
};

export function DemoList({ artwork }: { artwork: Artwork }) {
  const sessions = useQuery(api.research.recent);
  const examples = sessions
    ?.filter((session) => session.demoKey && !session.owner)
    .sort(
      (a, b) =>
        (demoMeta[a.demoKey ?? ""]?.order ?? 99) -
        (demoMeta[b.demoKey ?? ""]?.order ?? 99),
    );
  return (
    <section aria-label="Darkroom artist demos" className="mt-6">
      <ItemGroup className="gap-3">
        {examples?.map((session) => {
          const meta = demoMeta[session.demoKey ?? ""];
          const Icon = meta?.icon ?? Compass;
          return (
            <Item
              key={session._id}
              asChild
              variant="outline"
              className={cn(
                "flex-nowrap rounded-xl bg-card px-4 py-3.5 hover:bg-muted/60",
                meta?.accentClass,
              )}
            >
              <Link href={`/research/${session._id}`}>
                <ItemMedia>
                  <ScoutCover
                    src={meta ? artwork[meta.artistUrl] : undefined}
                    initials={meta?.initials ?? session.title.slice(0, 2).toUpperCase()}
                    size={48}
                    className="rounded-md"
                  />
                </ItemMedia>
                <ItemContent className="min-w-0 gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ItemTitle className="font-semibold">
                      {session.title}
                    </ItemTitle>
                    {meta && (
                      <Badge variant={meta.variant}>
                        <Icon aria-hidden="true" /> {meta.tag}
                      </Badge>
                    )}
                  </div>
                  {meta && (
                    <ItemDescription className="text-xs leading-5">
                      {meta.description}
                    </ItemDescription>
                  )}
                </ItemContent>
                <ItemActions>
                  <ArrowRight
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/item:translate-x-0.5 group-hover/item:text-foreground"
                    aria-hidden="true"
                  />
                </ItemActions>
              </Link>
            </Item>
          );
        })}
      </ItemGroup>
      {sessions === undefined && (
        <p role="status" className="text-sm text-muted-foreground">
          Loading demos…
        </p>
      )}
    </section>
  );
}
