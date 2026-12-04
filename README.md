# Scout

Scout is a local, single-user prototype for shaping A&R scouting briefs. Next.js owns thread URLs, assistant-ui runs the chat, and Convex stores research sessions and completed turns. The scouting demo compares listener histories, explains rank changes, and saves listening decisions.

## Run locally

```sh
npm ci
CONVEX_AGENT_MODE=anonymous npm run dev
```

Open [Scout](http://127.0.0.1:3000). Convex writes its local connection settings to `.env.local`. To enable chat, add `MODEL_API_KEY` to that file with a [Meta Model API project key](https://dev.meta.ai/docs/quickstart), then restart. Scout calls `muse-wonder-1.0` directly. You can create, browse, and reopen threads before adding the key.

The app binds to loopback for local development. When using a personal cloud **development** deployment with the local app, run `npx convex env set SCOUT_ALLOW_ANONYMOUS true` once on that deployment. Run `npm run lint`, `npm run typecheck`, and `npm run build` to verify changes after local Convex is configured.

## Deploy the demo on Vercel

Scout opens without sign-in. Visitors can browse saved demos or select **Use this demo** to continue in their own browser workspace. Scout issues short-lived tokens for Convex and stores each visitor's threads separately. Use a separate Convex production deployment with `SCOUT_ALLOW_ANONYMOUS` unset.

1. Use the prepared `.vercel-demo/` files from the original demo workspace. For a fresh bundle, capture your own snapshot using the instructions below, then run these commands from the app root. Choose a new ZIP filename if the export already exists.

   ```sh
   npm run prepare:vercel-demo
   (umask 077; npx convex export --deployment dev --path .vercel-demo/demo.zip)
   ```

2. Set the public verification key on the Convex production deployment and deploy its functions from the app root. [Convex deployments](https://docs.convex.dev/production/multiple-deployments)

   ```sh
   npx convex env set --prod --from-file .vercel-demo/convex.env
   npx convex deploy
   ```

3. Import this GitHub repository into Vercel with its default Root Directory, or run `vercel link` from the app root. The build command in `vercel.json` sets Scout's production Convex URL. Set it to your Convex HTTPS origin when deploying a separate copy. Keep Fluid Compute enabled for the report route. [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration)

4. Add these variables to the Vercel **Production** environment. Keep the credential values in environment settings.

   | Variable                       | Value                                                                                    |
   | ------------------------------ | ---------------------------------------------------------------------------------------- |
   | `SCOUT_CONVEX_SIGNING_KEY`     | `.vercel-demo/vercel.env`                                                                |
   | `SCOUT_DEMO_DATA`              | `.vercel-demo/assets.env` for optional older artwork. Current roster assets are packaged |
   | `MODEL_API_KEY`                | Meta Model API project key for fresh chat and report generation                          |
   | `SOUNDCHARTS_MCP_ACCESS_TOKEN` | Soundcharts MCP bearer token for fresh audience checks                                   |

5. Deploy from the app root. Import your curated demo export into the empty production database to preserve its thread IDs. Imported threads without an owner appear as shared examples, so use an export that contains only example data. [Convex snapshot import](https://docs.convex.dev/database/import-export/import)

   ```sh
   vercel --prod
   npx convex import --prod .vercel-demo/demo.zip
   ```

6. Open the production URL in a private browser window. Check **Recent research**, a Results chart, and the saved artist report. Select **Use this demo** to test follow-ups, new reports, and shortlist decisions in your own copy.

## Use Soundcharts in Scout

Follow the access-token method in the [Soundcharts MCP setup guide](https://developers.soundcharts.com/mcp/setup-guide). Add the returned bearer token as `SOUNDCHARTS_MCP_ACCESS_TOKEN` in `.env.local` and restart Scout. The chat can then look up artists, discover candidates, and fetch Spotify listener history when the account grants access. Try “Look up Billie Eilish’s latest Spotify monthly listeners and give me the observation date.”

## Run the scouting demo

The home page shows three shared walkthroughs using the December 3, 2026 Soundcharts capture.

- **Wisp** opens a related-artist lead through Glare and links recordings for a first listen.
- **Waylon Wyatt** compares seven-day, thirty-day and since-release audience changes around the November 20 live album.
- **hey, nothing** starts with a labeled example note for the recorded and live versions of “Hound.” Choose **Use this demo** to save your own review and recording version. Ask Scout to recall it in another thread in the same browser workspace.

**Review the roster** in a new thread opens the three roster artists. Roster results include gains and declines above the discovery listener cap. The charts and chat share calculations from exact observed endpoints. **Check live** requests a fresh observation and compares its date with the previous reading. Opening a saved walkthrough uses pinned data.

The packaged snapshot and artwork live in `demo-data/roster.json` and `demo-data/roster-artwork.json`. The older discovery capture script remains available for discovery research. The roster launcher uses the packaged roster snapshot. Follow-ups require the Meta key, and fresh provider calls require the Soundcharts token.

The internal `demo:replaceRosterDemos` mutation takes a validated three-demo payload, creates shared examples by stable keys and retires the five known previous shared examples in one transaction. Take a recovery export before a cutover. Visitor-owned copies remain separate. Retired shared URLs redirect to the home demo list.

Run `npm run test:scouting`, `npm run lint`, and `npm run build` before publishing changes.

## Build an artist report

Select an artist in Results and click **Build artist report**, or ask in chat, “Build an artist report on Zeruel, including social media.” For a common artist name, include a profile URL, a track, or a location. Chat shows **Building artist report** while the report runs and saves the result with the thread.

The report looks for public artist profiles and posts across Instagram, TikTok, YouTube, and other relevant platforms. It also looks for release activity, live bills, press, and label or distribution credits. Each web finding links to its sources. The report lists coverage gaps and suggests a listening or verification step. When the artist is in a saved run, the report includes that run’s dated Spotify snapshot and track links.

The report uses cached Spotify artwork where available. Social findings and the next step are visible by default. Expand **Supporting evidence** categories to read more about the artist, their releases, and live activity.

Web research uses the existing `MODEL_API_KEY` and [Meta search grounding](https://dev.meta.ai/docs/search-grounding). Report generation uses saved Soundcharts data when available. Synthetic artists show the labeled demo evidence.

### Listening cards

Run `npm run capture:artwork` after pinning a snapshot to fill the local Spotify artwork cache from the links already in the snapshot. The command reuses cached entries and uses Spotify oEmbed without making Soundcharts calls. In Results, the play button opens the Spotify player for that track. The external link is also available for each track.
