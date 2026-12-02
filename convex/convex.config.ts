import { defineApp } from "convex/server";
import { v } from "convex/values";

export default defineApp({
  env: {
    SCOUT_ALLOW_ANONYMOUS: v.optional(v.literal("true")),
    SCOUT_CONVEX_JWKS: v.optional(v.string()),
  },
});
