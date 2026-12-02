import { LoaderCircle } from "lucide-react";

export default function LoadingResearch() {
  return (
    <main className="grid min-h-0 flex-1 place-items-center">
      <div
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin motion-reduce:animate-none"
        />
        Opening research…
      </div>
    </main>
  );
}
