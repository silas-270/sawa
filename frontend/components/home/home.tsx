"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { notifyDataChanged, useSession } from "@/lib/sawa/hooks";
import { ForYou } from "./for-you";
import { OfferBrowser } from "./offer-browser";

export function Home() {
  const { signedIn, loading } = useSession();
  const [refreshKey, setRefreshKey] = useState(0);
  const bump = () => {
    setRefreshKey((k) => k + 1);
    notifyDataChanged();
  };

  return (
    <div className="grid gap-10">
      {!loading && !signedIn && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Share surplus medicines before they expire.</h1>
            <p className="mt-1 text-muted-foreground">Clinics offer what they have too much of – and find what they are missing nearby.</p>
          </div>
          <Link href="/register" className={cn(buttonVariants({ size: "lg" }), "bg-emerald-800 text-white hover:bg-emerald-900")}>
            Register your clinic
          </Link>
        </section>
      )}

      {signedIn && <ForYou refreshKey={refreshKey} onChange={bump} />}

      <OfferBrowser key={String(signedIn)} signedIn={signedIn} onRequested={bump} />
    </div>
  );
}
