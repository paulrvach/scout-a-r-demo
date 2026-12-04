import { headers } from "next/headers";
import { fetchQuery } from "convex/nextjs";
import type { FunctionReturnType } from "convex/server";
import { retiredDemoIds } from "@/lib/retired-demos";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import type { UIMessage } from "ai";
import { ResearchWorkspace } from "@/components/research-workspace";
import { api } from "@/convex/_generated/api";
import { storedMessages } from "@/lib/chat";
import { guestDemo, scoutConvexOptions } from "@/lib/scout-access";
import { loadDemoArtwork } from "@/lib/scouting-server";

export default async function ResearchPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  const { threadId } = await params;
  if (retiredDemoIds.includes(threadId)) redirect("/");
  const guestAccess = guestDemo();
  const convexOptions = guestAccess ? scoutConvexOptions(await headers()) : {};
  const session = await fetchQuery(
    api.research.byRoute,
    { threadId },
    convexOptions,
  );
  if (!session) notFound();

  const messages: UIMessage[] = [];
  if (session.turnCount > 0) {
    let cursor: string | null = null;
    do {
      const page: FunctionReturnType<typeof api.research.history> =
        await fetchQuery(
          api.research.history,
          {
            sessionId: session._id,
            through: session.turnCount,
            paginationOpts: { numItems: 32, cursor },
          },
          convexOptions,
        );
      messages.push(...storedMessages(page.page));
      cursor = page.isDone ? null : page.continueCursor;
    } while (cursor !== null);
  }

  const artwork = await loadDemoArtwork();

  return (
    <ResearchWorkspace
      key={session._id}
      session={session}
      messages={messages}
      artwork={artwork}
      readOnly={guestAccess && !session.owner}
      modelConnected={Boolean(process.env.MODEL_API_KEY?.trim())}
    />
  );
}
