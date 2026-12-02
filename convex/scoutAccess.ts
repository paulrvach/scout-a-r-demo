import { ConvexError } from "convex/values";
import {
  demoIssuer,
  demoSubject,
  guestSubjectPattern,
} from "../lib/scout-auth-config";
import { env, type QueryCtx } from "./_generated/server";

const loopback = /^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?\/?$/;

export async function requireScoutAccess(ctx: Pick<QueryCtx, "auth">) {
  if (
    !env.SCOUT_CONVEX_JWKS &&
    (env.SCOUT_ALLOW_ANONYMOUS === "true" ||
      loopback.test(env.CONVEX_CLOUD_URL))
  ) {
    return null;
  }
  const identity = await ctx.auth.getUserIdentity();
  if (identity?.issuer !== demoIssuer) {
    throw new ConvexError("Scout demo access required.");
  }
  if (identity.subject === demoSubject) return null;
  if (!guestSubjectPattern.test(identity.subject)) {
    throw new ConvexError("Scout demo access required.");
  }
  return identity.tokenIdentifier;
}
