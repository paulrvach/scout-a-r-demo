import { createHash, createPrivateKey, sign } from "node:crypto";
import {
  demoAudience,
  demoIssuer,
  demoKeyId,
  guestCookie,
  guestIdPattern,
} from "./scout-auth-config";

export function guestDemo() {
  return process.env.VERCEL === "1" || process.env.SCOUT_GUEST_ACCESS === "1";
}

export function readGuestId(headers: Headers) {
  const prefix = `${guestCookie}=`;
  const value = headers
    .get("cookie")
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);
  return value && guestIdPattern.test(value) ? value : undefined;
}

export function scoutConvexOptions(headers: Headers) {
  if (!guestDemo()) return {};
  const guestId = readGuestId(headers);
  if (!guestId) throw new Error("Scout guest session is missing.");

  const signingKey = process.env.SCOUT_CONVEX_SIGNING_KEY?.trim();
  if (!signingKey) throw new Error("Scout demo signing key is missing.");
  const key = createPrivateKey({
    key: Buffer.from(signingKey, "base64"),
    format: "der",
    type: "pkcs8",
  });
  const now = Math.floor(Date.now() / 1_000);
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "RS256", typ: "JWT", kid: demoKeyId });
  const payload = encode({
    sub: `guest:${createHash("sha256").update(guestId).digest("base64url")}`,
    iss: demoIssuer,
    aud: demoAudience,
    iat: now,
    exp: now + 5 * 60,
  });
  const body = `${header}.${payload}`;
  const signature = sign("RSA-SHA256", Buffer.from(body), key);
  return {
    url: process.env.NEXT_PUBLIC_CONVEX_URL,
    token: `${body}.${signature.toString("base64url")}`,
  };
}
