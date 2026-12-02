import { generateKeyPairSync, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { demoKeyId } from "../lib/scout-auth-config.ts";
import { readArtwork } from "../lib/scout-media.ts";
import { parseSnapshot } from "../lib/scouting.ts";

const directory = ".vercel-demo";
await mkdir(directory, { recursive: true, mode: 0o700 });

const vercel = `${directory}/vercel.env`;
const convex = `${directory}/convex.env`;
if (existsSync(vercel) !== existsSync(convex)) {
  throw new Error(
    "Both Scout credential files are needed to keep the key pair together.",
  );
}
if (!existsSync(vercel)) {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const password = randomBytes(24).toString("base64url");
  const signingKey = privateKey
    .export({ format: "der", type: "pkcs8" })
    .toString("base64");
  const jwks = JSON.stringify({
    keys: [
      {
        ...publicKey.export({ format: "jwk" }),
        kid: demoKeyId,
        alg: "RS256",
        use: "sig",
      },
    ],
  });
  const jwksUri = `data:text/plain;charset=utf-8;base64,${Buffer.from(jwks).toString("base64")}`;
  await writeFile(
    vercel,
    `SCOUT_DEMO_PASSWORD=${password}\nSCOUT_CONVEX_SIGNING_KEY=${signingKey}\n`,
    {
      flag: "wx",
      mode: 0o600,
    },
  );
  await writeFile(convex, `SCOUT_CONVEX_JWKS=${jwksUri}\n`, {
    flag: "wx",
    mode: 0o600,
  });
}

const rawSnapshot = await readFile("demo-data/soundcharts.local.json", "utf8");
const snapshot = parseSnapshot(rawSnapshot);
if (!snapshot || snapshot.source !== "soundcharts") {
  throw new Error(
    "A valid pinned Soundcharts snapshot is required to package the saved demo.",
  );
}
const artwork = await readFile("demo-data/spotify-media.local.json", "utf8")
  .then((value) => readArtwork(JSON.parse(value)))
  .catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return {};
  });
const bundle = gzipSync(JSON.stringify({ snapshot, artwork })).toString(
  "base64",
);
if (Buffer.byteLength(bundle) >= 64 * 1024) {
  throw new Error(
    "The demo asset bundle exceeds Vercel's environment variable limit.",
  );
}
await writeFile(`${directory}/assets.env`, `SCOUT_DEMO_DATA=${bundle}\n`, {
  mode: 0o600,
});
console.log(
  `Prepared private deployment inputs in ${directory}/ (${bundle.length} bytes of demo assets).`,
);
