import { cn } from "@/lib/utils";

export function SawaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 637 481" fill="currentColor" aria-hidden="true" className={cn("shrink-0", className)}>
      <use href="/sawa-seal.svg#seal" />
    </svg>
  );
}

export function SawaLogo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-1.5 text-(--brand-ink)", className)}>
      <SawaMark className="h-6 w-8" />
      <span className="text-[1.375rem]/7 font-semibold tracking-tight">Sawa</span>
    </span>
  );
}
