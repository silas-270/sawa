"use client";

import type { ComponentType, ReactNode } from "react";
import { ArrowClockwise, CircleNotch, Warning } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Shared loading / empty / error building blocks.
 *  - Skeleton: grey pulsing placeholder in the shape of the real content (no layout jump)
 *  - Spinner: inline, e.g. inside busy buttons or next to a count while refreshing
 *  - EmptyState: icon + title + one sentence + the obvious next action
 *  - ErrorState: what went wrong + "Try again"
 */

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block rounded-md bg-muted motion-safe:animate-pulse", className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return <CircleNotch weight="duotone" aria-hidden="true" className={cn("size-4 motion-safe:animate-spin", className)} />;
}

/** Wraps a skeleton so screen readers announce "Loading …" once instead of reading placeholders. */
export function LoadingRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  tone = "card",
  className,
}: {
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** card = full box (page-level), dashed = light inline box (inside a section) */
  tone?: "card" | "dashed";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid justify-items-center gap-2 rounded-xl px-6 text-center",
        tone === "card" ? "card-surface py-10" : "border-2 border-dashed py-6",
        className,
      )}
    >
      {Icon && (
        <span className={cn("grid place-items-center rounded-full bg-(--brand-tint) text-(--brand)", tone === "card" ? "mb-1 size-12" : "size-9")}>
          <Icon aria-hidden className={tone === "card" ? "size-6" : "size-4.5"} />
        </span>
      )}
      <p className={cn("font-medium", tone === "dashed" && "text-sm")}>{title}</p>
      {children && <div className="max-w-md text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-wrap items-center gap-3 rounded-xl border-2 border-destructive/30 bg-destructive/5 px-4 py-3 text-sm", className)}>
      <Warning weight="duotone" aria-hidden="true" className="size-4 shrink-0 text-destructive" />
      <p className="min-w-0 flex-1">
        <span className="font-medium text-destructive">Couldn&apos;t load this.</span>{" "}
        <span className="text-muted-foreground">{message}</span>
      </p>
      {onRetry && (
        <Button size="sm" variant="outline" className="bg-card hover:bg-(--paper-deep)" onClick={onRetry}>
          <ArrowClockwise weight="duotone" /> Try again
        </Button>
      )}
    </div>
  );
}
