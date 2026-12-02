import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { parseSnapshot } from "../lib/scouting";
import type { Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import schema, { rankingPreset, shortlistDecision } from "./schema";
import { requireScoutAccess } from "./scoutAccess";

const session = schema.doc("researchSessions");
const turn = schema.doc("chatTurns");

export const create = mutation({
  args: {},
  returns: v.id("researchSessions"),
  handler: async (ctx) => {
    await requireScoutAccess(ctx);
    return ctx.db.insert("researchSessions", {
      title: "Untitled research",
      updatedAt: Date.now(),
      turnCount: 0,
      lastAssistantId: null,
    });
  },
});

export const recent = query({
  args: {},
  returns: v.array(session),
  handler: async (ctx) => {
    await requireScoutAccess(ctx);
    return ctx.db
      .query("researchSessions")
      .withIndex("by_updatedAt")
      .order("desc")
      .take(20);
  },
});

export const byRoute = query({
  args: { threadId: v.string() },
  returns: v.union(session, v.null()),
  handler: async (ctx, { threadId }) => {
    await requireScoutAccess(ctx);
    const id = ctx.db.normalizeId("researchSessions", threadId);
    return id ? ctx.db.get("researchSessions", id) : null;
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
    await requireScoutAccess(ctx);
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
  },
  returns: v.union(
    v.object({ status: v.literal("missing") }),
    v.object({ status: v.literal("duplicate") }),
    v.object({ status: v.literal("stale") }),
    v.object({ status: v.literal("ready"), session, turns: v.array(turn) }),
  ),
  handler: async (ctx, { threadId, userMessageId, seenAssistantIds }) => {
    await requireScoutAccess(ctx);
    const sessionId = ctx.db.normalizeId("researchSessions", threadId);
    if (!sessionId) return { status: "missing" } as const;
    const thread = await ctx.db.get("researchSessions", sessionId);
    if (!thread) return { status: "missing" } as const;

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
    { sessionId, expectedTurnCount, runPayload, ...message },
  ) => {
    await requireScoutAccess(ctx);
    const thread = await ctx.db.get("researchSessions", sessionId);
    if (!thread) return "missing" as const;

    const existing = await ctx.db
      .query("chatTurns")
      .withIndex("by_sessionId_and_userMessageId", (q) =>
        q.eq("sessionId", sessionId).eq("userMessageId", message.userMessageId),
      )
      .unique();
    if (existing) return "duplicate" as const;
    if (thread.turnCount !== expectedTurnCount) return "stale" as const;

    if (runPayload !== undefined) {
      if (runPayload.length > 160_000 || !parseSnapshot(runPayload))
        throw new Error("Invalid scouting snapshot.");
      await ctx.db.insert("scoutingRuns", {
        sessionId,
        runKey: message.userMessageId,
        payload: runPayload,
      });
    }
    const sequence = thread.turnCount + 1;
    await ctx.db.insert("chatTurns", { sessionId, sequence, ...message });

    const brief = message.userText.trim().replace(/\s+/gu, " ");
    const title =
      brief.length > 64 ? `${brief.slice(0, 63).trimEnd()}…` : brief;
    await ctx.db.patch("researchSessions", sessionId, {
      ...(sequence === 1 && title ? { title } : {}),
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
    await requireScoutAccess(ctx);
    return findRun(ctx, sessionId, runKey);
  },
});

export const shortlistForRun = query({
  args: { sessionId: v.id("researchSessions"), runKey: v.string() },
  returns: v.array(schema.doc("shortlist")),
  handler: async (ctx, { sessionId, runKey }) => {
    await requireScoutAccess(ctx);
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
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireScoutAccess(ctx);
    const { sessionId, runKey, artistId } = args;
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
    const value = { ...args, note, revisit, updatedAt: Date.now() };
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
