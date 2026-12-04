import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const rankingPreset = v.union(
  v.literal("balanced"),
  v.literal("steady"),
);
export const shortlistDecision = v.union(
  v.literal("listen"),
  v.literal("watch"),
);

export default defineSchema({
  researchSessions: defineTable({
    title: v.string(),
    updatedAt: v.number(),
    turnCount: v.number(),
    lastAssistantId: v.union(v.string(), v.null()),
    owner: v.optional(v.string()),
    demoKey: v.optional(v.string()),
    pinned: v.optional(v.boolean()),
  })
    .index("by_demoKey", ["demoKey"])
    .index("by_updatedAt", ["updatedAt"])
    .index("by_owner_and_updatedAt", ["owner", "updatedAt"]),
  chatTurns: defineTable({
    sessionId: v.id("researchSessions"),
    sequence: v.number(),
    userMessageId: v.string(),
    userText: v.string(),
    assistantMessageId: v.string(),
    assistantMessage: v.string(),
  })
    .index("by_sessionId_and_sequence", ["sessionId", "sequence"])
    .index("by_sessionId_and_userMessageId", ["sessionId", "userMessageId"]),
  scoutingRuns: defineTable({
    sessionId: v.id("researchSessions"),
    runKey: v.string(),
    payload: v.string(),
  }).index("by_sessionId_and_runKey", ["sessionId", "runKey"]),
  shortlist: defineTable({
    sessionId: v.id("researchSessions"),
    runKey: v.string(),
    artistId: v.string(),
    decision: shortlistDecision,
    owner: v.optional(v.string()),
    recording: v.optional(v.string()),
    evidenceAsOf: v.optional(v.string()),
    example: v.optional(v.boolean()),
    note: v.string(),
    revisit: v.string(),
    preset: rankingPreset,
    updatedAt: v.number(),
  })
    .index("by_sessionId_and_runKey_and_artistId", [
      "sessionId",
      "runKey",
      "artistId",
    ])
    .index("by_owner_and_artistId", ["owner", "artistId"]),
});
