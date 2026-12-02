import { AudioLines } from "lucide-react";
import { NewResearchButton } from "@/components/workspace-frame";

export default function Home() {
  return (
    <main className="grid min-h-0 flex-1 place-items-center overflow-auto px-6 py-12">
      <div className="w-full max-w-xl">
        <div className="mb-7 grid size-14 place-items-center rounded-2xl border border-primary/35 bg-primary/10 text-primary">
          <AudioLines
            aria-hidden="true"
            className="size-7"
            strokeWidth={1.65}
          />
        </div>
        <h1 className="text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">
          Start a scouting brief
        </h1>
        <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
          Describe the artists you’re looking for. Use the conversation to
          refine your criteria, then pick up where you left off from your recent
          research.
        </p>
        <NewResearchButton className="mt-7 w-fit" />
      </div>
    </main>
  );
}
