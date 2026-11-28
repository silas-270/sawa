"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { CameraIcon, CaretDownIcon, ClockIcon, LightbulbFilamentIcon, PillIcon, ShieldWarningIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { StockCardCamera } from "@/components/stock-card-camera";
import { StockCardPdfThumbnail } from "@/components/stock-card-pdf-thumbnail";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { primary } from "@/components/listing-ui";
import { maxStockCardBytes, stockCardFileTypes, stockCardPdfType, stockCardSchema, type StockCardTranscription } from "@/lib/stock-card";
import { editStockCardQuantity, type BalancedStockCard, type StockAdjustment } from "@/lib/stock-card-balance";
import { z } from "zod";

const cell = "border border-border px-2 py-2 align-top";
const editableCell = "border border-border align-top";
const cellEditor = "block min-h-9 w-full min-w-0 bg-transparent px-1.5 py-2 leading-5 focus-visible:bg-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
type MovementRow = StockCardTranscription["rows"][number];

const adjustmentStyle = {
  scan: { color: "bg-amber-100 dark:bg-amber-900/40", label: "Adjusted to match the scanned stock balance" },
  edit: { color: "bg-sky-100 dark:bg-sky-900/40", label: "Recalculated after an edit" },
};

function QuantityCell({ label, value, adjustment, nonNegative, onChange }: {
  label: string;
  value: number | null;
  adjustment?: StockAdjustment;
  nonNegative?: boolean;
  onChange: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const highlight = adjustment && adjustmentStyle[adjustment];
  const descriptionId = useId();
  return (
    <td className={`${editableCell} ${highlight?.color ?? ""}`}>
      <input
        aria-label={label}
        type="number"
        inputMode="decimal"
        step="any"
        min={nonNegative ? 0 : undefined}
        value={draft ?? value ?? ""}
        title={highlight?.label}
        aria-describedby={highlight ? descriptionId : undefined}
        onChange={({ currentTarget }) => setDraft(currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className={`${cellEditor} appearance-none text-right tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
        onBlur={({ currentTarget }) => {
          setDraft(null);
          if (draft === null || !currentTarget.validity.valid) return;
          const next = currentTarget.valueAsNumber;
          onChange(Number.isFinite(next) ? next : null);
        }}
      />
      {highlight && <span id={descriptionId} className="sr-only">{highlight.label}</span>}
    </td>
  );
}

function ExpiryCell({ label, dates, onChange }: {
  label: string;
  dates: string[];
  onChange: (dates: string[]) => void;
}) {
  return (
    <td className={editableCell}>
      <textarea
        aria-label={label}
        rows={1}
        defaultValue={dates.join(", ")}
        className={`${cellEditor} field-sizing-content resize-y tabular-nums`}
        onBlur={({ currentTarget }) => {
          const values = currentTarget.value.split(/[,\n]/).map((value) => value.trim()).filter(Boolean);
          currentTarget.value = values.join(", ");
          onChange(values);
        }}
      />
    </td>
  );
}

type EditTranscription = (update: (current: BalancedStockCard) => BalancedStockCard) => void;

function Transcription({ transcription, onEdit }: { transcription: BalancedStockCard; onEdit: EditTranscription }) {
  const { card, adjustments } = transcription;

  function updateCard(update: (current: StockCardTranscription) => StockCardTranscription) {
    onEdit((current) => ({ ...current, card: update(current.card) }));
  }

  function updateRow(sourceRow: number, changes: Partial<MovementRow>) {
    updateCard((current) => ({
      ...current,
      rows: current.rows.map((row) => row.sourceRow === sourceRow ? { ...row, ...changes } : row),
    }));
  }

  const rows = card.rows;
  const activeAdjustments = new Set(Object.values(adjustments).flatMap((marks) => Object.values(marks ?? {})));
  const currentStock = rows.findLast((row) => row.stock !== null)?.stock ?? card.carriedForwardStock;
  const stockLabel = rows.at(-1)?.stock === null ? "Last recorded stock" : "Current stock";

  return (
    <section className="card-surface min-w-0 p-4 sm:p-5" aria-label="Stock card transcription">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere]">{card.description ?? "Stock card transcription"}</h2>
          {card.code && <p className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">{card.code}</p>}
        </div>
        <dl className="flex flex-wrap gap-2 text-sm">
          {currentStock !== null && (
            <div className="rounded-full bg-(--brand-tint) px-3 py-1.5 text-(--brand-ink)">
              <dt className="sr-only">{stockLabel}</dt>
              <dd className="flex items-center gap-2 font-semibold tabular-nums">
                <PillIcon weight="duotone" aria-hidden="true" className="size-5 text-(--brand)" />
                {currentStock}
              </dd>
            </div>
          )}
          {card.warningLevel !== null && (
            <div className="rounded-full bg-(--ochre-tint) px-3 py-1.5 text-(--ochre-ink)">
              <dt className="sr-only">Warning level</dt>
              <dd className="flex items-center gap-2 font-semibold tabular-nums">
                <ShieldWarningIcon weight="duotone" aria-hidden="true" className="size-5 text-(--ochre)" />
                {card.warningLevel}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {activeAdjustments.size > 0 && (
        <div className="mb-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
          {(["scan", "edit"] as const).filter((origin) => activeAdjustments.has(origin)).map((origin) => (
            <span key={origin} className={`rounded px-1.5 py-0.5 ${adjustmentStyle[origin].color}`}>{adjustmentStyle[origin].label}</span>
          ))}
        </div>
      )}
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
              <QuantityCell label="Carried-forward stock" value={card.carriedForwardStock} onChange={(stock) => onEdit((current) => editStockCardQuantity(current, null, "stock", stock))} />
              <ExpiryCell label="Carried-forward expiry dates" dates={card.carriedForwardExpiryDates} onChange={(dates) => updateCard((current) => ({ ...current, carriedForwardExpiryDates: dates }))} />
            </tr>
            {rows.map((row) => (
              <tr key={row.sourceRow}>
                <td className={editableCell}>
                  <input
                    aria-label={`Date, row ${row.sourceRow}`}
                    value={row.date.iso ?? row.date.raw ?? ""}
                    title={row.date.raw ?? undefined}
                    className={`${cellEditor} tabular-nums`}
                    onChange={({ currentTarget }) => updateRow(row.sourceRow, { date: { raw: currentTarget.value || null, iso: null } })}
                  />
                </td>
                <td className={editableCell}>
                  <textarea
                    aria-label={`Origin or destination and reference, row ${row.sourceRow}`}
                    rows={1}
                    value={row.originDestinationReference ?? ""}
                    className={`${cellEditor} field-sizing-content resize-y`}
                    onChange={({ currentTarget }) => updateRow(row.sourceRow, { originDestinationReference: currentTarget.value || null })}
                  />
                </td>
                <QuantityCell label={`In, row ${row.sourceRow}`} value={row.quantityIn} adjustment={adjustments[row.sourceRow]?.quantityIn} nonNegative onChange={(value) => onEdit((current) => editStockCardQuantity(current, row.sourceRow, "quantityIn", value))} />
                <QuantityCell label={`Out, row ${row.sourceRow}`} value={row.quantityOut} adjustment={adjustments[row.sourceRow]?.quantityOut} nonNegative onChange={(value) => onEdit((current) => editStockCardQuantity(current, row.sourceRow, "quantityOut", value))} />
                <QuantityCell label={`Stock, row ${row.sourceRow}`} value={row.stock} adjustment={adjustments[row.sourceRow]?.stock} onChange={(value) => onEdit((current) => editStockCardQuantity(current, row.sourceRow, "stock", value))} />
                <ExpiryCell label={`Expiry dates, row ${row.sourceRow}`} dates={row.expiryDates} onChange={(expiryDates) => updateRow(row.sourceRow, { expiryDates })} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {card.reviewFlags.length > 0 && (
        <details className="group mt-4 rounded-xl bg-(--ochre-tint) text-sm text-(--ochre-ink)">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl p-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current [&::-webkit-details-marker]:hidden">
            <LightbulbFilamentIcon weight="duotone" aria-hidden="true" className="size-5 shrink-0" />
            Check against the scan
            <CaretDownIcon weight="duotone" aria-hidden="true" className="ml-auto size-4 shrink-0 group-open:rotate-180" />
          </summary>
          <ul className="list-disc space-y-1 px-4 pb-3 pl-8">
            {card.reviewFlags.map((flag, index) => (
              <li key={index}>{flag.sourceRow === null ? "" : `Row ${flag.sourceRow} · `}{flag.message}</li>
            ))}
          </ul>
        </details>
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

type ScanStatus =
  | { status: "queued" | "processing" }
  | { status: "complete"; transcription: BalancedStockCard }
  | { status: "failed"; error: string };

type DocumentInput = { name: string; source: "upload" | "camera"; files: File[]; scannedAt?: number };
type ScanDocument = {
  id: string;
  name: string;
  source: DocumentInput["source"];
  scannedAt: number;
  pages: { file: File; url: string }[];
};
type Scan = ScanDocument & ScanStatus;
const transcriptionError = "The card couldn't be transcribed. Try again.";
const savedScanSchema = z.object({
  id: z.string().uuid(),
  scanned_at: z.string(),
  source: z.enum(["upload", "camera"]),
  transcription: stockCardSchema,
  adjustments: z.record(z.string(), z.record(z.enum(["quantityIn", "quantityOut", "stock"]), z.enum(["scan", "edit"]))),
});

export function InventoryPage() {
  const input = useRef<HTMLInputElement>(null);
  const nextScanId = useRef(0);
  const cameraPages = useRef<Blob[]>([]);
  const cameraScannedAt = useRef<number | undefined>(undefined);
  const queue = useRef<ScanDocument[]>([]);
  const processing = useRef<AbortController | null>(null);
  const previewUrls = useRef(new Set<string>());
  const editSaves = useRef(new Map<string, Promise<void>>());
  const latestEdits = useRef(new Map<string, BalancedStockCard>());
  const [scans, setScans] = useState<Scan[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/stock-cards", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load saved stock cards.");
        return savedScanSchema.array().parse(await response.json());
      })
      .then((saved) => {
        if (!active) return;
        setScans((current) => {
          const existing = new Set(current.map((scan) => scan.id));
          return [...current, ...saved.filter((scan) => !existing.has(scan.id)).map((scan): Scan => ({
            id: scan.id,
            name: scan.transcription.code || scan.transcription.description || "Stock card",
            source: scan.source,
            scannedAt: new Date(scan.scanned_at).getTime(),
            pages: [],
            status: "complete",
            transcription: { card: scan.transcription, adjustments: scan.adjustments },
          }))];
        });
      })
      .catch(() => { if (active) setError("Could not load saved stock cards."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const urls = previewUrls.current;
    const queuedScans = queue.current;
    return () => {
      processing.current?.abort();
      processing.current = null;
      queuedScans.length = 0;
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function updateScan(id: string, status: ScanStatus) {
    setScans((current) => current.map((scan) => scan.id === id ? {
      id: scan.id, name: scan.name, source: scan.source, scannedAt: scan.scannedAt, pages: scan.pages, ...status,
    } : scan));
  }

  async function processScans() {
    if (processing.current) return;
    const controller = new AbortController();
    processing.current = controller;

    try {
      while (!controller.signal.aborted) {
        const scan = queue.current.shift();
        if (!scan) break;
        updateScan(scan.id, { status: "processing" });

        try {
          const form = new FormData();
          form.append("scanId", scan.id);
          form.append("scannedAt", new Date(scan.scannedAt).toISOString());
          let size = 0;
          for (const { file } of scan.pages) {
            const content = file.type === stockCardPdfType ? file : await prepareImage(file).catch(() => file);
            if (controller.signal.aborted) break;
            size += content.size;
            form.append(scan.source === "camera" ? "page" : "file", content, file.name);
          }
          if (controller.signal.aborted) break;
          if (size > maxStockCardBytes) {
            updateScan(scan.id, { status: "failed", error: "This document is larger than 10 MB. Try smaller page images." });
            continue;
          }
          for (let attempt = 0; attempt < 2 && !controller.signal.aborted; attempt++) {
            try {
              const response = await fetch("/api/stock-cards/transcribe", {
                method: "POST",
                body: form,
                signal: controller.signal,
              });
              const data = await response.json().catch(() => null);
              if (controller.signal.aborted) break;

              const result = z.object({
                card: stockCardSchema,
                adjustments: savedScanSchema.shape.adjustments,
              }).safeParse(data);
              if (response.ok && result.success) {
                updateScan(scan.id, { status: "complete", transcription: result.data });
                break;
              }

              if (response.ok) console.error("Unexpected stock card response", result.error);
              if (attempt === 1) {
                updateScan(scan.id, {
                  status: "failed",
                  error: typeof data?.error === "string" ? data.error : transcriptionError,
                });
              }
            } catch (scanError) {
              if (controller.signal.aborted) break;
              console.error("Stock card request failed", scanError);
              if (attempt === 1) {
                updateScan(scan.id, { status: "failed", error: "Could not send this scan. Check your connection and retry." });
              }
            }
          }
        } catch (scanError) {
          if (!controller.signal.aborted) {
            console.error("Stock card request failed", scanError);
            updateScan(scan.id, { status: "failed", error: "Could not send this scan. Check your connection and retry." });
          }
        }
      }
    } finally {
      if (processing.current === controller) {
        processing.current = null;
        if (queue.current.length) void processScans();
      }
    }
  }

  function addDocuments(inputs: DocumentInput[]) {
    const documents = inputs.map(({ name, source, files, scannedAt }): ScanDocument => ({
      id: crypto.randomUUID(),
      name,
      source,
      scannedAt: scannedAt ?? Date.now(),
      pages: files.map((file) => {
        const url = URL.createObjectURL(file);
        previewUrls.current.add(url);
        return { file, url };
      }),
    }));
    setScans((current) => [...current, ...documents.map((document): Scan => ({ ...document, status: "queued" }))]);
    queue.current.push(...documents);
    void processScans();
  }

  function retryScan(scan: ScanDocument) {
    if (queue.current.some((item) => item.id === scan.id)) return;
    updateScan(scan.id, { status: "queued" });
    queue.current.push(scan);
    void processScans();
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;

    const valid = files.flatMap((file) => {
      if (file.size === 0 || file.size > maxStockCardBytes) return [];
      if (stockCardFileTypes.some((type) => type === file.type)) return [file];
      if (!file.type && /\.pdf$/i.test(file.name)) {
        return [new File([file], file.name, { type: stockCardPdfType })];
      }
      return [];
    });
    setError(valid.length < files.length ? "Some files were skipped. Choose PDF, PNG, JPEG, or WebP files up to 10 MB each." : "");
    if (valid.length) addDocuments(valid.map((file) => ({ name: file.name, source: "upload", files: [file] })));
  }

  function submitCameraDocument() {
    if (!cameraPages.current.length) return;
    const name = `Scan ${++nextScanId.current}`;
    const files = cameraPages.current.map((image, index) =>
      new File([image], `${name} - Page ${index + 1}.jpg`, { type: "image/jpeg" }),
    );
    const scannedAt = cameraScannedAt.current;
    cameraPages.current = [];
    cameraScannedAt.current = undefined;
    addDocuments([{ name, source: "camera", files, scannedAt }]);
  }

  function closeCamera() {
    submitCameraDocument();
    setCameraOpen(false);
  }

  function editScan(scan: Scan, update: (current: BalancedStockCard) => BalancedStockCard) {
    if (scan.status !== "complete") return;
    const transcription = update(latestEdits.current.get(scan.id) ?? scan.transcription);
    latestEdits.current.set(scan.id, transcription);
    setScans((current) => current.map((item) => item.id === scan.id ? { ...scan, transcription } : item));
    const previous = editSaves.current.get(scan.id) ?? Promise.resolve();
    const next = previous.catch(() => {}).then(async () => {
      const response = await fetch("/api/stock-cards", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: scan.id, transcription }),
      });
      if (!response.ok) throw new Error("Could not save stock card edits. Try editing the cell again.");
    });
    editSaves.current.set(scan.id, next);
    void next.catch((saveError) => setError(saveError.message));
  }

  const cameraAvailable = typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";

  return (
    <div className="grid min-w-0 gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-3xl font-semibold tracking-tight">Inventory</h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Photograph or upload paper stock cards, like the fiche de stock used in Médecins Sans Frontières field
            projects. Sawa reads every movement and recalculates the balance.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept={stockCardFileTypes.join(",")} multiple onChange={upload} hidden />
          <Button type="button" size="lg" variant="outline" onClick={() => input.current?.click()}>
            <UploadSimpleIcon weight="duotone" aria-hidden="true" /> Upload stock cards
          </Button>
          <Dialog open={cameraOpen} onOpenChange={(open) => {
            if (open && !cameraAvailable) {
              setError("Camera access is unavailable. Open Sawa over HTTPS or upload stock card images.");
              return;
            }
            if (open) {
              setError("");
              setCameraOpen(true);
            } else {
              closeCamera();
            }
          }}>
            <DialogTrigger render={<Button size="lg" className={primary} />}>
              <CameraIcon weight="duotone" aria-hidden="true" /> Scan stock cards
            </DialogTrigger>
            <DialogContent showCloseButton={false} className="inset-0 top-0 left-0 h-dvh w-full max-w-none translate-x-0 translate-y-0 overflow-clip rounded-none bg-black p-0 ring-0 sm:max-w-none data-open:zoom-in-100 data-closed:zoom-out-100">
              {cameraOpen && <StockCardCamera
                onCapture={(image) => {
                  cameraScannedAt.current ??= Date.now();
                  cameraPages.current.push(image);
                }}
                onNextDocument={submitCameraDocument}
                onDone={closeCamera}
              />}
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <p className="text-sm text-muted-foreground">Each uploaded file is one document. Upload a multipage document as a single PDF.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-4">
        {scans.toSorted((first, second) => second.scannedAt - first.scannedAt || second.id.localeCompare(first.id)).map((scan) => (
          <ScanCard
            key={scan.id}
            scan={scan}
            onRetry={() => retryScan(scan)}
            onEdit={(update) => editScan(scan, update)}
          />
        ))}
      </div>
    </div>
  );
}

const scanTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const scanStatusLabel = {
  queued: "Waiting to transcribe",
  processing: "Transcribing",
  failed: "Transcription failed",
};

function ScanCard({ scan, onRetry, onEdit }: { scan: Scan; onRetry: () => void; onEdit: EditTranscription }) {
  const firstPage = scan.pages[0];
  const card = scan.status === "complete" ? scan.transcription.card : null;
  const title = card?.code?.trim() || card?.description?.trim() || scan.name;
  const timestamp = new Date(scan.scannedAt);
  const timeLabel = (
    <time dateTime={timestamp.toISOString()} className="flex items-center gap-1.5">
      <ClockIcon weight="duotone" aria-hidden="true" className="size-3.5 shrink-0" />
      {scanTime.format(timestamp)}
    </time>
  );

  return (
    <Dialog>
      <DialogTrigger render={<button type="button" className="card-surface grid min-w-0 cursor-pointer overflow-hidden text-left transition-colors hover:border-(--brand)/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />}>
        <span className="relative block aspect-[4/3] overflow-hidden bg-muted">
          {!firstPage ? (
            <span className="flex size-full items-center justify-center text-(--brand)"><PillIcon weight="duotone" aria-hidden="true" className="size-12" /></span>
          ) : firstPage.file.type === stockCardPdfType ? (
            <StockCardPdfThumbnail file={firstPage.file} />
          ) : (
            <Image src={firstPage.url} alt="" fill sizes="224px" className="object-contain" unoptimized />
          )}
        </span>
        <span className="grid min-w-0 gap-1 p-3">
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <PillIcon weight="duotone" aria-hidden="true" className="size-4 shrink-0 text-(--brand)" />
            <span className="truncate">{title}</span>
          </span>
          <span className="text-xs text-muted-foreground">{timeLabel}</span>
          {scan.status !== "complete" && (
            <span className={scan.status === "failed" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
              {scanStatusLabel[scan.status]}
            </span>
          )}
        </span>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[min(72rem,calc(100%-2rem))] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-[min(72rem,calc(100%-2rem))] sm:p-6">
        <DialogHeader className="min-w-0 pr-9">
          <DialogTitle className="flex items-center gap-2 break-all">
            <PillIcon weight="duotone" aria-hidden="true" className="size-5 shrink-0 text-(--brand)" />
            {title}
          </DialogTitle>
          <DialogDescription>{timeLabel}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto">
          <div className={`grid min-w-0 items-start gap-4 ${scan.pages.length ? "md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]" : ""}`}>
            {scan.pages.length > 0 && <div className="grid min-w-0 gap-4">
              {scan.pages.map(({ file, url }, index) => (
                <figure key={url} className="min-w-0 overflow-hidden rounded-lg bg-muted">
                  {file.type === stockCardPdfType ? (
                    <>
                      <object data={url} type={stockCardPdfType} aria-label={`PDF preview: ${file.name}`} className="aspect-[3/4] w-full" />
                      <a href={url} target="_blank" rel="noreferrer" className="block px-3 py-2 text-sm font-medium underline">
                        Open PDF
                      </a>
                    </>
                  ) : (
                    <>
                      {scan.pages.length > 1 && <figcaption className="px-3 py-2 text-sm font-medium">Page {index + 1}</figcaption>}
                      <Image src={url} alt={`Stock card: ${file.name}`} width={1200} height={1600} className="h-auto w-full" unoptimized />
                    </>
                  )}
                </figure>
              ))}
            </div>}
            {scan.status === "complete" && <Transcription transcription={scan.transcription} onEdit={onEdit} />}
            {scan.status === "queued" && <p role="status" className="text-sm text-muted-foreground">Waiting to transcribe…</p>}
            {scan.status === "processing" && <p role="status" className="text-sm text-muted-foreground">Reading the stock card…</p>}
            {scan.status === "failed" && (
              <div className="grid justify-items-start gap-2">
                <p role="alert" className="text-sm text-destructive">{scan.error}</p>
                <Button type="button" size="sm" variant="outline" onClick={onRetry}>Retry</Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
