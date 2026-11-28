"use client";

import { useState } from "react";
import { RequireLogin } from "@/components/require-login";
import { ListingList } from "./listing-list";
import { NewListingForm } from "./new-listing-form";

export function ListingsPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">My listings</h1>
        <p className="mt-1 text-muted-foreground">Offer what you have too much of, post what you need – we match you with nearby clinics.</p>
      </div>
      <RequireLogin what="manage your listings">
        <NewListingForm onCreated={() => setRefreshKey((k) => k + 1)} />
        <ListingList refreshKey={refreshKey} />
      </RequireLogin>
    </div>
  );
}
