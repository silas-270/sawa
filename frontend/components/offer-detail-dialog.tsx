"use client";

import { useState } from "react";
import { ChatText } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AuthLinks } from "@/components/auth-links";
import { ReachOutForm } from "@/components/reach-out-form";
import { ClinicName } from "@/components/clinic-profile";
import { primary } from "@/components/listing-ui";
import { api } from "@/lib/sawa/client";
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
  const [contacting, setContacting] = useState(false);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{product.name}</DialogTitle>
        <DialogDescription>{attrs.route?.join(" · ") ?? product.base_unit}</DialogDescription>
      </DialogHeader>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Available</dt>
        <dd className="font-medium tabular-nums">{qty(offer.quantity, product.base_unit)}</dd>
        <dt className="text-muted-foreground">Expiry</dt>
        <dd>{offer.expiry_date ? `${formatDate(offer.expiry_date)}${expiresSoon(offer.expiry_date) ? ` (${expiryText(offer.expiry_date)})` : ""}` : "–"}</dd>
        {offer.batch_no && (<><dt className="text-muted-foreground">Batch</dt><dd>{offer.batch_no}</dd></>)}
        <dt className="text-muted-foreground">From</dt>
        <dd>
          <ClinicName facility={facility} />
          <span className="text-muted-foreground"> · {ownerTypeLabel[facility.owner_type]}{km(item.distance_km) ? ` · ${km(item.distance_km)}` : ""}</span>
        </dd>
      </dl>

      {!signedIn ? (
        <div className="grid gap-2 border-t pt-4 text-sm">
          <p>Log in or register your clinic to reach out.</p>
          <AuthLinks next="/browse" />
        </div>
      ) : contacting ? (
        <div className="border-t pt-4">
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
        <Button className={`justify-self-start ${primary}`} onClick={() => setContacting(true)}>
          <ChatText weight="duotone" aria-hidden="true" /> Reach out
        </Button>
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
