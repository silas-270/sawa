"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/states";
import { ClinicName } from "@/components/clinic-profile";
import { primary, sheetAction } from "@/components/listing-ui";
import { cn } from "@/lib/utils";
import { errorMessage, notifyDataChanged } from "@/lib/sawa/hooks";
import type { PublicFacility } from "@/lib/sawa/api";
import { PaperPlaneTilt } from "@phosphor-icons/react";

export const textareaClass =
  "min-h-24 w-full rounded-lg border border-input bg-transparent px-3 py-2.5 text-base outline-none sm:min-h-20 sm:px-2.5 sm:py-2 sm:text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * "Reach out" form: quantity + short message → onSend.
 * Used from the offer detail (request an offer) and from Listings (contact a matching clinic).
 */
export function ReachOutForm({
  to,
  intent,
  unit,
  maxQty,
  defaultQty,
  onSend,
}: {
  to: PublicFacility;
  intent: "request" | "offer";
  unit: string;
  maxQty: number;
  defaultQty: number;
  onSend: (quantity: number, message: string) => Promise<unknown>;
}) {
  const [amount, setAmount] = useState(String(defaultQty));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSend(Number(amount), message);
      setSent(true);
      notifyDataChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className="rounded-lg bg-(--brand-tint) p-3 text-sm text-(--brand-ink)">
        Message sent to <ClinicName facility={to} />. You&apos;ll find the conversation and their answer under{" "}
        <Link href="/listings" className="font-medium underline underline-offset-2">My listings</Link>.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <label className="grid gap-1.5 text-sm font-medium">
        {intent === "request" ? "How much do you need?" : "How much can you give?"}
        <span className="flex items-center gap-2">
          <Input type="number" inputMode="numeric" min={1} max={maxQty} required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-32 font-semibold tabular-nums" />
          <span className="font-normal text-muted-foreground tabular-nums">{unit} · max {maxQty.toLocaleString("en")}</span>
        </span>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        Message to {to.name}
        <textarea
          className={textareaClass}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={intent === "request" ? "e.g. We could pick it up on Thursday – we have a cooler box." : "e.g. We can deliver on Monday, batch expires in March."}
        />
      </label>
      <p className="text-xs text-muted-foreground"><ClinicName facility={to} /> sees this message and can email you. Everything after that happens by email.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy} className={cn(primary, sheetAction)}>
        {busy ? <><Spinner /> Sending…</> : <><PaperPlaneTilt weight="duotone" aria-hidden="true" /> Send</>}
      </Button>
    </form>
  );
}
