"use client";

import { useState } from "react";
import { CaretRightIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { api } from "@/lib/sawa/client";
import { errorMessage, notifyDataChanged, useDataVersion, useLoader } from "@/lib/sawa/hooks";
import { formatDate, qty } from "@/lib/sawa/format";
import type { InboxItem } from "@/lib/sawa/api";

/** Conversations with other clinics ("reach out" requests). Hidden when empty. */
export function Messages() {
  const [key, setKey] = useState(0);
  const version = useDataVersion();
  const inbox = useLoader(() => api.getInbox(), [key, version]);
  const reload = () => { setKey((k) => k + 1); notifyDataChanged(); };

  if (inbox.loading && !inbox.data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (inbox.error) return <p role="alert" className="text-sm text-destructive">{inbox.error}</p>;
  const { received, sent, active, history } = inbox.data!;
  if (!received.length && !sent.length && !active.length && !history.length) return null;

  return (
    <section id="messages" aria-labelledby="messages-title" className="grid scroll-mt-6 gap-6">
      <h2 id="messages-title" className="text-xl font-semibold tracking-tight">Messages</h2>
      <Section title="Received" hint="Clinics that reached out to you" items={received} onChange={reload} />
      <Section title="In progress" hint="Accepted – arrange the hand-over" items={active} onChange={reload} />
      <Section title="Sent" hint="Waiting for an answer" items={sent} onChange={reload} />
      {history.length > 0 && (
        <details className="rounded-xl border bg-card p-4">
          <summary className="cursor-pointer text-sm font-medium">History ({history.length})</summary>
          <div className="mt-3 grid gap-2">
            {history.map((m) => <Conversation key={m.id} m={m} onChange={reload} />)}
          </div>
        </details>
      )}
    </section>
  );
}

function Section({ title, hint, items, onChange }: { title: string; hint: string; items: InboxItem[]; onChange: () => void }) {
  if (!items.length) return null;
  return (
    <section className="grid gap-2" aria-label={title}>
      <h3 className="text-base font-semibold">
        {title} <span className="text-muted-foreground">({items.length})</span>
        <span className="ml-2 text-sm font-normal text-muted-foreground">{hint}</span>
      </h3>
      {items.map((m) => <Conversation key={m.id} m={m} onChange={onChange} />)}
    </section>
  );
}

const statusLabel: Record<InboxItem["status"], string> = {
  proposed: "Waiting for answer",
  accepted: "Accepted",
  completed: "Handed over",
  rejected: "Declined",
  cancelled: "Cancelled",
};

function Conversation({ m, onChange }: { m: InboxItem; onChange: () => void }) {
  const canRespond = m.status === "proposed" && !m.sentByMe;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try { await fn(); onChange(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  const amount = `${qty(m.quantity, m.product.base_unit)} ${m.product.name}`;
  const headline = m.sentByMe
    ? m.role === "recipient" ? <>You asked <strong>{m.partner.name}</strong> for {amount}</> : <>You offered {amount} to <strong>{m.partner.name}</strong></>
    : m.role === "donor" ? <><strong>{m.partner.name}</strong> asks you for {amount}</> : <><strong>{m.partner.name}</strong> offers you {amount}</>;
  const mailto = m.partner.contact_mail
    ? `mailto:${m.partner.contact_mail}?subject=${encodeURIComponent(`Sawa: ${amount}`)}`
    : null;

  return (
    <article className={`rounded-xl border bg-card ${canRespond ? "border-emerald-300" : ""}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full flex-wrap items-center justify-between gap-2 p-4 text-left"
      >
        <span className="flex items-center gap-2 text-sm">
          <CaretRightIcon weight="duotone" aria-hidden="true" className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} />
          <span>{headline}</span>
        </span>
        <Badge className={canRespond || m.status === "accepted" ? "bg-emerald-100 text-emerald-950" : "bg-muted text-muted-foreground"}>
          {canRespond ? "New" : statusLabel[m.status]}
        </Badge>
      </button>

      {open && (
        <div className="grid gap-3 border-t px-4 pt-3 pb-4">
          {m.message ? (
            <blockquote className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
              <span className="block text-xs text-muted-foreground">
                {m.sentByMe ? "Your message" : `Message from ${m.partner.name}`} · {formatDate(m.created_at.slice(0, 10))}
              </span>
              {m.message}
            </blockquote>
          ) : (
            <p className="text-sm text-muted-foreground">No message.</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {canRespond && (
              <>
                <Button disabled={busy} className="bg-emerald-800 text-white hover:bg-emerald-900" onClick={() => run(() => api.acceptMatch(m.id))}>Accept</Button>
                <Button disabled={busy} variant="outline" onClick={() => run(() => api.rejectMatch(m.id))}>Decline</Button>
              </>
            )}
            {m.status === "accepted" && m.role === "recipient" && (
              <Button disabled={busy} className="bg-emerald-800 text-white hover:bg-emerald-900" onClick={() => run(() => api.completeMatch(m.id))}>
                Confirm receipt
              </Button>
            )}
            {mailto && (
              <a href={mailto} className={buttonVariants({ variant: "outline" })}>
                <EnvelopeSimpleIcon weight="duotone" aria-hidden="true" /> Email {m.partner.name}
              </a>
            )}
            {m.status === "accepted" && (
              <Button disabled={busy} variant="ghost" onClick={() => run(() => api.cancelMatch(m.id))}>Cancel</Button>
            )}
            {m.status === "proposed" && m.sentByMe && (
              <Button disabled={busy} variant="ghost" onClick={() => run(() => api.cancelMatch(m.id))}>Withdraw</Button>
            )}
          </div>

          {m.status === "accepted" && m.role === "donor" && (
            <p className="text-xs text-muted-foreground">Arrange the hand-over by email – {m.partner.name} confirms receipt here.</p>
          )}
          {m.status === "proposed" && m.sentByMe && (
            <p className="text-xs text-muted-foreground">You can email them once they accept.</p>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      )}
    </article>
  );
}
