"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SIGN_UP_HREF } from "@/lib/sawa/client";
import { useSession } from "@/lib/sawa/hooks";
import { OfferBrowser } from "./offer-browser";

/** Start page: only the list of available medicines (+ a one-line intro when logged out). */
export function Home() {
  const { signedIn, loading } = useSession();

  return (
    <div className="grid gap-10">
      {!loading && !signedIn && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Share surplus medicines before they expire.</h2>
            <p className="mt-1 text-muted-foreground">
              Clinics offer what they have too much of – and find what they are missing nearby.{" "}
              <Link href="/" className="text-emerald-800 underline underline-offset-2">Why Sawa?</Link>
            </p>
          </div>
          <Link href={SIGN_UP_HREF} className={cn(buttonVariants({ size: "lg" }), "bg-emerald-800 text-white hover:bg-emerald-900")}>
            Register your clinic
          </Link>
        </section>
      )}

      <OfferBrowser key={String(signedIn)} signedIn={signedIn} onRequested={() => {}} />
    </div>
  );
}
