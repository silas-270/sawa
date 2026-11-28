"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/sawa/hooks";

/** Renders children only when logged in; otherwise a short hint with a login link. */
export function RequireLogin({ children, what }: { children: ReactNode; what: string }) {
  const { loading, signedIn } = useSession();
  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!signedIn) {
    return (
      <div className="grid gap-3 rounded-xl border bg-card p-6">
        <p>Log in to {what}.</p>
        <Link href="/login" className={cn(buttonVariants(), "justify-self-start bg-emerald-800 text-white hover:bg-emerald-900")}>
          Log in
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}
