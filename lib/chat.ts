import type { Doc } from "@/convex/_generated/dataModel";
import type { ScoutMessage } from "./scouting";

export const MODEL_NAME = "Muse Wonder 1.0";
export const MAX_BRIEF_LENGTH = 6_000;

export function storedMessages(turns: Doc<"chatTurns">[]): ScoutMessage[] {
  return turns.flatMap((turn) => [
    {
      id: turn.userMessageId,
      role: "user",
      parts: [{ type: "text", text: turn.userText }],
    },
    JSON.parse(turn.assistantMessage) as ScoutMessage,
  ]);
}
