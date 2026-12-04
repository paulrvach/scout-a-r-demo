import { createMCPClient } from "@ai-sdk/mcp";
import type { ToolSet } from "ai";

const allowedTools = new Set([
  "search_artist",
  "discover_artists",
  "get_artist",
  "get_artist_links",
  "get_artist_albums",
  "get_similar_artists",
  "get_artist_songs",
  "get_song_links",
  "get_artist_platform_streaming_audience",
]);

export function openSoundcharts(token: string, signal: AbortSignal) {
  return createMCPClient({
    clientName: "Scout",
    protocolVersionDiscovery: false,
    initializationOptions: { signal, timeout: 8_000 },
    transport: {
      type: "http",
      url: "https://mcp.soundcharts.com/mcp",
      headers: { Authorization: `Bearer ${token}` },
      fetch(url, init) {
        const signals = [AbortSignal.timeout(10_000)];
        if (init?.method !== "DELETE") signals.push(signal);
        if (init?.signal) signals.push(init.signal);
        return fetch(url, { ...init, signal: AbortSignal.any(signals) });
      },
    },
  });
}

export async function connectSoundcharts(
  token: string,
  signal: AbortSignal,
  onToolResult?: (name: string, input: unknown, output: unknown) => void,
) {
  const client = await openSoundcharts(token, signal);
  const close = () => client.close().catch(() => {});
  try {
    const catalog = await client.tools();
    const tools: ToolSet = {};
    let calls = 0;

    for (const name of allowedTools) {
      const entry = catalog[name];
      const run = entry?.execute;
      if (!run) continue;
      tools[name] = {
        ...entry,
        async execute(input, options) {
          if (++calls > 12)
            return {
              error: "Soundcharts lookup limit reached for this reply.",
            };

          try {
            const result = await run(input, options);
            const serialized = JSON.stringify(result);
            if (serialized.includes(token)) {
              return { error: "Soundcharts returned an unsafe result." };
            }
            if (serialized.length > 24_000) {
              return {
                error:
                  "Soundcharts returned too much data. Narrow the date range or request fewer results.",
              };
            }
            onToolResult?.(name, input, result);
            return result;
          } catch {
            signal.throwIfAborted();
            return {
              error:
                "Soundcharts could not complete this lookup. Check the connection or try a narrower request.",
            };
          }
        },
      };
    }

    if (Object.keys(tools).length === 0)
      throw new Error("No supported Soundcharts tools.");
    return { close, tools };
  } catch (error) {
    await close();
    throw error;
  }
}
