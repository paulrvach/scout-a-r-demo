import {
  createHash,
  createPrivateKey,
  sign,
  timingSafeEqual,
} from "node:crypto";
import {
  demoAudience,
  demoIssuer,
  demoKeyId,
  demoSubject,
} from "./scout-auth-config";

export function protectedDemo() {
  return process.env.VERCEL === "1" || Boolean(process.env.SCOUT_DEMO_PASSWORD);
}

export function hasDemoAccess(headers: Headers) {
  if (!protectedDemo()) return true;
  const password = process.env.SCOUT_DEMO_PASSWORD;
  const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(
    headers.get("authorization") ?? "",
  );
  if (!password || !match) return false;
  const expected = createHash("sha256").update(`scout:${password}`).digest();
  const supplied = createHash("sha256")
    .update(Buffer.from(match[1], "base64"))
    .digest();
  return timingSafeEqual(expected, supplied);
}

export function demoAccessRequired() {
  return new Response("Scout demo access required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Scout demo", charset="UTF-8"',
      "Cache-Control": "no-store",
    },
  });
}

export function scoutConvexOptions(headers: Headers) {
  if (!protectedDemo()) return {};
  if (!hasDemoAccess(headers)) throw new Error("Scout demo access required.");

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
    sub: demoSubject,
    iss: demoIssuer,
    aud: demoAudience,
    iat: now,
    exp: now + 5 * 60,
  });
  const body = `${header}.${payload}`;
  const signature = sign("RSA-SHA256", Buffer.from(body), key);
  return { token: `${body}.${signature.toString("base64url")}` };
}
