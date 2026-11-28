"use client";

import { useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RequireLogin } from "@/components/require-login";
import { ListingList } from "./listing-list";
import { Messages } from "./messages";
import { NewListingForm } from "./new-listing-form";

/** "My listings": messages with other clinics + my needs/surplus with their matches. */
export function ListingsPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [creating, setCreating] = useState(false);

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">My listings</h1>
          <p className="mt-1 text-muted-foreground">What you need, what you can give – and the clinics that match.</p>
        </div>
        <RequireLogin what="" quiet>
          <Button size="lg" className="bg-emerald-800 text-white hover:bg-emerald-900" onClick={() => setCreating(true)}>
            <PlusIcon weight="duotone" aria-hidden="true" /> New listing
          </Button>
        </RequireLogin>
      </div>

      <RequireLogin what="manage your listings">
        <Messages />
        <ListingList refreshKey={refreshKey} onCreate={() => setCreating(true)} />
      </RequireLogin>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New listing</DialogTitle>
          </DialogHeader>
          <NewListingForm onCreated={() => setRefreshKey((k) => k + 1)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
