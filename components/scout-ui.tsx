"use client";

import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown";
import { ChevronDown, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

export const tileClass =
  "flex min-w-0 items-center gap-3 rounded-lg border border-border bg-card p-2.5 text-left hover:border-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2";

export const sectionClass = "rounded-lg border border-border p-3";

export const sectionHeadingClass =
  "flex items-center gap-2 text-sm font-medium [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

export const textLinkClass =
  "inline-flex items-center gap-1 rounded-sm text-xs text-info hover:underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2";

export function changeClass(value: number | null | undefined) {
  if (!value) return undefined;
  return value > 0 ? "text-success" : "text-destructive";
}

const dotColor = {
  ready: "bg-status-ready",
  building: "bg-status-building animate-pulse motion-reduce:animate-none",
  error: "bg-destructive",
  queued: "bg-status-queued",
};

export function StatusDot({ state }: { state: keyof typeof dotColor }) {
  return (
    <span
      aria-hidden="true"
      className={cn("size-2 shrink-0 rounded-full", dotColor[state])}
    />
  );
}

export function Disclosure({
  summary,
  children,
  className,
  plain = false,
}: {
  summary: ReactNode;
  children: ReactNode;
  className?: string;
  plain?: boolean;
}) {
  return (
    <details
      className={cn(
        "group",
        !plain && "rounded-lg border border-border",
        className,
      )}
    >
      <summary
        className={cn(
          "flex cursor-pointer list-none items-center gap-3 rounded-lg focus-visible:outline-2 [&::-webkit-details-marker]:hidden",
          plain
            ? "w-fit gap-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-offset-2"
            : "min-h-9 justify-between px-3 py-2 text-sm font-medium hover:bg-muted/60 focus-visible:outline-offset-[-2px]",
        )}
      >
        {summary}
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "shrink-0 text-muted-foreground group-open:rotate-180",
            plain ? "size-3.5" : "size-4",
          )}
        />
      </summary>
      <div className={plain ? "pt-2" : "px-3 pb-3"}>{children}</div>
    </details>
  );
}

export function StatusLine({
  icon,
  children,
}: {
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-2 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0">
      {icon ?? (
        <LoaderCircle
          aria-hidden="true"
          className="animate-spin text-status-building motion-reduce:animate-none"
        />
      )}
      {children}
    </span>
  );
}

export function MarkdownText() {
  return (
    <MarkdownTextPrimitive
      remarkPlugins={[remarkGfm]}
      className="space-y-3 break-words"
      components={{
        h1: ({ className, ...props }) => (
          <h3 className={cn("text-base font-semibold", className)} {...props} />
        ),
        h2: ({ className, ...props }) => (
          <h3 className={cn("text-base font-semibold", className)} {...props} />
        ),
        h3: ({ className, ...props }) => (
          <h4 className={cn("text-sm font-semibold", className)} {...props} />
        ),
        ul: ({ className, ...props }) => (
          <ul
            className={cn("list-disc space-y-1 pl-5", className)}
            {...props}
          />
        ),
        ol: ({ className, ...props }) => (
          <ol
            className={cn("list-decimal space-y-1 pl-5", className)}
            {...props}
          />
        ),
        strong: ({ className, ...props }) => (
          <strong className={cn("font-semibold", className)} {...props} />
        ),
        a: ({ className, ...props }) => (
          <a
            target="_blank"
            rel="noreferrer"
            className={cn(
              "text-info underline-offset-3 hover:underline",
              className,
            )}
            {...props}
          />
        ),
        blockquote: ({ className, ...props }) => (
          <blockquote
            className={cn(
              "border-l-2 border-border pl-3 text-muted-foreground",
              className,
            )}
            {...props}
          />
        ),
        hr: ({ className, ...props }) => (
          <hr className={cn("border-border", className)} {...props} />
        ),
        code: ({ className, ...props }) => (
          <code
            className={cn(
              "rounded-md bg-muted px-1 py-0.5 font-mono text-xs [pre_&]:bg-transparent [pre_&]:p-0",
              className,
            )}
            {...props}
          />
        ),
        pre: ({ className, ...props }) => (
          <pre
            className={cn(
              "overflow-x-auto rounded-lg border border-border bg-card p-3 text-xs",
              className,
            )}
            {...props}
          />
        ),
        table: ({ className, ...props }) => (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              className={cn("w-full text-left text-xs", className)}
              {...props}
            />
          </div>
        ),
        th: ({ className, ...props }) => (
          <th
            className={cn(
              "border-b border-border px-2.5 py-2 font-medium text-muted-foreground",
              className,
            )}
            {...props}
          />
        ),
        td: ({ className, ...props }) => (
          <td
            className={cn(
              "border-b border-border px-2.5 py-2 tabular-nums [tr:last-child_&]:border-b-0",
              className,
            )}
            {...props}
          />
        ),
      }}
    />
  );
}
