import Link from "next/link";
import { ArrowLeft, FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-0 flex-1 place-items-center px-6">
      <div className="w-full max-w-md">
        <FileSearch aria-hidden="true" className="mb-5 size-8 text-primary" />
        <h1 className="text-3xl font-semibold tracking-tight">
          Research thread not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          This thread is unavailable in the current workspace. Open a recent
          thread or start a new one.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/">
            <ArrowLeft aria-hidden="true" /> Back to research
          </Link>
        </Button>
      </div>
    </main>
  );
}
