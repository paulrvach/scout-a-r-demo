import { AudioLines } from "lucide-react";
import { DemoList } from "@/components/demo-list";
import { NewResearchButton } from "@/components/workspace-frame";
import { loadDemoArtwork } from "@/lib/scouting-server";

export default async function Home() {
  const artwork = await loadDemoArtwork();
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
          Explore the Darkroom roster
        </h1>
        <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
          Follow a listening lead, review a release, or pick up a saved
          listening decision. Open an example and choose Use this demo to try it
          yourself.
        </p>
        <DemoList artwork={artwork} />
        <NewResearchButton className="mt-7 w-fit" />
      </div>
    </main>
  );
}
