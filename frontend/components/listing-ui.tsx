"use client";

import type { ComponentType } from "react";
import { ArrowsDownUp, CellSignalFull, CellSignalLow, CellSignalMedium, Hand, HandHeart, HourglassMedium, type IconProps } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { expiresSoon, expiryText, isExpired, qty } from "@/lib/sawa/format";
import { dosageForm, FormPictogram } from "@/components/pictograms";
import { ClinicPhoto } from "@/components/clinic-photo";

/**
 * Shared building blocks for listing cards (Listings + Browse).
 * Generic icons: Phosphor duotone (https://phosphoricons.com). Medicine-specific: components/pictograms.tsx.
 */

/** Primary / secondary button colors (on top of shadcn's Button). */
export const primary = "bg-(--brand) text-white hover:bg-(--brand-ink)";
export const secondary = "bg-card hover:bg-(--paper-deep)";
/** Main action inside a dialog: big, full-width thumb target on phones, normal button from sm up. */
export const sheetAction = "h-12 w-full gap-2 rounded-xl text-base sm:h-10 sm:w-auto sm:justify-self-start sm:rounded-lg sm:px-4 sm:text-sm";

export type ListingProduct = { name: string; base_unit: string; attributes?: unknown };

/** Wraps a Phosphor icon as duotone for components that take an icon component (e.g. EmptyState). */
export function duotone(Icon: ComponentType<IconProps>) {
  function Duotone(props: { className?: string; "aria-hidden"?: boolean }) {
    return <Icon weight="duotone" {...props} />;
  }
  return Duotone;
}

/** Need = a hand asking (blue), surplus/offer = a hand giving (green). */
export function NeedIcon({ className, label }: { className?: string; label?: string }) {
  return <Hand weight="duotone" aria-hidden={!label} aria-label={label} role={label ? "img" : undefined} className={cn("shrink-0 text-(--need)", className)} />;
}
export function SurplusIcon({ className, label }: { className?: string; label?: string }) {
  return <HandHeart weight="duotone" aria-hidden={!label} aria-label={label} role={label ? "img" : undefined} className={cn("shrink-0 text-(--surplus)", className)} />;
}

/** Just the medicine name in bold (strength/form stay in the tooltip). */
export function ProductName({ product, className }: { product: ListingProduct; className?: string }) {
  const medicine = (product.attributes as { medicine?: string } | null | undefined)?.medicine;
  return <span className={cn("min-w-0 truncate font-semibold", className)}>{medicine || product.name}</span>;
}

export type Tone = "brick" | "ochre" | "stone" | "green";
const toneTile: Record<Tone, string> = {
  brick: "bg-(--brick-tint) text-(--brick) [--pict-fill:var(--brick)]",
  ochre: "bg-(--ochre-tint) text-(--ochre-ink) [--pict-fill:var(--ochre)]",
  stone: "bg-(--stone-tint) text-(--ink-soft) [--pict-fill:var(--stone)]",
  green: "bg-(--brand-tint) text-(--brand) [--pict-fill:var(--surplus)]",
};

/** Square tile with the dosage-form pictogram; its tint carries urgency / expiry. */
export function FormTile({ product, tone, size = "md" }: { product: ListingProduct; tone: Tone; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center [--pict-fill-opacity:0.25]",
        size === "md" ? "size-12 rounded-xl" : "size-8 rounded-lg",
        toneTile[tone],
      )}
    >
      <FormPictogram form={dosageForm(product)} className={size === "md" ? "size-7" : "size-5"} strokeWidth={1.6} />
    </span>
  );
}

const urgencyIcons = { low: CellSignalLow, medium: CellSignalMedium, high: CellSignalFull } as const;

/** Priority bars for a request's urgency: one bar = low, two = medium, full = urgent. */
export function UrgencyIcon({ urgency, className }: { urgency: "low" | "medium" | "high"; className?: string }) {
  const Icon = urgencyIcons[urgency];
  return <Icon weight="duotone" aria-hidden="true" className={cn("size-4 shrink-0", className)} />;
}

/** Colour of an offer by its expiry date: red once expired, ochre within 60 days, otherwise green. */
export function offerTone(date: string | null): Tone {
  return isExpired(date) ? "brick" : expiresSoon(date) ? "ochre" : "green";
}

/** Text colour for an expiry date, matching `offerTone` (normal text when it isn't close). */
export function expiryTextClass(date: string | null): string | undefined {
  return isExpired(date) ? "font-medium text-(--brick)" : expiresSoon(date) ? "font-medium text-(--ochre-ink)" : undefined;
}

/** Expiry of an offer: hourglass + "expires in 12 days", coloured like `offerTone`. */
export function ExpiryLabel({ date }: { date: string | null }) {
  return (
    <span className={cn("inline-flex items-center gap-1", expiryTextClass(date))}>
      <HourglassMedium weight="duotone" aria-hidden="true" className="size-3.5 shrink-0" />
      {expiryText(date)}
    </span>
  );
}

/** Need/offer icon + big quantity + unit. */
export function BigQuantity({ kind, quantity, unit }: { kind: "need" | "surplus"; quantity: number; unit: string }) {
  const unitLabel = qty(quantity, unit).replace(/^[\d,.]+\s/, "");
  return (
    <p className="flex items-center gap-2">
      {kind === "need" ? <NeedIcon label="Needed" className="size-5" /> : <SurplusIcon label="Available" className="size-5" />}
      <span className="flex items-baseline gap-1.5">
        <span className="text-3xl font-semibold tabular-nums tracking-tight">{quantity.toLocaleString("en")}</span>
        <span className="text-sm text-muted-foreground">{unitLabel}</span>
      </span>
    </p>
  );
}

export function CountPill({ count }: { count: number }) {
  return <span className="rounded-full bg-(--paper-deep) px-2 py-0.5 text-xs font-medium tabular-nums text-(--ink-soft)">{count}</span>;
}

/** Borderless inline sort select with an icon. */
export function SortSelect<T extends string>({ value, options, onChange }: { value: T; options: Partial<Record<T, string>>; onChange: (v: T) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <ArrowsDownUp weight="duotone" aria-hidden="true" className="size-4" />
      <span className="sr-only">Sort by</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="cursor-pointer rounded-md bg-transparent py-1 pr-1 font-medium text-foreground outline-none hover:bg-(--paper-deep) focus-visible:ring-2 focus-visible:ring-ring"
      >
        {(Object.keys(options) as T[]).map((k) => <option key={k} value={k}>{options[k]}</option>)}
      </select>
    </label>
  );
}

/** Clinic photo (initials if none) in the three legacy sizes – used by the clinic profile and account page. */
export function ClinicAvatar({ name, photo, small, large }: { name: string; photo?: string | null; small?: boolean; large?: boolean }) {
  return <ClinicPhoto name={name} photo={photo} size={small ? 24 : large ? 56 : 36} ring={small} />;
}
