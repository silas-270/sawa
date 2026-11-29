"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/states";
import { Input } from "@/components/ui/input";
import { ProductCombobox } from "@/components/product-combobox";
import { NeedIcon, primary, sheetAction, SurplusIcon, UrgencyIcon } from "@/components/listing-ui";
import { cn } from "@/lib/utils";
import { api } from "@/lib/sawa/client";
import { errorMessage, notifyDataChanged } from "@/lib/sawa/hooks";
import { urgencyLabel } from "@/lib/sawa/format";
import type { Product, Urgency } from "@/lib/sawa/api";

export type Mode = "offer" | "demand";
const toggle =
  "flex flex-1 items-center justify-center gap-2 rounded-xl border-2 bg-card px-3 py-2.5 text-sm font-medium transition-colors hover:bg-(--paper-deep) aria-pressed:border-(--brand) aria-pressed:bg-(--brand-tint) aria-pressed:text-(--brand-ink) focus-visible:ring-2 focus-visible:ring-ring outline-none";

export function NewListingForm({ onCreated, initialMode = "offer", initialQuantity = "", initialExpiry = "", initialProduct = null }: {
  onCreated: () => void;
  initialMode?: Mode;
  initialQuantity?: string;
  initialExpiry?: string;
  initialProduct?: Product | null;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [quantity, setQuantity] = useState(initialQuantity);
  const [expiry, setExpiry] = useState(initialExpiry);
  const [batch, setBatch] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("medium");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ matches: number; mode: Mode } | null>(null);
  const [formKey, setFormKey] = useState(0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!product) return setError("Pick a medicine from the list.");
    setBusy(true);
    setError(null);
    try {
      const n = Number(quantity);
      const created =
        mode === "offer"
          ? await api.createOffer({ product_id: product.id, quantity: n, expiry_date: expiry || null, batch_no: batch || null })
          : await api.createDemand({ product_id: product.id, quantity: n, urgency });
      const feed = await api.getFeed(100);
      const matches = feed.filter((f) => (mode === "offer" ? f.offer.id : f.demand.id) === created.id).length;
      setResult({ matches, mode });
      setProduct(null);
      setFormKey((k) => k + 1);
      setQuantity("");
      setExpiry("");
      setBatch("");
      onCreated();
      notifyDataChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">

      <div className="flex gap-2" role="group" aria-label="Listing type">
        <button type="button" className={toggle} aria-pressed={mode === "offer"} onClick={() => { setMode("offer"); setResult(null); }}>
          <SurplusIcon className="size-4" /> Offer
        </button>
        <button type="button" className={toggle} aria-pressed={mode === "demand"} onClick={() => { setMode("demand"); setResult(null); }}>
          <NeedIcon className="size-4" /> Request
        </button>
      </div>

      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-1.5 text-sm font-medium">
          <span>Medicine</span>
          <ProductCombobox key={formKey} value={product} onChange={setProduct} />
        </div>

        <label className="grid gap-1.5 text-sm font-medium">
          Quantity
          <span className="flex items-center gap-2">
            <Input type="number" inputMode="numeric" min={1} required value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-36 font-semibold tabular-nums" />
            <span className="font-normal text-muted-foreground">{product?.base_unit ?? "units"}</span>
          </span>
        </label>

        {mode === "offer" ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 text-sm font-medium">
              Expiry date
              <Input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              <span>Batch <span className="font-normal text-muted-foreground">(optional)</span></span>
              <Input value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="e.g. AB-1234" />
            </label>
          </div>
        ) : (
          <fieldset className="grid gap-1.5 text-sm font-medium">
            <legend>How urgent?</legend>
            <div className="mt-1 flex gap-2">
              {(["low", "medium", "high"] as Urgency[]).map((u) => (
                <button key={u} type="button" className={toggle} aria-pressed={urgency === u} onClick={() => setUrgency(u)}>
                  <UrgencyIcon urgency={u} /> {urgencyLabel[u]}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy} className={cn(primary, sheetAction)}>
          {busy ? <><Spinner /> Saving…</> : mode === "offer" ? "Submit offer" : "Submit request"}
        </Button>
      </form>

      {result && (
        <p role="status" className="rounded-lg bg-(--brand-tint) p-3 text-sm text-(--brand-ink)">
          Saved.{" "}
          {result.matches > 0 ? (
            <>
              We found <strong>{result.matches} matching {result.matches === 1 ? "clinic" : "clinics"}</strong> – close this window to see them and reach out.
            </>
          ) : (
            <>No match yet – we&apos;ll show it under your listing as soon as a clinic {result.mode === "offer" ? "needs" : "offers"} it.</>
          )}
        </p>
      )}
    </div>
  );
}
