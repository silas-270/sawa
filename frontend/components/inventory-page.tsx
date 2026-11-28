"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { PillIcon, ShieldWarningIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { maxStockCardBytes, stockCardImageTypes, type StockCardTranscription } from "@/lib/stock-card";
import "./inventory-page.css";

const cell = "border border-border px-2 py-2 align-top";
const numberCell = `${cell} text-right tabular-nums`;

function Transcription({ card }: { card: StockCardTranscription }) {
  const currentStock = card.rows.findLast((row) => row.stock !== null)?.stock ?? card.carriedForwardStock;
  const stockLabel = card.rows.at(-1)?.stock === null ? "Last recorded stock" : "Current stock";

  return (
    <section className="inventory-outline inventory-outline-panel min-w-0 bg-card p-4 sm:p-5" aria-label="Stock card transcription">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere]">{card.description ?? "Stock card transcription"}</h2>
          {card.code && <p className="mt-1 font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">{card.code}</p>}
        </div>
        <dl className="flex flex-wrap gap-2 text-sm">
          {currentStock !== null && (
            <div className="inventory-outline inventory-outline-chip bg-emerald-50 px-3 py-1.5 text-emerald-950">
              <dt className="sr-only">{stockLabel}</dt>
              <dd className="flex items-center gap-2 font-semibold tabular-nums">
                <PillIcon weight="duotone" aria-hidden="true" className="size-5 text-emerald-700" />
                {currentStock}
              </dd>
            </div>
          )}
          {card.warningLevel !== null && (
            <div className="inventory-outline inventory-outline-chip bg-amber-50 px-3 py-1.5 text-amber-950">
              <dt className="sr-only">Warning level</dt>
              <dd className="flex items-center gap-2 font-semibold tabular-nums">
                <ShieldWarningIcon weight="duotone" aria-hidden="true" className="size-5 text-amber-700" />
                {card.warningLevel}
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[29rem] table-fixed border-collapse text-sm">
          <caption className="sr-only">Stock card movements</caption>
          <colgroup>
            <col className="w-[20%]" />
            <col className="w-[29%]" />
            <col className="w-[9%]" />
            <col className="w-[9%]" />
            <col className="w-[10%]" />
            <col className="w-[23%]" />
          </colgroup>
          <thead className="bg-muted text-center text-xs uppercase">
            <tr>
              <th scope="col" className={cell}>Date</th>
              <th scope="col" className={cell}>Origin / Destination <span className="block font-normal normal-case">Reference document</span></th>
              <th scope="col" className={cell}>In</th>
              <th scope="col" className={cell}>Out</th>
              <th scope="col" className={cell}>Stock</th>
              <th scope="col" className={cell}>Expiry dates</th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-muted/60">
              <th scope="row" colSpan={4} className={`${cell} text-left text-xs font-medium uppercase`}>Stock transferred from previous card</th>
              <td className={numberCell}>{card.carriedForwardStock}</td>
              <td className={cell}>{card.carriedForwardExpiryDates.join(", ")}</td>
            </tr>
            {card.rows.map((row) => (
              <tr key={row.sourceRow}>
                <td className={`${cell} whitespace-nowrap tabular-nums`} title={row.date.raw ?? undefined}>{row.date.iso ?? row.date.raw}</td>
                <td className={`${cell} whitespace-pre-wrap [overflow-wrap:anywhere]`}>{row.originDestinationReference}</td>
                <td className={numberCell}>{row.quantityIn}</td>
                <td className={numberCell}>{row.quantityOut}</td>
                <td className={numberCell}>{row.stock}</td>
                <td className={`${cell} tabular-nums`}>{row.expiryDates.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {card.reviewFlags.length > 0 && (
        <div className="inventory-outline mt-4 bg-amber-50 p-3 text-sm text-amber-950">
          <h3 className="font-medium">Check against the scan</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {card.reviewFlags.map((flag, index) => (
              <li key={index}>{flag.sourceRow === null ? "" : `Row ${flag.sourceRow} · `}{flag.message}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}


async function prepareImage(file: File): Promise<File | Blob> {
  if (file.size <= 1.5 * 1024 * 1024) return file;

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;

    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const compressed = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.94));
    return compressed && compressed.size < file.size ? compressed : file;
  } finally {
    bitmap.close();
  }
}

export function InventoryPage() {
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const [card, setCard] = useState<StockCardTranscription | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || request.current) return;

    if (!stockCardImageTypes.some((type) => type === file.type) || file.size > maxStockCardBytes) {
      setError("Choose a PNG, JPEG, or WebP image up to 10 MB.");
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    setCard(null);
    setPreview({ url: URL.createObjectURL(file), name: file.name });

    try {
      const form = new FormData();
      const image = await prepareImage(file).catch(() => file);
      form.append("image", image);
      const response = await fetch("/api/stock-cards/transcribe", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        setError(data?.error ?? "The card couldn't be transcribed. Try again.");
        return;
      }
      setCard(data as StockCardTranscription);
    } catch {
      if (!controller.signal.aborted) setError("The card couldn't be transcribed. Try again.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Inventory</h1>
        <input ref={input} type="file" accept={stockCardImageTypes.join(",")} onChange={upload} hidden />
        <Button
          type="button"
          size="lg"
          disabled={pending}
          onClick={() => input.current?.click()}
          className="inventory-outline bg-emerald-800 text-white [--inventory-outline-color:var(--color-emerald-950)] hover:bg-emerald-900"
        >
          <UploadSimpleIcon weight="duotone" aria-hidden="true" /> {pending ? "Transcribing…" : "Upload stock card"}
        </Button>
      </header>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {preview && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <figure className="inventory-outline inventory-outline-panel min-w-0 overflow-hidden bg-card">
            <Image
              src={preview.url}
              alt={`Uploaded stock card: ${preview.name}`}
              width={1200}
              height={1600}
              className="h-auto w-full"
              unoptimized
            />
          </figure>
          {pending && <p role="status" className="inventory-outline inventory-outline-panel bg-card p-5 text-sm text-muted-foreground">Reading the stock card…</p>}
          {card && <Transcription card={card} />}
        </div>
      )}
    </div>
  );
}
