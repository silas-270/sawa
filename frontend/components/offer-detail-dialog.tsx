"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { errorMessage } from "@/lib/sawa/hooks";
import { expiresSoon, expiryText, formatDate, km, ownerTypeLabel, qty } from "@/lib/sawa/format";
import type { BrowseItem } from "@/lib/sawa/api";

type Attributes = { route?: string[]; strength?: string; notes?: string; indications?: string[]; eml_sections?: string[] };

export function OfferDetailDialog({
  item,
  signedIn,
  onClose,
  onRequested,
}: {
  item: BrowseItem | null;
  signedIn: boolean;
  onClose: () => void;
  onRequested: () => void;
}) {
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {item && <OfferDetail key={item.offer.id} item={item} signedIn={signedIn} onRequested={onRequested} />}
      </DialogContent>
    </Dialog>
  );
}

function OfferDetail({ item, signedIn, onRequested }: { item: BrowseItem; signedIn: boolean; onRequested: () => void }) {
  const { offer, product, facility } = item;
  const attrs = (product.attributes ?? {}) as Attributes;
  const [amount, setAmount] = useState(String(offer.quantity));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function request(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.requestOffer(offer.id, Number(amount));
      setDone(true);
      onRequested();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{product.name}</DialogTitle>
        <DialogDescription>{attrs.route?.join(" · ") ?? product.base_unit}</DialogDescription>
      </DialogHeader>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Available</dt>
        <dd className="font-medium">{qty(offer.quantity, product.base_unit)}</dd>
        <dt className="text-muted-foreground">Expiry</dt>
        <dd>{offer.expiry_date ? `${formatDate(offer.expiry_date)}${expiresSoon(offer.expiry_date) ? ` (${expiryText(offer.expiry_date)})` : ""}` : "–"}</dd>
        {offer.batch_no && (<><dt className="text-muted-foreground">Batch</dt><dd>{offer.batch_no}</dd></>)}
        <dt className="text-muted-foreground">From</dt>
        <dd>
          {facility.name}
          <span className="text-muted-foreground"> · {ownerTypeLabel[facility.owner_type]}{km(item.distance_km) ? ` · ${km(item.distance_km)}` : ""}</span>
        </dd>
      </dl>

      {done ? (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          Request sent to {facility.name}. You&apos;ll see their answer under <strong>For you</strong> on the start page.
        </p>
      ) : signedIn ? (
        <form onSubmit={request} className="grid gap-2">
          <label className="grid gap-1 text-sm">
            How much do you need?
            <span className="flex items-center gap-2">
              <Input type="number" min={1} max={offer.quantity} required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-32" />
              <span className="text-muted-foreground">{product.base_unit}</span>
            </span>
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy} className="justify-self-start bg-emerald-800 text-white hover:bg-emerald-900">
            {busy ? "Sending…" : "Request"}
          </Button>
        </form>
      ) : (
        <Link href="/login" className={cn(buttonVariants(), "justify-self-start bg-emerald-800 text-white hover:bg-emerald-900")}>
          Log in to request
        </Link>
      )}

      {(attrs.indications?.length || attrs.eml_sections?.length) && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">About this medicine</summary>
          <div className="mt-2 grid gap-2">
            {attrs.eml_sections?.length ? <p><span className="text-muted-foreground">WHO EML section:</span> {attrs.eml_sections.join("; ")}</p> : null}
            {attrs.indications?.length ? <p><span className="text-muted-foreground">Used for:</span> {attrs.indications.join(", ")}</p> : null}
            {attrs.notes && <p className="text-muted-foreground">{attrs.notes}</p>}
          </div>
        </details>
      )}
    </>
  );
}
