import { cn } from "@/lib/utils";

export function SawaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 637 481" fill="currentColor" aria-hidden="true" className={cn("group/seal shrink-0 overflow-visible", className)}>
      <rect width="637" height="481" fill="transparent" />
      <use href="/sawa-seal.svg#seal" className="pointer-events-none group-hover/seal:hidden group-hover/logo:hidden" />
      <use href="/sawa-seal.svg#seal-barking" className="pointer-events-none hidden group-hover/seal:block group-hover/logo:block" />
    </svg>
  );
}

/** Hovering anywhere on the logo (seal or wordmark) makes the seal bark. */
export function SawaLogo({ className }: { className?: string }) {
  return (
    <span className={cn("group/logo flex items-center gap-1.5 text-(--brand-ink)", className)}>
      <SawaMark className="h-[1.6875rem] w-9" />
      <span className="text-2xl font-semibold tracking-tight">Sawa</span>
    </span>
  );
}
