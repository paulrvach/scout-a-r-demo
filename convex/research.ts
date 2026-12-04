import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { parseSnapshot } from "../lib/scouting";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import schema, { rankingPreset, shortlistDecision } from "./schema";
import { requireScoutAccess } from "./scoutAccess";

const session = schema.doc("researchSessions");
const turn = schema.doc("chatTurns");

function canRead(thread: Doc<"researchSessions"> | null, owner: string | null) {
  return thread && (owner === null || !thread.owner || thread.owner === owner);
}

function canWrite(
  thread: Doc<"researchSessions"> | null,
  owner: string | null,
) {
  return thread && (owner === null || thread.owner === owner);
}

export const create = mutation({
  args: {},
  returns: v.id("researchSessions"),
  handler: async (ctx) => {
    const owner = await requireScoutAccess(ctx);
    return ctx.db.insert("researchSessions", {
      title: "Untitled research",
      updatedAt: Date.now(),
      turnCount: 0,
      lastAssistantId: null,
      ...(owner && { owner }),
    });
  },
});

export const renameThread = mutation({
  args: {
    sessionId: v.id("researchSessions"),
    title: v.string(),
  },
  returns: v.string(),
  handler: async (ctx, { sessionId, title }) => {
    const owner = await requireScoutAccess(ctx);
    const thread = await ctx.db.get("researchSessions", sessionId);
    if (!thread || thread.demoKey || !canWrite(thread, owner)) {
      throw new ConvexError("Research thread not found in your workspace.");
    }
    const cleaned = title.trim().replace(/\s+/gu, " ");
    if (!cleaned || cleaned.length > 80) {
      throw new ConvexError("Enter a title between 1 and 80 characters.");
    }
    await ctx.db.patch("researchSessions", sessionId, { title: cleaned });
    return cleaned;
  },
});

export const togglePin = mutation({
  args: { sessionId: v.id("researchSessions") },
  returns: v.boolean(),
  handler: async (ctx, { sessionId }) => {
    const owner = await requireScoutAccess(ctx);
    const thread = await ctx.db.get("researchSessions", sessionId);
    if (!thread || thread.demoKey || !canWrite(thread, owner)) {
      throw new ConvexError("Research thread not found in your workspace.");
    }
    const pinned = !thread.pinned;
    await ctx.db.patch("researchSessions", sessionId, { pinned });
    return pinned;
  },
});

export const deleteThread = mutation({
  args: { sessionId: v.id("researchSessions") },
  returns: v.null(),
  handler: async (ctx, { sessionId }) => {
    const owner = await requireScoutAccess(ctx);
    const thread = await ctx.db.get("researchSessions", sessionId);
    if (!thread) return null;
    if (thread.demoKey || thread.owner !== (owner ?? undefined)) {
      throw new ConvexError("Research thread not found in your workspace.");
    }

    await ctx.db.delete("researchSessions", sessionId);
    await ctx.scheduler.runAfter(0, internal.research.deleteThreadData, {
      sessionId,
    });
    return null;
  },
});

export const deleteThreadData = internalMutation({
  args: { sessionId: v.id("researchSessions") },
  returns: v.null(),
  handler: async (ctx, { sessionId }) => {
    if (await ctx.db.get("researchSessions", sessionId)) return null;
    // Keep each batch small enough to read even full-sized saved messages.
    const batchSize = 2;
    const [turns, runs, notes] = await Promise.all([
      ctx.db
        .query("chatTurns")
        .withIndex("by_sessionId_and_sequence", (q) =>
          q.eq("sessionId", sessionId),
        )
        .take(batchSize),
      ctx.db
        .query("scoutingRuns")
        .withIndex("by_sessionId_and_runKey", (q) =>
          q.eq("sessionId", sessionId),
        )
        .take(batchSize),
      ctx.db
        .query("shortlist")
        .withIndex("by_sessionId_and_runKey_and_artistId", (q) =>
          q.eq("sessionId", sessionId),
        )
        .take(batchSize),
    ]);
    for (const row of turns) await ctx.db.delete("chatTurns", row._id);
    for (const row of runs) await ctx.db.delete("scoutingRuns", row._id);
    for (const row of notes) await ctx.db.delete("shortlist", row._id);
    if ([turns, runs, notes].some((rows) => rows.length === batchSize)) {
      await ctx.scheduler.runAfter(0, internal.research.deleteThreadData, {
        sessionId,
      });
    }
    return null;
  },
});

export const recent = query({
  args: {},
  returns: v.array(session),
  handler: async (ctx) => {
    const owner = await requireScoutAccess(ctx);
    const sortPinnedFirst = (rows: Doc<"researchSessions">[]) =>
      [...rows].sort(
        (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)),
      );
    if (owner === null) {
      const rows = await ctx.db
        .query("researchSessions")
        .withIndex("by_updatedAt")
        .order("desc")
        .take(30);
      return sortPinnedFirst(rows);
    }
    const [personal, examples] = await Promise.all([
      ctx.db
        .query("researchSessions")
        .withIndex("by_owner_and_updatedAt", (q) => q.eq("owner", owner))
        .order("desc")
        .take(25),
      ctx.db
        .query("researchSessions")
        .withIndex("by_owner_and_updatedAt", (q) => q.eq("owner", undefined))
        .order("desc")
        .take(5),
    ]);
    return [...sortPinnedFirst(personal), ...examples];
  },
});

export const byRoute = query({
  args: { threadId: v.string() },
  returns: v.union(session, v.null()),
  handler: async (ctx, { threadId }) => {
    const owner = await requireScoutAccess(ctx);
    const id = ctx.db.normalizeId("researchSessions", threadId);
    const thread = id ? await ctx.db.get("researchSessions", id) : null;
    return canRead(thread, owner) ? thread : null;
  },
});

export const history = query({
  args: {
    sessionId: v.id("researchSessions"),
    through: v.number(),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(turn),
  handler: async (ctx, { sessionId, through, paginationOpts }) => {
    const owner = await requireScoutAccess(ctx);
    if (!canRead(await ctx.db.get("researchSessions", sessionId), owner)) {
      return { page: [], isDone: true, continueCursor: "" };
    }
    return ctx.db
      .query("chatTurns")
      .withIndex("by_sessionId_and_sequence", (q) =>
        q.eq("sessionId", sessionId).lte("sequence", through),
      )
      .paginate(paginationOpts);
  },
});

export const prepareTurn = query({
  args: {
    threadId: v.string(),
    userMessageId: v.string(),
    seenAssistantIds: v.array(v.string()),
    replaceAfterAssistantId: v.optional(v.union(v.string(), v.null())),
    regenerate: v.optional(v.boolean()),
  },
  returns: v.union(
    v.object({ status: v.literal("missing") }),
    v.object({ status: v.literal("duplicate") }),
    v.object({ status: v.literal("stale") }),
    v.object({
      status: v.literal("ready"),
      session,
      turns: v.array(turn),
      replaceFromSequence: v.optional(v.number()),
    }),
  ),
  handler: async (
    ctx,
    {
      threadId,
      userMessageId,
      seenAssistantIds,
      replaceAfterAssistantId,
      regenerate,
    },
  ) => {
    const owner = await requireScoutAccess(ctx);
    const sessionId = ctx.db.normalizeId("researchSessions", threadId);
    if (!sessionId) return { status: "missing" } as const;
    const thread = await ctx.db.get("researchSessions", sessionId);
    if (!thread || !canWrite(thread, owner))
      return { status: "missing" } as const;

    if (replaceAfterAssistantId !== undefined) {
      const allTurns = await ctx.db
        .query("chatTurns")
        .withIndex("by_sessionId_and_sequence", (q) =>
          q.eq("sessionId", sessionId),
        )
        .order("asc")
        .take(64);
      let keepCount = 0;
      if (replaceAfterAssistantId !== null) {
        const anchor = allTurns.find(
          (row) => row.assistantMessageId === replaceAfterAssistantId,
        );
        if (!anchor) return { status: "stale" } as const;
        keepCount = anchor.sequence;
      }
      const keptTurns = allTurns.filter((row) => row.sequence <= keepCount);
      if (
        !regenerate &&
        keptTurns.some((row) => row.userMessageId === userMessageId)
      ) {
        return { status: "duplicate" } as const;
      }
      const replaceFromSequence = keepCount + 1;
      return {
        status: "ready",
        session: thread,
        turns: keptTurns.slice(-16),
        ...(replaceFromSequence <= thread.turnCount && { replaceFromSequence }),
      } as const;
    }

    const existing = await ctx.db
      .query("chatTurns")
      .withIndex("by_sessionId_and_userMessageId", (q) =>
        q.eq("sessionId", sessionId).eq("userMessageId", userMessageId),
      )
      .unique();
    if (existing) return { status: "duplicate" } as const;

    if (
      thread.lastAssistantId &&
      !seenAssistantIds.includes(thread.lastAssistantId)
    ) {
      return { status: "stale" } as const;
    }

    const turns = await ctx.db
      .query("chatTurns")
      .withIndex("by_sessionId_and_sequence", (q) =>
        q.eq("sessionId", sessionId),
      )
      .order("desc")
      .take(16);
    return {
      status: "ready",
      session: thread,
      turns: turns.reverse(),
    } as const;
  },
});

export const saveTurn = mutation({
  args: {
    sessionId: v.id("researchSessions"),
    expectedTurnCount: v.number(),
    replaceFromSequence: v.optional(v.number()),
    userMessageId: v.string(),
    userText: v.string(),
    assistantMessageId: v.string(),
    assistantMessage: v.string(),
    runPayload: v.optional(v.string()),
  },
  returns: v.union(
    v.literal("saved"),
    v.literal("duplicate"),
    v.literal("stale"),
    v.literal("missing"),
  ),
  handler: async (
    ctx,
    {
      sessionId,
      expectedTurnCount,
      replaceFromSequence,
      runPayload,
      ...message
    },
  ) => {
    const owner = await requireScoutAccess(ctx);
    const thread = await ctx.db.get("researchSessions", sessionId);
    if (!thread || !canWrite(thread, owner)) return "missing" as const;
    if (thread.turnCount !== expectedTurnCount) return "stale" as const;

    const replacing =
      replaceFromSequence !== undefined &&
      replaceFromSequence >= 1 &&
      replaceFromSequence <= thread.turnCount;

    if (replacing) {
      const removedTurns = await ctx.db
        .query("chatTurns")
        .withIndex("by_sessionId_and_sequence", (q) =>
          q.eq("sessionId", sessionId).gte("sequence", replaceFromSequence),
        )
        .take(64);
      for (const row of removedTurns) {
        const oldRun = await findRun(ctx, sessionId, row.userMessageId);
        if (oldRun) await ctx.db.delete("scoutingRuns", oldRun._id);
        await ctx.db.delete("chatTurns", row._id);
      }
    } else {
      const existing = await ctx.db
        .query("chatTurns")
        .withIndex("by_sessionId_and_userMessageId", (q) =>
          q
            .eq("sessionId", sessionId)
            .eq("userMessageId", message.userMessageId),
        )
        .unique();
      if (existing) return "duplicate" as const;
    }

    if (runPayload !== undefined) {
      if (runPayload.length > 160_000 || !parseSnapshot(runPayload))
        throw new Error("Invalid scouting snapshot.");
      const collidingRun = await findRun(ctx, sessionId, message.userMessageId);
      if (collidingRun) await ctx.db.delete("scoutingRuns", collidingRun._id);
      await ctx.db.insert("scoutingRuns", {
        sessionId,
        runKey: message.userMessageId,
        payload: runPayload,
      });
    }
    const sequence = replacing ? replaceFromSequence : thread.turnCount + 1;
    await ctx.db.insert("chatTurns", { sessionId, sequence, ...message });

    const brief = message.userText.trim().replace(/\s+/gu, " ");
    const title =
      brief.length > 64 ? `${brief.slice(0, 63).trimEnd()}…` : brief;
    const shouldAutoTitle =
      sequence === 1 &&
      title &&
      (!replacing || thread.title === "Untitled research");
    await ctx.db.patch("researchSessions", sessionId, {
      ...(shouldAutoTitle ? { title } : {}),
      turnCount: sequence,
      lastAssistantId: message.assistantMessageId,
      updatedAt: Date.now(),
    });
    return "saved" as const;
  },
});

function findRun(
  ctx: QueryCtx,
  sessionId: Id<"researchSessions">,
  runKey: string,
) {
  return ctx.db
    .query("scoutingRuns")
    .withIndex("by_sessionId_and_runKey", (q) =>
      q.eq("sessionId", sessionId).eq("runKey", runKey),
    )
    .unique();
}

export const byRun = query({
  args: { sessionId: v.id("researchSessions"), runKey: v.string() },
  returns: v.union(schema.doc("scoutingRuns"), v.null()),
  handler: async (ctx, { sessionId, runKey }) => {
    const owner = await requireScoutAccess(ctx);
    if (!canRead(await ctx.db.get("researchSessions", sessionId), owner))
      return null;
    return findRun(ctx, sessionId, runKey);
  },
});

export const shortlistForRun = query({
  args: { sessionId: v.id("researchSessions"), runKey: v.string() },
  returns: v.array(schema.doc("shortlist")),
  handler: async (ctx, { sessionId, runKey }) => {
    const owner = await requireScoutAccess(ctx);
    if (!canRead(await ctx.db.get("researchSessions", sessionId), owner))
      return [];
    return ctx.db
      .query("shortlist")
      .withIndex("by_sessionId_and_runKey_and_artistId", (q) =>
        q.eq("sessionId", sessionId).eq("runKey", runKey),
      )
      .take(16);
  },
});

export const saveDecision = mutation({
  args: {
    sessionId: v.id("researchSessions"),
    runKey: v.string(),
    artistId: v.string(),
    decision: shortlistDecision,
    note: v.string(),
    revisit: v.string(),
    preset: rankingPreset,
    recording: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const owner = await requireScoutAccess(ctx);
    const { sessionId, runKey, artistId } = args;
    if (!canWrite(await ctx.db.get("researchSessions", sessionId), owner)) {
      throw new ConvexError("Open your own copy to save a decision.");
    }
    const run = await findRun(ctx, sessionId, runKey);
    const snapshot = run && parseSnapshot(run.payload);
    if (
      !snapshot ||
      !snapshot.candidates.some((artist) => artist.id === artistId)
    )
      throw new Error("Artist not found in this scouting run.");
    const note = args.note.trim();
    const revisit = args.revisit.trim();
    if (!note || !revisit || note.length > 1000 || revisit.length > 300)
      throw new Error("Enter a listening note and revisit condition.");
    const recording = args.recording?.trim();
    if (recording && recording.length > 240)
      throw new Error("Recording name is too long.");
    const value = {
      ...args,
      note,
      revisit,
      recording,
      evidenceAsOf: snapshot.asOf,
      ...(owner && { owner }),
      example: false,
      updatedAt: Date.now(),
    };
    const prior = await ctx.db
      .query("shortlist")
      .withIndex("by_sessionId_and_runKey_and_artistId", (q) =>
        q
          .eq("sessionId", sessionId)
          .eq("runKey", runKey)
          .eq("artistId", artistId),
      )
      .unique();
    if (prior) await ctx.db.patch("shortlist", prior._id, value);
    else await ctx.db.insert("shortlist", value);
    return null;
  },
});

export const copyExample = mutation({
  args: { sessionId: v.id("researchSessions") },
  returns: v.id("researchSessions"),
  handler: async (ctx, { sessionId }) => {
    const owner = await requireScoutAccess(ctx);
    const example = await ctx.db.get("researchSessions", sessionId);
    if (!owner || !example || example.owner) {
      throw new ConvexError("Scouting example not found.");
    }
    const [turns, runs, decisions] = await Promise.all([
      ctx.db
        .query("chatTurns")
        .withIndex("by_sessionId_and_sequence", (q) =>
          q.eq("sessionId", sessionId),
        )
        .take(33),
      ctx.db
        .query("scoutingRuns")
        .withIndex("by_sessionId_and_runKey", (q) =>
          q.eq("sessionId", sessionId),
        )
        .take(17),
      ctx.db
        .query("shortlist")
        .withIndex("by_sessionId_and_runKey_and_artistId", (q) =>
          q.eq("sessionId", sessionId),
        )
        .take(17),
    ]);
    if (
      turns.length !== example.turnCount ||
      turns.length > 32 ||
      runs.length > 16 ||
      decisions.length > 16
    ) {
      throw new ConvexError("This scouting example could not be copied.");
    }
    const updatedAt = Date.now();
    const copyId = await ctx.db.insert("researchSessions", {
      title: `${example.title} (copy)`,
      owner,
      updatedAt,
      turnCount: example.turnCount,
      lastAssistantId: example.lastAssistantId,
    });
    await Promise.all([
      ...turns.map(
        ({
          sequence,
          userMessageId,
          userText,
          assistantMessageId,
          assistantMessage,
        }) =>
          ctx.db.insert("chatTurns", {
            sessionId: copyId,
            sequence,
            userMessageId,
            userText,
            assistantMessageId,
            assistantMessage,
          }),
      ),
      ...runs.map(({ runKey, payload }) =>
        ctx.db.insert("scoutingRuns", { sessionId: copyId, runKey, payload }),
      ),
      ...decisions.map(
        ({
          runKey,
          artistId,
          decision,
          note,
          revisit,
          preset,
          recording,
          evidenceAsOf,
          example,
        }) =>
          ctx.db.insert("shortlist", {
            sessionId: copyId,
            runKey,
            artistId,
            decision,
            note,
            revisit,
            preset,
            recording,
            evidenceAsOf,
            example,
            owner,
            updatedAt,
          }),
      ),
    ]);
    return copyId;
  },
});

/** Read only sessions that the current identity can access, including legacy notes. */
export const listeningMemory = query({
  args: { sessionId: v.id("researchSessions"), artistId: v.string() },
  returns: v.array(schema.doc("shortlist")),
  handler: async (ctx, { sessionId, artistId }) => {
    const owner = await requireScoutAccess(ctx);
    const current = await ctx.db.get("researchSessions", sessionId);
    if (!canRead(current, owner)) return [];
    const sessions = owner
      ? await ctx.db
          .query("researchSessions")
          .withIndex("by_owner_and_updatedAt", (q) => q.eq("owner", owner))
          .order("desc")
          .take(30)
      : [];
    const ids = [...new Set([sessionId, ...sessions.map((row) => row._id)])];
    const entries = (
      await Promise.all(
        ids.map((id) =>
          ctx.db
            .query("shortlist")
            .withIndex("by_sessionId_and_runKey_and_artistId", (q) =>
              q.eq("sessionId", id),
            )
            .take(64),
        ),
      )
    )
      .flat()
      .filter((entry) => entry.artistId === artistId);
    const indexed = owner
      ? await ctx.db
          .query("shortlist")
          .withIndex("by_owner_and_artistId", (q) =>
            q.eq("owner", owner).eq("artistId", artistId),
          )
          .order("desc")
          .take(20)
      : [];
    // Indexed notes can still be present while a deleted thread is being cleaned up.
    const liveIndexed = await Promise.all(
      indexed.map(async (entry) =>
        canRead(await ctx.db.get("researchSessions", entry.sessionId), owner)
          ? entry
          : null,
      ),
    );
    return [
      ...new Map(
        [...entries, ...liveIndexed.filter((entry) => entry !== null)].map(
          (entry) => [entry._id, entry],
        ),
      ).values(),
    ]
      .sort(
        (a, b) =>
          Number(Boolean(a.example)) - Number(Boolean(b.example)) ||
          b.updatedAt - a.updatedAt,
      )
      .slice(0, 8);
  },
});
