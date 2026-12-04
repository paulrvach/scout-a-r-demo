import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { snapshotSchema } from "../lib/scouting.ts";
const source = JSON.parse(
  await readFile(new URL("../demo-data/roster.json", import.meta.url), "utf8"),
);
const byName = (name) => source.candidates.find((a) => a.name === name);
function snapshot(names, focus) {
  return {
    ...source,
    candidates: names.map(byName),
    focusArtistId: byName(focus).id,
    ...(names.includes("Glare") ? {} : { reference: undefined }),
  };
}
const data = [
  {
    key: "roster-wisp-v1",
    title: "Wisp · Find the next listen",
    prompt: "I like Wisp’s Your face. Who else should I hear?",
    snapshot: snapshot(["Wisp", "Glare"], "Glare"),
    reply:
      "Soundcharts surfaced **Glare** as a related artist to Wisp. Start with **Void in Blue**, then play Wisp’s **Your face** using the artist selector in Results.\n\nWhat do you want more of from Your face? Your answer can guide the next listening lead.\n\nThis walkthrough uses the saved December 3 Soundcharts evidence. Related-artist data supplies a listening lead. Deal availability still needs verification.",
  },
  {
    key: "roster-waylon-v1",
    title: "Waylon Wyatt · Review a release",
    prompt:
      "How did Waylon Wyatt’s audience move around the live album release?",
    snapshot: snapshot(["Waylon Wyatt"], "Waylon Wyatt"),
    reply:
      "**Live from Cain’s Ballroom** came out on **November 20, 2026**. The release marker and its source are in Results.\n\nSpotify monthly listeners went from **4,330,508** on release day to **4,126,311** on December 3, a change of **−204,197 (−4.7%)**. The latest week gained **29,429 (+0.7%)**, while the 30-day window fell **508,798 (−11.0%)**.\n\nFor the next review, play **Arkansas Diamond**, then compare the studio and live recordings on the [live album](https://music.apple.com/us/album/live-from-cains-ballroom/6831021300). Track-level activity would help assess the release. These artist-wide observations alone cannot establish what caused the change.",
  },
  {
    key: "roster-hey-v1",
    title: "hey, nothing · Pick up the listening note",
    prompt: "Where did I leave off with Hound by hey, nothing?",
    snapshot: snapshot(["hey, nothing"], "hey, nothing"),
    reply:
      "The **example listening note** says “Next listen, compare the vocal in the recorded and live versions of Hound.” The example’s revisit condition is to hear both performances and record a personal impression.\n\nOpen the two performance links in Results. Choose **Use this demo**, add your own note and recording version, then ask me what you wanted to revisit. Your saved note will be available in later chats in this browser workspace.\n\nThis is a labeled example. Tell me what you hear so I can pick up your own review.",
  },
];
for (const demo of data) snapshotSchema.parse(demo.snapshot);
const target = process.argv.includes("--prod") ? ["--prod"] : [];
const result = spawnSync(
  "npx",
  [
    "convex",
    "run",
    ...target,
    "demo:replaceRosterDemos",
    JSON.stringify({ payload: JSON.stringify(data) }),
  ],
  { stdio: "inherit" },
);
process.exit(result.status ?? 1);
