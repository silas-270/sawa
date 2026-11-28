"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductCombobox } from "@/components/product-combobox";
import { api } from "@/lib/sawa/client";
import { errorMessage, notifyDataChanged } from "@/lib/sawa/hooks";
import { urgencyLabel } from "@/lib/sawa/format";
import type { Product, Urgency } from "@/lib/sawa/api";

type Mode = "offer" | "demand";
const toggle =
  "flex-1 rounded-lg border px-3 py-2 text-sm font-medium aria-pressed:border-emerald-700 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-950";

export function NewListingForm({ onCreated }: { onCreated: () => void }) {
  const [mode, setMode] = useState<Mode>("offer");
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState("");
  const [expiry, setExpiry] = useState("");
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
    <section aria-labelledby="new-listing" className="grid gap-4 rounded-xl border bg-card p-5">
      <h2 id="new-listing" className="text-lg font-semibold">New listing</h2>

      <div className="flex gap-2" role="group" aria-label="Listing type">
        <button type="button" className={toggle} aria-pressed={mode === "offer"} onClick={() => { setMode("offer"); setResult(null); }}>
          I have surplus
        </button>
        <button type="button" className={toggle} aria-pressed={mode === "demand"} onClick={() => { setMode("demand"); setResult(null); }}>
          I need
        </button>
      </div>

      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-1 text-sm">
          <span>Medicine</span>
          <ProductCombobox key={formKey} value={product} onChange={setProduct} />
        </div>

        <label className="grid gap-1 text-sm">
          Quantity
          <span className="flex items-center gap-2">
            <Input type="number" min={1} required value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-36" />
            <span className="text-muted-foreground">{product?.base_unit ?? "units"}</span>
          </span>
        </label>

        {mode === "offer" ? (
          <div className="flex flex-wrap gap-4">
            <label className="grid gap-1 text-sm">
              Expiry date
              <Input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="w-44" />
            </label>
            <label className="grid gap-1 text-sm">
              Batch (optional)
              <Input value={batch} onChange={(e) => setBatch(e.target.value)} className="w-40" />
            </label>
          </div>
        ) : (
          <fieldset className="grid gap-1 text-sm">
            <legend>How urgent?</legend>
            <div className="mt-1 flex gap-2">
              {(["low", "medium", "high"] as Urgency[]).map((u) => (
                <button key={u} type="button" className={toggle} aria-pressed={urgency === u} onClick={() => setUrgency(u)}>
                  {urgencyLabel[u]}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy} className="justify-self-start bg-emerald-800 text-white hover:bg-emerald-900">
          {busy ? "Saving…" : mode === "offer" ? "Offer surplus" : "Post need"}
        </Button>
      </form>

      {result && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          Saved.{" "}
          {result.matches > 0 ? (
            <>
              We found <strong>{result.matches} matching {result.matches === 1 ? "clinic" : "clinics"}</strong>.{" "}
              <Link href="/" className="underline underline-offset-2">See matches</Link>
            </>
          ) : (
            <>No match yet – we&apos;ll show it on the start page as soon as a clinic {result.mode === "offer" ? "needs" : "offers"} it.</>
          )}
        </p>
      )}
    </section>
  );
}
