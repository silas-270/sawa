"use client";

import { useState } from "react";
import { CalendarBlank, CaretDown, ChatCircleDots, MapPin, Barcode } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AuthLinks } from "@/components/auth-links";
import { ReachOutForm } from "@/components/reach-out-form";
import { ClinicName } from "@/components/clinic-profile";
import { ClinicPhoto } from "@/components/clinic-photo";
import { BigQuantity, FormTile, primary, ProductName, sheetAction } from "@/components/listing-ui";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { expiresSoon, expiryText, formatDate, km, ownerTypeLabel } from "@/lib/sawa/format";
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
      <DialogContent className="gap-5 sm:max-w-md">
        {item && <OfferDetail key={item.offer.id} item={item} signedIn={signedIn} onRequested={onRequested} />}
      </DialogContent>
    </Dialog>
  );
}

function OfferDetail({ item, signedIn, onRequested }: { item: BrowseItem; signedIn: boolean; onRequested: () => void }) {
  const { offer, product, facility } = item;
  const attrs = (product.attributes ?? {}) as Attributes;
  const [contacting, setContacting] = useState(false);
  const soon = expiresSoon(offer.expiry_date);
  const distance = km(item.distance_km);
  const details = [attrs.strength, attrs.route?.join(" · ")].filter(Boolean).join(" · ");

  return (
    <>
      <DialogHeader className="flex-row items-center gap-3.5">
        <FormTile product={product} tone={soon ? "ochre" : "green"} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pr-8">
          <DialogTitle className="pr-0"><ProductName product={product} className="block truncate font-semibold" /></DialogTitle>
          <DialogDescription className="line-clamp-2 text-[13px]">{details || product.name}</DialogDescription>
        </div>
      </DialogHeader>

      {/* The numbers that matter: how much, until when – same language as the cards. */}
      <div className="grid gap-3 rounded-2xl bg-(--paper) p-4">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <BigQuantity kind="surplus" quantity={offer.quantity} unit={product.base_unit} />
          <span
            className={cn(
              "mb-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
              soon ? "bg-(--ochre-tint) text-(--ochre-ink)" : "bg-card text-(--ink-soft)",
            )}
          >
            <CalendarBlank weight="duotone" aria-hidden="true" className="size-4" />
            {offer.expiry_date ? (soon ? expiryText(offer.expiry_date) : `until ${formatDate(offer.expiry_date)}`) : "no expiry date"}
          </span>
        </div>
        {offer.batch_no && (
          <p className="flex items-center gap-1.5 border-t border-(--rule) pt-3 text-xs text-muted-foreground">
            <Barcode weight="duotone" aria-hidden="true" className="size-4" /> Batch <span className="font-medium text-(--ink-soft) tabular-nums">{offer.batch_no}</span>
            {soon && offer.expiry_date && <span className="ml-auto tabular-nums">{formatDate(offer.expiry_date)}</span>}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        <ClinicPhoto name={facility.name} photo={facility.photo_url} size={44} shape="tile" />
        <div className="grid min-w-0 gap-0.5">
          <ClinicName facility={facility} className="truncate text-[15px]" />
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            {ownerTypeLabel[facility.owner_type]}
            {distance && <><span aria-hidden="true">·</span><MapPin weight="duotone" aria-hidden="true" className="size-3.5" />{distance}</>}
          </p>
        </div>
      </div>

      {!signedIn ? (
        <div className="grid gap-3 rounded-2xl border-2 border-dashed p-4 text-sm">
          <p className="text-(--ink-soft)">Log in or register your clinic to reach out to {facility.name}.</p>
          <AuthLinks next="/browse" />
        </div>
      ) : contacting ? (
        <div className="border-t pt-5">
          <ReachOutForm
            to={facility}
            intent="request"
            unit={product.base_unit}
            maxQty={offer.quantity}
            defaultQty={offer.quantity}
            onSend={async (q, msg) => { await api.requestOffer(offer.id, q, msg); onRequested(); }}
          />
        </div>
      ) : (
        <Button className={cn(primary, sheetAction)} onClick={() => setContacting(true)}>
          <ChatCircleDots weight="duotone" aria-hidden="true" className="size-5" /> Reach out
        </Button>
      )}

      {(attrs.indications?.length || attrs.eml_sections?.length) && (
        <details className="group rounded-xl text-sm">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-lg py-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            About this medicine
            <CaretDown weight="bold" aria-hidden="true" className="size-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <dl className="mt-2 grid gap-3 text-[13px]">
            {attrs.indications?.length ? <div><dt className="text-xs text-muted-foreground">Used for</dt><dd>{attrs.indications.join(", ")}</dd></div> : null}
            {attrs.eml_sections?.length ? <div><dt className="text-xs text-muted-foreground">WHO EML section</dt><dd>{attrs.eml_sections.join("; ")}</dd></div> : null}
            {attrs.notes && <div><dt className="text-xs text-muted-foreground">Notes</dt><dd className="text-(--ink-soft)">{attrs.notes}</dd></div>}
          </dl>
        </details>
      )}
    </>
  );
}
