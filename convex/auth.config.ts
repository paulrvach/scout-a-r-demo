import type { AuthConfig } from "convex/server";
import { demoAudience, demoIssuer } from "../lib/scout-auth-config";
import { env } from "./_generated/server";

function readDemoJwks() {
  try {
    return env.SCOUT_CONVEX_JWKS;
  } catch {
    // Convex config evaluation raises when an unset variable is read.
    return undefined;
  }
}

const jwks = readDemoJwks();

export default {
  providers: jwks
    ? [
        {
          type: "customJwt",
          applicationID: demoAudience,
          issuer: demoIssuer,
          jwks,
          algorithm: "RS256",
        },
      ]
    : [],
} satisfies AuthConfig;
