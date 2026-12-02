import { createPrivateKey } from "node:crypto";

for (const name of [
  "NEXT_PUBLIC_CONVEX_URL",
  "SCOUT_DEMO_PASSWORD",
  "SCOUT_CONVEX_SIGNING_KEY",
]) {
  if (!process.env[name]?.trim())
    throw new Error(`Set ${name} for this Vercel environment.`);
}

const expectedUrl = new URL(process.env.NEXT_PUBLIC_CONVEX_URL);
if (
  expectedUrl.protocol !== "https:" ||
  expectedUrl.href !== `${expectedUrl.origin}/`
) {
  throw new Error(
    "NEXT_PUBLIC_CONVEX_URL must be the HTTPS Convex deployment origin.",
  );
}
try {
  const key = createPrivateKey({
    key: Buffer.from(process.env.SCOUT_CONVEX_SIGNING_KEY, "base64"),
    format: "der",
    type: "pkcs8",
  });
  if (key.asymmetricKeyType !== "rsa") throw new Error();
} catch {
  throw new Error(
    "SCOUT_CONVEX_SIGNING_KEY must be the generated Scout RSA key.",
  );
}
