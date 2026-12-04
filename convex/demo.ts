import { v } from "convex/values";
import { z } from "zod";
import { internalMutation, internalQuery } from "./_generated/server";
import { snapshotSchema } from "../lib/scouting";
import { retiredDemoIds } from "../lib/retired-demos";

const demoInput = z
  .array(
    z.object({
      key: z.enum(["roster-wisp-v1", "roster-waylon-v1", "roster-hey-v1"]),
      title: z.string().min(1).max(100),
      prompt: z.string().min(1).max(6000),
      reply: z.string().min(1).max(6000),
      snapshot: snapshotSchema,
    }),
  )
  .length(3);

/** CLI-only transaction. The stable demo keys make a retry safe. */
export const replaceRosterDemos = internalMutation({
  args: { payload: v.string() },
  returns: v.array(v.id("researchSessions")),
  handler: async (ctx, { payload }) => {
    const demos = demoInput.parse(JSON.parse(payload));
    if (new Set(demos.map((demo) => demo.key)).size !== 3)
      throw new Error("Three distinct demos required.");
    const ids = [];
    for (const demo of demos) {
      if (demo.snapshot.mode !== "roster")
        throw new Error("Roster snapshot required.");
      const existing = await ctx.db
        .query("researchSessions")
        .withIndex("by_demoKey", (q) => q.eq("demoKey", demo.key))
        .unique();
      if (existing) {
        ids.push(existing._id);
        continue;
      }
      const runKey = `${demo.key}-run`;
      const assistantMessageId = `${demo.key}-reply`;
      const artistId =
        demo.snapshot.focusArtistId ?? demo.snapshot.candidates[0].id;
      const sessionId = await ctx.db.insert("researchSessions", {
        title: demo.title,
        demoKey: demo.key,
        updatedAt: Date.now(),
        turnCount: 1,
        lastAssistantId: assistantMessageId,
      });
      await ctx.db.insert("scoutingRuns", {
        sessionId,
        runKey,
        payload: JSON.stringify(demo.snapshot),
      });
      await ctx.db.insert("chatTurns", {
        sessionId,
        sequence: 1,
        userMessageId: runKey,
        userText: demo.prompt,
        assistantMessageId,
        assistantMessage: JSON.stringify({
          id: assistantMessageId,
          role: "assistant",
          parts: [
            { type: "text", text: demo.reply },
            {
              type: "data-scout-view",
              data: { kind: "artist", runKey, artistId, preset: "balanced" },
            },
          ],
        }),
      });
      if (demo.key === "roster-hey-v1")
        await ctx.db.insert("shortlist", {
          sessionId,
          runKey,
          artistId,
          decision: "listen",
          preset: "balanced",
          example: true,
          recording: "Hound · recorded and live performances",
          evidenceAsOf: demo.snapshot.asOf,
          note: "Next listen, compare the vocal in the recorded and live versions of Hound.",
          revisit:
            "both performances have been heard and a personal impression can be recorded",
          updatedAt: Date.now(),
        });
      ids.push(sessionId);
    }
    for (const old of retiredDemoIds) {
      const id = ctx.db.normalizeId("researchSessions", old);
      const session = id && (await ctx.db.get("researchSessions", id));
      if (!session) continue;
      if (session.owner)
        throw new Error("Refusing to retire an owned session.");
      const [turns, runs, notes] = await Promise.all([
        ctx.db
          .query("chatTurns")
          .withIndex("by_sessionId_and_sequence", (q) =>
            q.eq("sessionId", session._id),
          )
          .take(65),
        ctx.db
          .query("scoutingRuns")
          .withIndex("by_sessionId_and_runKey", (q) =>
            q.eq("sessionId", session._id),
          )
          .take(33),
        ctx.db
          .query("shortlist")
          .withIndex("by_sessionId_and_runKey_and_artistId", (q) =>
            q.eq("sessionId", session._id),
          )
          .take(65),
      ]);
      if (turns.length > 64 || runs.length > 32 || notes.length > 64)
        throw new Error("Example exceeds retirement bounds.");
      for (const row of turns) await ctx.db.delete("chatTurns", row._id);
      for (const row of runs) await ctx.db.delete("scoutingRuns", row._id);
      for (const row of notes) await ctx.db.delete("shortlist", row._id);
      await ctx.db.delete("researchSessions", session._id);
    }
    return ids;
  },
});

export const checkExamples = internalQuery({
  args: {},
  returns: v.array(
    v.object({
      id: v.id("researchSessions"),
      title: v.string(),
      demoKey: v.optional(v.string()),
    }),
  ),
  handler: async (ctx) =>
    (
      await ctx.db
        .query("researchSessions")
        .withIndex("by_owner_and_updatedAt", (q) => q.eq("owner", undefined))
        .take(20)
    ).map(({ _id, title, demoKey }) => ({ id: _id, title, demoKey })),
});
