"use client";

import { useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RequireLogin } from "@/components/require-login";
import { ListingList } from "./listing-list";
import { NewListingForm, type Mode } from "./new-listing-form";
import { ListingsSkeleton } from "./listing-list";

/** "Listings": my needs/surplus, each with its matching clinics and contacts. */
export function ListingsPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [creating, setCreating] = useState(false);
  const [mode, setMode] = useState<{ kind: Mode; n: number }>({ kind: "offer", n: 0 });
  const create = (kind: Mode) => { setMode((m) => ({ kind, n: m.n + 1 })); setCreating(true); };

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Listings</h1>
        <RequireLogin what="" quiet>
          <Button size="lg" className="bg-emerald-800 text-white hover:bg-emerald-900" onClick={() => create("offer")}>
            <PlusIcon weight="duotone" aria-hidden="true" /> New listing
          </Button>
        </RequireLogin>
      </div>

      <RequireLogin what="manage your listings" fallback={<ListingsSkeleton />}>
        <ListingList refreshKey={refreshKey} onCreate={create} />
      </RequireLogin>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New listing</DialogTitle>
          </DialogHeader>
          <NewListingForm key={mode.n} initialMode={mode.kind} onCreated={() => setRefreshKey((k) => k + 1)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
