"use client";

import type { ReactNode } from "react";
import { ArrowLineDownIcon, ArrowLineUpIcon, ArrowsDownUpIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { qty } from "@/lib/sawa/format";

/** Shared building blocks for listing cards (Listings + Browse). */

/** Borderless inline sort select with an icon. */
export function SortSelect<T extends string>({ value, options, onChange }: { value: T; options: Partial<Record<T, string>>; onChange: (v: T) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <ArrowsDownUpIcon weight="duotone" aria-hidden="true" className="size-3.5" />
      <span className="sr-only">Sort by</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="cursor-pointer rounded-md bg-transparent py-1 pr-1 font-medium text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        {(Object.keys(options) as T[]).map((k) => <option key={k} value={k}>{options[k]}</option>)}
      </select>
    </label>
  );
}

export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^[A-ZÀ-Ý]/.test(w));
  return (words.length ? words : name.split(/\s+/)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

const avatarColors = ["bg-violet-100 text-violet-900", "bg-sky-100 text-sky-900", "bg-rose-100 text-rose-900", "bg-amber-100 text-amber-900", "bg-teal-100 text-teal-900"];
function avatarColor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return avatarColors[h % avatarColors.length];
}

/** Colored initials circle for a clinic (color is stable per id). */
export function ClinicAvatar({ id, name, small, large }: { id: string; name: string; small?: boolean; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold",
        small ? "size-6 text-[10px] ring-2 ring-card" : large ? "size-14 text-lg" : "size-9 text-xs",
        avatarColor(id),
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Colored stripe on the left edge of a card (parent needs `relative overflow-hidden`). */
export function CardStripe({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-1", className)} />;
}

/** ↓/↑ icon + big quantity + unit. */
export function BigQuantity({ kind, quantity, unit }: { kind: "need" | "surplus"; quantity: number; unit: string }) {
  const unitLabel = qty(quantity, unit).replace(/^[\d,.]+\s/, "");
  return (
    <p className="flex items-center gap-2">
      {kind === "need" ? (
        <ArrowLineDownIcon weight="duotone" role="img" aria-label="Needed" className="size-6 shrink-0 text-sky-600" />
      ) : (
        <ArrowLineUpIcon weight="duotone" role="img" aria-label="Available" className="size-6 shrink-0 text-emerald-600" />
      )}
      <span className="flex items-baseline gap-1.5">
        <span className="text-3xl font-semibold tabular-nums tracking-tight">{quantity.toLocaleString("en")}</span>
        <span className="text-sm text-muted-foreground">{unitLabel}</span>
      </span>
    </p>
  );
}

/** Small uppercase section label with a count pill. */
export function SectionLabel({ id, count, refreshing, children }: { id?: string; count?: number; refreshing?: ReactNode; children: ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
      {count !== undefined && <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums">{count}</span>}
      {refreshing}
    </h2>
  );
}
