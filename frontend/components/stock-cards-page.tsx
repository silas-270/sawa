"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { CameraIcon, CaretDownIcon, ClipboardTextIcon, ClockIcon, DatabaseIcon, ChartLineDownIcon, LightbulbFilamentIcon, PencilSimpleIcon, PillIcon, PlusCircleIcon, ShieldWarningIcon, TableIcon, TrashIcon, UploadSimpleIcon, WarningIcon } from "@phosphor-icons/react";
import { StockCardCamera } from "@/components/stock-card-camera";
import { StockCardPdfThumbnail } from "@/components/stock-card-pdf-thumbnail";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton, Spinner } from "@/components/states";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { duotone, FormTile, NeedIcon, primary, SurplusIcon, type Tone } from "@/components/listing-ui";
import { MY_OFFERS_ANCHOR, MY_REQUESTS_ANCHOR } from "@/components/listings/anchors";
import { api } from "@/lib/sawa/client";
import { useDataVersion, useLoader } from "@/lib/sawa/hooks";
import Link from "next/link";
import { NewListingForm, type Mode } from "@/components/listings/new-listing-form";
import { ProductCombobox } from "@/components/product-combobox";
import type { Product } from "@/lib/sawa/api";
import { forecastStockCard, stockStatus, type StockLevel } from "@/lib/stock-card-forecast";
import { expiresSoon, formatDate } from "@/lib/sawa/format";
import { cn } from "@/lib/utils";
import { maxStockCardBytes, parseCardDate, stockCardFileTypes, withoutEmptyRows, stockCardPdfType, stockCardSchema, type StockCardTranscription } from "@/lib/stock-card";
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

function QuantityCell({ label, value, adjustment, nonNegative, live, onChange }: {
  label: string;
  value: number | null;
  adjustment?: StockAdjustment;
  nonNegative?: boolean;
  /** Apply every valid keystroke (In/Out), so the forecast follows as you type. */
  live?: boolean;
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
        onChange={({ currentTarget }) => {
          setDraft(currentTarget.value);
          if (live && currentTarget.value !== "" && currentTarget.validity.valid && Number.isFinite(currentTarget.valueAsNumber)) {
            onChange(currentTarget.valueAsNumber);
          }
        }}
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
        className={`${cellEditor} field-sizing-content resize-none tabular-nums`}
        onBlur={({ currentTarget }) => {
          const values = currentTarget.value.split(/[,\n]/).map((value) => value.trim()).filter(Boolean);
          currentTarget.value = values.join(", ");
          onChange(values);
        }}
      />
    </td>
  );
}

const stockLevelStyle: Record<StockLevel, { pill: string; dot: string; text: string }> = {
  ok: { pill: "bg-(--brand-tint) text-(--brand-ink)", dot: "bg-(--brand)", text: "text-(--brand-ink)" },
  low: { pill: "bg-(--ochre-tint) text-(--ochre-ink)", dot: "bg-(--ochre)", text: "text-(--ochre-ink)" },
  out: { pill: "bg-(--brick-tint) text-(--brick)", dot: "bg-(--brick)", text: "text-(--brick)" },
};

/**
 * Usable stock over the warning level, as a fraction: dot (coloured by level) + stock,
 * a rule, shield + warning level. The full wording is for screen readers and the tooltip.
 */
function StockFraction({ status, size = "md", className }: {
  status: NonNullable<ReturnType<typeof stockStatus>>;
  size?: "sm" | "md";
  className?: string;
}) {
  const description = [status.headline, ...status.details].join(" · ");
  const small = size === "sm";
  return (
    <span
      className={cn(
        "inline-grid grid-cols-[auto_auto] items-center font-semibold tabular-nums",
        small ? "gap-x-1.5 gap-y-0.5 rounded-lg px-2 py-1 text-xs" : "gap-x-2 gap-y-1 rounded-xl px-3 py-2 text-base",
        stockLevelStyle[status.level].pill,
        className,
      )}
      title={status.expired > 0 ? `${description}. Assumes the earliest-expiring stock was given out first.` : description}
    >
      <span className="sr-only">{description}</span>
      <span aria-hidden="true" className={cn("justify-self-center rounded-full", small ? "size-2" : "size-2.5", stockLevelStyle[status.level].dot)} />
      <span aria-hidden="true" className="text-right">{status.usable}</span>
      {status.warningLevel !== null && <>
        <span aria-hidden="true" className="col-span-2 h-px bg-current opacity-30" />
        <ShieldWarningIcon weight="duotone" aria-hidden="true" className={cn("justify-self-center opacity-80", small ? "size-3.5" : "size-4")} />
        <span aria-hidden="true" className="text-right font-medium opacity-80">{status.warningLevel}</span>
      </>}
    </span>
  );
}

/**
 * Date cell: shows the parsed date (YYYY-MM-DD) or what was written, but keeps your own text while you
 * type, so "3.12.20…" isn't rewritten mid-year. Every keystroke still updates the forecast.
 */
function DateCell({ label, date, onChange }: {
  label: string;
  date: StockCardTranscription["rows"][number]["date"];
  onChange: (text: string) => void;
}) {
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <input
      aria-label={label}
      value={typing ?? date.iso ?? date.raw ?? ""}
      title={date.raw ?? undefined}
      className={`${cellEditor} tabular-nums`}
      onFocus={() => setTyping(date.iso ?? date.raw ?? "")}
      onBlur={() => setTyping(null)}
      onChange={({ currentTarget }) => {
        setTyping(currentTarget.value);
        onChange(currentTarget.value);
      }}
    />
  );
}

type EditTranscription = (update: (current: BalancedStockCard) => BalancedStockCard) => void;

/** "See scanned image" button with a small thumbnail; opens the full pages below the button row. */
function ScanPages({ pages }: { pages: ScanPage[] }) {
  const [open, setOpen] = useState(false);
  const first = pages[0];
  const isPdf = first.type === stockCardPdfType;
  const what = isPdf ? "scanned document" : pages.length > 1 ? "scanned images" : "scanned image";
  return <>
    <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen((shown) => !shown)} className="h-10 w-full justify-between gap-2 pl-1.5 sm:w-auto">
      <span className="flex items-center gap-2">
        <span className="relative block size-7 shrink-0 overflow-hidden rounded bg-muted">
          {isPdf
            ? <StockCardPdfThumbnail file={first.file ?? first.url} />
            : <Image src={first.url} alt="" fill sizes="28px" className="object-cover object-top" unoptimized />}
        </span>
        {open ? "Hide" : "See"} {what}
      </span>
      <CaretDownIcon weight="duotone" aria-hidden="true" className={cn("size-4 transition-transform", open && "rotate-180")} />
    </Button>
    {open && <div className="order-1 mt-2 grid min-w-0 basis-full gap-4 sm:grid-cols-2">
      {pages.map(({ url, type }, index) => (
        <figure key={url} className="min-w-0 overflow-hidden rounded-lg bg-muted">
          {type === stockCardPdfType ? (
            <>
              <object data={url} type={stockCardPdfType} aria-label="PDF preview of the stock card" className="aspect-[3/4] w-full" />
              <a href={url} target="_blank" rel="noreferrer" className="block px-3 py-2 text-sm font-medium underline">Open PDF</a>
            </>
          ) : (
            <>
              {pages.length > 1 && <figcaption className="px-3 py-2 text-sm font-medium">Page {index + 1}</figcaption>}
              <Image src={url} alt={pages.length > 1 ? `Stock card, page ${index + 1}` : "Stock card"} width={1200} height={1600} className="h-auto w-full" unoptimized />
            </>
          )}
        </figure>
      ))}
    </div>}
  </>;
}

function Transcription({ transcription, imported, pages, hasOffer, hasRequest, onCreate, onEdit }: {
  transcription: BalancedStockCard;
  /** This clinic already has an active offer / request for the scan's medicine. */
  hasOffer: boolean;
  hasRequest: boolean;
  /** From the inventory system import rather than a scan or upload. */
  imported: boolean;
  /** Scanned pages, behind their own "See scanned image" button. */
  pages: ScanPage[];
  onCreate: (mode: Mode, quantity?: number, expiry?: string) => void;
  onEdit: EditTranscription;
}) {
  const { card, adjustments } = transcription;
  const [showTable, setShowTable] = useState(false);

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
  const forecast = forecastStockCard(card);
  const hasSurplus = forecast.expiring.length > 0;
  // Runs out within a week (or already has): shown in red with a warning sign.
  const daysLeft = forecast.runoutDate !== null ? daysFromToday(forecast.runoutDate) : null;
  const runsOutSoon = daysLeft !== null && daysLeft <= 7;
  // Suggested request size: about four weeks at the current rate.
  const requestQuantity = forecast.dailyUse ? Math.max(1, Math.ceil(forecast.dailyUse * 28)) : undefined;

  return (
    <section className="min-w-0" aria-label="Stock card transcription">
      {(forecast.runoutDate || forecast.expired.length > 0) && (
        // A likely surplus leads (green button); the runout line then becomes the secondary action.
        <div className="mb-4 grid min-w-0 gap-3 rounded-xl border-2 border-border p-4 text-sm [&>*+*]:border-t [&>*+*]:pt-3">
          {forecast.expiring.map((batch, index) => (
            <div key={`expiring-${batch.expiry}-${index}`} className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-start gap-2 text-base">
                <PlusCircleIcon weight="duotone" aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-(--surplus)" />
                <span>About <strong className="font-semibold tabular-nums">{batch.quantity}</strong> units expiring <strong className="font-semibold">{formatDate(batch.expiry)}</strong> may go unused.</span>
              </p>
              <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                {hasOffer ? (
                  <Link href={`/listings#${MY_OFFERS_ANCHOR}`} className={cn(buttonVariants(), primary)}>
                    <SurplusIcon className="size-4 text-current" /> See my existing offer
                  </Link>
                ) : <>
                  <span className="text-muted-foreground">Make available to other clinics?</span>
                  <Button type="button" className={primary} onClick={() => onCreate("offer", batch.quantity, batch.expiry)}>
                    <SurplusIcon className="size-4 text-current" /> Submit offer
                  </Button>
                </>}
              </div>
            </div>
          ))}
          {forecast.runoutDate && <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid gap-1">
              <p className={cn("flex items-start gap-2", !hasSurplus && "text-base", runsOutSoon && "font-medium text-(--brick)")}>
                {runsOutSoon
                  ? <WarningIcon weight="duotone" aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                  : <ChartLineDownIcon weight="duotone" aria-hidden="true" className="mt-0.5 size-5 shrink-0 opacity-80" />}
                <span>
                {forecast.stock === 0
                  ? <>You are out of stock.</>
                  : forecast.usableStock === 0
                    ? <>You have no usable stock left.</>
                    : runsOutSoon
                      ? <>Expected to last only <strong className="font-semibold tabular-nums">{daysLeft} more {daysLeft === 1 ? "day" : "days"}</strong> at the current rate.</>
                      : forecast.endsAtExpiry
                        ? <>Expected to last until <strong className="font-semibold">{formatDate(forecast.runoutDate)}</strong>, when the remaining stock expires.</>
                        : <>Expected to last until <strong className="font-semibold">{formatDate(forecast.runoutDate)}</strong> at the current rate.</>}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
              {hasRequest ? (
                <Link href={`/listings#${MY_REQUESTS_ANCHOR}`} className={cn(buttonVariants({ variant: hasSurplus ? "outline" : "default" }), !hasSurplus && primary)}>
                  <NeedIcon className={cn("size-4", !hasSurplus && "text-current")} /> See my existing request
                </Link>
              ) : <>
                {forecast.usableStock !== 0 && <span className="text-muted-foreground">No delivery before then?</span>}
                <Button type="button" variant={hasSurplus ? "outline" : "default"} className={hasSurplus ? undefined : primary} onClick={() => onCreate("demand", requestQuantity)}>
                  <NeedIcon className={cn("size-4", !hasSurplus && "text-current")} /> Submit request
                </Button>
              </>}
            </div>
          </div>}
          {forecast.expired.map((batch, index) => (
            <p key={`expired-${batch.expiry}-${index}`} className="text-(--brick)">
              <strong className="font-semibold tabular-nums">{batch.quantity}</strong> units expired on {formatDate(batch.expiry)}. Remove them from stock and dispose of them safely.
            </p>
          ))}
        </div>
      )}

      {/* Buttons on one row; whichever panels are open wrap below them (order). */}
      <div className="flex flex-wrap items-start gap-2">
      <Button
        type="button"
        variant="outline"
        aria-expanded={showTable}
        onClick={() => setShowTable((shown) => !shown)}
        className="h-10 w-full justify-between sm:w-auto"
      >
        <span className="flex items-center gap-2">
          <TableIcon weight="duotone" aria-hidden="true" className="size-5 text-(--brand)" />
          {showTable ? "Hide" : "See"} {imported ? "imported stock information" : "stock card transcription"}
        </span>
        <CaretDownIcon weight="duotone" aria-hidden="true" className={cn("size-4 transition-transform", showTable && "rotate-180")} />
      </Button>

      {pages.length > 0 && <ScanPages pages={pages} />}

      {showTable && <div className="order-2 mt-2 min-w-0 basis-full">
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
                    <DateCell
                      label={`Date, row ${row.sourceRow}`}
                      date={row.date}
                      onChange={(text) => updateRow(row.sourceRow, { date: { raw: text || null, iso: parseCardDate(text) } })}
                    />
                  </td>
                  <td className={editableCell}>
                    <textarea
                      aria-label={`Origin or destination and reference, row ${row.sourceRow}`}
                      rows={1}
                      value={row.originDestinationReference ?? ""}
                      className={`${cellEditor} field-sizing-content resize-none`}
                      onChange={({ currentTarget }) => updateRow(row.sourceRow, { originDestinationReference: currentTarget.value || null })}
                    />
                  </td>
                  <QuantityCell label={`In, row ${row.sourceRow}`} value={row.quantityIn} adjustment={adjustments[row.sourceRow]?.quantityIn} nonNegative live onChange={(value) => onEdit((current) => editStockCardQuantity(current, row.sourceRow, "quantityIn", value))} />
                  <QuantityCell label={`Out, row ${row.sourceRow}`} value={row.quantityOut} adjustment={adjustments[row.sourceRow]?.quantityOut} nonNegative live onChange={(value) => onEdit((current) => editStockCardQuantity(current, row.sourceRow, "quantityOut", value))} />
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
      </div>}
      </div>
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
  | { status: "processing" }
  | { status: "complete"; transcription: BalancedStockCard; product: Product | null }
  | { status: "failed"; error: string };

type ScanPage = { url: string; type: string; file?: File };
type DocumentInput = { name: string; source: "upload" | "camera"; files: File[]; scannedAt?: number };
type ScanDocument = {
  id: string;
  name: string;
  source: DocumentInput["source"] | "import";
  scannedAt: number;
  /** `file` only for scans added in this session (needed to send them); saved scans come with signed URLs. */
  pages: ScanPage[];
};
type Scan = ScanDocument & ScanStatus;
const transcriptionError = "The card couldn't be transcribed. Try again.";
// Full catalogue row (the routes return products(*)); only these fields are checked.
const productSchema = z.looseObject({ id: z.string(), name: z.string(), base_unit: z.string() })
  .transform((product) => product as unknown as Product);
type SavedScan = z.infer<typeof savedScanSchema>;

function fromSaved(scan: SavedScan): Scan {
  return {
    id: scan.id,
    name: scan.transcription.code || scan.transcription.description || "Stock card",
    source: scan.source,
    scannedAt: new Date(scan.scanned_at).getTime(),
    pages: scan.pages,
    status: "complete",
    transcription: { card: withoutEmptyRows(scan.transcription), adjustments: scan.adjustments },
    product: scan.product,
  };
}

function mergeSaved(current: Scan[], saved: SavedScan[]): Scan[] {
  const existing = new Set(current.map((scan) => scan.id));
  return [...current, ...saved.filter((scan) => !existing.has(scan.id)).map(fromSaved)];
}

const savedScanSchema = z.object({
  id: z.string().uuid(),
  scanned_at: z.string(),
  source: z.enum(["upload", "camera", "import"]),
  transcription: stockCardSchema,
  adjustments: z.record(z.string(), z.partialRecord(z.enum(["quantityIn", "quantityOut", "stock"]), z.enum(["scan", "edit"]))),
  product: productSchema.nullable(),
  pages: z.array(z.object({ url: z.string(), type: z.string() })),
});

export function StockCardsPage() {
  // Active offers / requests of this clinic, to point the buttons at listings that already exist.
  const dataVersion = useDataVersion();
  const myOffers = useLoader(() => api.myOffers(), [dataVersion]);
  const myRequests = useLoader(() => api.myDemands(), [dataVersion]);
  const offeredProducts = new Set((myOffers.data ?? []).filter((offer) => offer.status === "active").map((offer) => offer.product_id));
  const requestedProducts = new Set((myRequests.data ?? []).filter((demand) => demand.status === "active").map((demand) => demand.product_id));
  const input = useRef<HTMLInputElement>(null);
  const nextScanId = useRef(0);
  const cameraPages = useRef<Blob[]>([]);
  const cameraScannedAt = useRef<number | undefined>(undefined);
  const inFlight = useRef(new Set<string>());
  // Aborts every running transcription when the page unmounts.
  const unmount = useRef(new AbortController());
  const previewUrls = useRef(new Set<string>());
  const editSaves = useRef(new Map<string, Promise<void>>());
  const latestEdits = useRef(new Map<string, BalancedStockCard>());
  const saveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [scans, setScans] = useState<Scan[]>([]);
  const [listing, setListing] = useState<{ mode: Mode; quantity?: number; expiry?: string; code: string; product: Product | null; key: number } | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  // Saved scans: loading → skeleton tiles, loaded + none → empty state, failed → retry.
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "failed">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/stock-cards", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load saved stock cards.");
        return savedScanSchema.array().parse(await response.json());
      })
      .then((saved) => {
        if (!active) return;
        setScans((current) => mergeSaved(current, saved));
        setLoadState("loaded");
      })
      .catch((loadError) => {
        console.error("Could not load saved stock cards", loadError);
        if (active) setLoadState("failed");
      });
    return () => { active = false; };
  }, [loadAttempt]);

  useEffect(() => {
    const urls = previewUrls.current;
    // Fresh per mount: dev Strict Mode unmounts once and must not leave an aborted controller behind.
    const controller = new AbortController();
    unmount.current = controller;
    const timers = saveTimers.current;
    const edits = latestEdits.current;
    return () => {
      controller.abort();
      // Leaving the page mid-pause: send the pending edits anyway (keepalive outlives the page).
      timers.forEach((timer, id) => {
        clearTimeout(timer);
        void fetch("/api/stock-cards", {
          method: "PATCH",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, transcription: edits.get(id) }),
        }).catch(() => {});
      });
      timers.clear();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  async function importFromInventory() {
    setImporting(true);
    setError("");
    try {
      const response = await fetch("/api/stock-cards/import", { method: "POST" });
      if (!response.ok) throw new Error("Could not import from the inventory system.");
      const saved = savedScanSchema.array().parse(await response.json());
      setScans((current) => mergeSaved(current, saved));
    } catch (importError) {
      console.error("Stock card import failed", importError);
      setError("Could not import from the inventory system.");
    } finally {
      setImporting(false);
    }
  }

  function updateScan(id: string, status: ScanStatus) {
    setScans((current) => current.map((scan) => scan.id === id ? {
      id: scan.id, name: scan.name, source: scan.source, scannedAt: scan.scannedAt, pages: scan.pages, ...status,
    } : scan));
  }

  /** Every scan is its own request, so they all transcribe at the same time. */
  async function transcribeScan(scan: ScanDocument) {
    if (inFlight.current.has(scan.id)) return;
    inFlight.current.add(scan.id);
    const { signal } = unmount.current;
    updateScan(scan.id, { status: "processing" });

    try {
      const form = new FormData();
      form.append("scanId", scan.id);
      form.append("scannedAt", new Date(scan.scannedAt).toISOString());
      let size = 0;
      for (const { file } of scan.pages) {
        if (!file) continue;
        const content = file.type === stockCardPdfType ? file : await prepareImage(file).catch(() => file);
        if (signal.aborted) return;
        size += content.size;
        form.append(scan.source === "camera" ? "page" : "file", content, file.name);
      }
      if (size > maxStockCardBytes) {
        updateScan(scan.id, { status: "failed", error: "This document is larger than 10 MB. Try smaller page images." });
        return;
      }
      for (let attempt = 0; attempt < 2 && !signal.aborted; attempt++) {
        try {
          const response = await fetch("/api/stock-cards/transcribe", { method: "POST", body: form, signal });
          const data = await response.json().catch(() => null);
          if (signal.aborted) return;

          const result = z.object({
            card: stockCardSchema,
            adjustments: savedScanSchema.shape.adjustments,
            product: productSchema.nullable(),
          }).safeParse(data);
          if (response.ok && result.success) {
            const { product, ...transcription } = result.data;
            updateScan(scan.id, { status: "complete", transcription, product });
            return;
          }

          if (response.ok) console.error("Unexpected stock card response", result.error);
          if (attempt === 1) {
            updateScan(scan.id, {
              status: "failed",
              error: typeof data?.error === "string" ? data.error : transcriptionError,
            });
          }
        } catch (scanError) {
          if (signal.aborted) return;
          console.error("Stock card request failed", scanError);
          if (attempt === 1) {
            updateScan(scan.id, { status: "failed", error: "Could not send this scan. Check your connection and retry." });
          }
        }
      }
    } catch (scanError) {
      if (!signal.aborted) {
        console.error("Stock card request failed", scanError);
        updateScan(scan.id, { status: "failed", error: "Could not send this scan. Check your connection and retry." });
      }
    } finally {
      inFlight.current.delete(scan.id);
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
        return { file, url, type: file.type || stockCardPdfType };
      }),
    }));
    setScans((current) => [...current, ...documents.map((document): Scan => ({ ...document, status: "processing" }))]);
    documents.forEach((document) => void transcribeScan(document));
  }

  function retryScan(scan: ScanDocument) {
    void transcribeScan(scan);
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
    setScans((current) => current.map((item) => item.id === scan.id && item.status === "complete" ? { ...item, transcription } : item));
    // The page updates on every keystroke; the server gets the latest state once typing pauses.
    clearTimeout(saveTimers.current.get(scan.id));
    saveTimers.current.set(scan.id, setTimeout(() => {
      saveTimers.current.delete(scan.id);
      const latest = latestEdits.current.get(scan.id);
      const previous = editSaves.current.get(scan.id) ?? Promise.resolve();
      const next = previous.catch(() => {}).then(async () => {
        const response = await fetch("/api/stock-cards", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: scan.id, transcription: latest }),
        });
        if (!response.ok) throw new Error("Could not save stock card edits. Try editing the cell again.");
      });
      editSaves.current.set(scan.id, next);
      void next.catch((saveError) => setError(saveError.message));
    }, 600));
  }

  function changeProduct(scan: Scan, product: Product | null) {
    setScans((current) => current.map((item) => item.id === scan.id && item.status === "complete" ? { ...item, product } : item));
    const previous = editSaves.current.get(scan.id) ?? Promise.resolve();
    const next = previous.catch(() => {}).then(async () => {
      const response = await fetch("/api/stock-cards", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: scan.id, productId: product?.id ?? null }),
      });
      if (!response.ok) throw new Error("Could not save the medicine for this stock card.");
    });
    editSaves.current.set(scan.id, next);
    void next.catch((saveError) => setError(saveError.message));
  }

  async function deleteScan(scan: Scan) {
    const index = scans.findIndex((item) => item.id === scan.id);
    setScans((current) => current.filter((item) => item.id !== scan.id));
    try {
      const response = await fetch("/api/stock-cards", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: scan.id }),
      });
      if (!response.ok) throw new Error();
    } catch {
      // Put it back where it was.
      setScans((current) => current.some((item) => item.id === scan.id) ? current : [...current.slice(0, index), scan, ...current.slice(index)]);
      setError("Could not delete the stock card. Try again.");
    }
  }

  const cameraAvailable = typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";

  return (
    <div className="grid min-w-0 gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-3xl font-semibold tracking-tight">Stock cards</h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Photograph or upload paper stock cards, like the fiche de stock used in Médecins Sans Frontières field
            projects. Sawa reads every movement for a quick read on usage and expiry. The paper card stays your record.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="lg" variant="outline" disabled={importing} onClick={() => void importFromInventory()}>
            {importing ? <Spinner /> : <DatabaseIcon weight="duotone" aria-hidden="true" />} Import from inventory system
          </Button>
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

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {loadState === "failed" && (
        <ErrorState
          message="Could not load your saved stock cards."
          onRetry={() => { setLoadState("loading"); setLoadAttempt((attempt) => attempt + 1); }}
        />
      )}

      {loadState === "loaded" && scans.length === 0 && (
        <EmptyState icon={duotone(ClipboardTextIcon)} title="No stock cards yet">
          Scan or upload a paper stock card, or import from your inventory system, to see how long each medicine will
          last and what might expire unused.
        </EmptyState>
      )}

      {loadState === "loading" && <p role="status" className="sr-only">Loading your stock cards…</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-4" aria-busy={loadState === "loading"}>
        {loadState === "loading" && scans.length === 0 && Array.from({ length: 4 }, (_, index) => <ScanCardSkeleton key={index} />)}
        {scans.toSorted((first, second) => second.scannedAt - first.scannedAt || second.id.localeCompare(first.id)).map((scan) => (
          <ScanCard
            key={scan.id}
            scan={scan}
            hasOffer={scan.status === "complete" && scan.product !== null && offeredProducts.has(scan.product.id)}
            hasRequest={scan.status === "complete" && scan.product !== null && requestedProducts.has(scan.product.id)}
            onRetry={() => retryScan(scan)}
            onDelete={() => void deleteScan(scan)}
            onEdit={(update) => editScan(scan, update)}
            onProductChange={(product) => changeProduct(scan, product)}
            onCreate={(mode, quantity, expiry) => setListing({
              mode, quantity, expiry, key: Date.now(),
              code: scan.status === "complete" ? scan.transcription.card.code ?? "" : "",
              product: scan.status === "complete" ? scan.product : null,
            })}
          />
        ))}
      </div>
      <Dialog open={listing !== null} onOpenChange={(open) => { if (!open) setListing(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>New {listing?.mode === "offer" ? "offer" : "request"}</DialogTitle></DialogHeader>
          {listing && <>
            {listing.code && !listing.product && <p className="text-sm text-muted-foreground">Select the medicine matching stock card code {listing.code}.</p>}
            <NewListingForm key={listing.key} initialMode={listing.mode} initialQuantity={listing.quantity ? String(listing.quantity) : ""} initialExpiry={listing.expiry} initialProduct={listing.product} onCreated={() => setListing(null)} />
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const dayMonth = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

/**
 * Same colours as offers on /listings, for the stock that is left: red if some of it has expired,
 * ochre if what goes out next expires within 60 days, otherwise green.
 */
function expiryTone(forecast: ReturnType<typeof forecastStockCard> | null): Tone {
  if (!forecast) return "stone";
  if (forecast.expired.length > 0) return "brick";
  return expiresSoon(forecast.nextExpiry) ? "ochre" : "green";
}

/** "12 Dec" this year, "12 Dec 2027" otherwise. */
function shortDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  return date.getFullYear() === new Date().getFullYear() ? dayMonth.format(date) : formatDate(iso);
}

function daysFromToday(iso: string): number {
  const today = new Date();
  return Math.round((new Date(`${iso}T00:00:00`).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86_400_000);
}

const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" });
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

/** "Today, 14:05" · "Yesterday, 09:30" · "Monday, 18:12" (within a week) · "21 Nov 2026, 08:00". */
function formatScanTime(date: Date, now = new Date()): string {
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const daysAgo = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  const day = daysAgo === 0 ? "Today"
    : daysAgo === 1 ? "Yesterday"
    : daysAgo > 1 && daysAgo < 7 ? weekday.format(date)
    : fullDate.format(date);
  return `${day}, ${clock.format(date)}`;
}
const scanStatusLabel = {
  processing: "Transcribing",
  failed: "Transcription failed",
};

/** Placeholder with the same shape as a scan tile (photo, name, two facts, time). */
function ScanCardSkeleton() {
  return (
    <div aria-hidden="true" className="card-surface grid min-w-0 overflow-hidden">
      <Skeleton className="aspect-[4/3] rounded-none" />
      <span className="grid gap-2 p-3">
        <span className="flex items-center gap-2">
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-4 flex-1" />
        </span>
        <Skeleton className="h-3 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-2/5" />
      </span>
    </div>
  );
}

function ScanCard({ scan, hasOffer, hasRequest, onRetry, onEdit, onCreate, onProductChange, onDelete }: {
  scan: Scan;
  onDelete: () => void;
  hasOffer: boolean;
  hasRequest: boolean;
  onProductChange: (product: Product | null) => void;
  onRetry: () => void;
  onEdit: EditTranscription;
  onCreate: (mode: Mode, quantity?: number, expiry?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(false);
  const firstPage = scan.pages[0];
  const card = scan.status === "complete" ? scan.transcription.card : null;
  const forecast = card ? forecastStockCard(card) : null;
  const status = forecast && card ? stockStatus(forecast, card.warningLevel) : null;
  const product = scan.status === "complete" ? scan.product : null;
  const title = product?.name || card?.description?.trim() || card?.code?.trim() || scan.name;
  // Pictogram of the dosage form, from the catalogue entry (or the card's own wording without a match).
  const formProduct = product ?? { name: card?.description ?? title, base_unit: "" };
  const tone = expiryTone(forecast);
  const runoutDays = forecast?.runoutDate ? daysFromToday(forecast.runoutDate) : null;
  const surplus = forecast?.expiring.reduce((sum, batch) => sum + batch.quantity, 0) ?? 0;
  const expired = status?.expired ?? 0;
  const timestamp = new Date(scan.scannedAt);
  const timeLabel = (
    <time dateTime={timestamp.toISOString()} className="flex items-center gap-1.5">
      <ClockIcon weight="duotone" aria-hidden="true" className="size-3.5 shrink-0" />
      {formatScanTime(timestamp)}
    </time>
  );

  return (
    <div className="group/tile relative min-w-0">
    <button
      type="button"
      aria-label={`Delete ${title}`}
      title="Delete scan"
      disabled={scan.status === "processing"}
      onClick={onDelete}
      className="absolute top-2 right-2 z-10 grid size-8 place-items-center rounded-full bg-card/90 text-muted-foreground shadow-sm transition-[color,background-color,opacity] hover:bg-(--brick-tint) hover:text-(--brick) focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring disabled:hidden opacity-0 group-hover/tile:opacity-100 group-focus-within/tile:opacity-100 pointer-coarse:opacity-100"
    >
      <TrashIcon weight="duotone" aria-hidden="true" className="size-4.5" />
    </button>
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditingProduct(false); }}>
      <DialogTrigger render={<button type="button" className="card-surface grid size-full min-w-0 cursor-pointer overflow-hidden text-left transition-colors hover:border-(--brand)/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />}>
        <span className="relative block aspect-[4/3] overflow-hidden bg-muted">
          {!firstPage ? (
            scan.source === "import" ? (
              <span className="flex size-full flex-col items-center justify-center gap-1.5 text-muted-foreground">
                <DatabaseIcon weight="duotone" aria-hidden="true" className="size-10 text-(--brand)" />
                <span className="text-xs">From inventory system</span>
              </span>
            ) : (
              <span className="flex size-full items-center justify-center text-(--brand)"><PillIcon weight="duotone" aria-hidden="true" className="size-12" /></span>
            )
          ) : firstPage.type === stockCardPdfType ? (
            <StockCardPdfThumbnail file={firstPage.file ?? firstPage.url} />
          ) : (
            <Image src={firstPage.url} alt="" fill sizes="(min-width: 640px) 16rem, 100vw" className="object-cover object-top" unoptimized />
          )}
          {status && <StockFraction status={status} size="sm" className="absolute bottom-2 left-2 shadow-sm" />}
        </span>
        <span className="grid min-w-0 content-start gap-2 p-3">
          <span className="flex min-w-0 items-start gap-2">
            <FormTile product={formProduct} tone={tone} size="sm" />
            <span className="line-clamp-2 min-w-0 font-medium leading-snug" title={title}>{title}</span>
          </span>

          {scan.status !== "complete" ? (
            <span className={cn("flex items-center gap-1.5 text-xs", scan.status === "failed" ? "text-destructive" : "text-muted-foreground")}>
              {scan.status === "processing" && <Spinner />}
              {scanStatusLabel[scan.status]}
            </span>
          ) : (
            <span className="grid gap-1 text-xs">
              {forecast?.runoutDate && (forecast.usableStock ?? 0) > 0 && (
                <span className={cn("flex items-center gap-1.5", runoutDays !== null && runoutDays <= 7 ? "font-medium text-(--brick)" : "text-foreground")}>
                  {runoutDays !== null && runoutDays <= 7
                    ? <WarningIcon weight="duotone" aria-hidden="true" className="size-4 shrink-0" />
                    : <ChartLineDownIcon weight="duotone" aria-hidden="true" className="size-4 shrink-0 opacity-80" />}
                  {runoutDays !== null && runoutDays <= 7
                    ? <span>Lasts just <span className="tabular-nums">{runoutDays} more {runoutDays === 1 ? "day" : "days"}</span></span>
                    : <span>Lasts until <span className="font-medium tabular-nums">{shortDate(forecast.runoutDate)}</span></span>}
                </span>
              )}
              {surplus > 0 && (
                <span className="flex items-center gap-1.5 font-medium text-(--surplus)">
                  <PlusCircleIcon weight="duotone" aria-hidden="true" className="size-4 shrink-0" />
                  <span className="tabular-nums">{surplus} surplus by {shortDate(forecast!.expiring[0].expiry)}</span>
                </span>
              )}
              {expired > 0 && (
                <span className="flex items-center gap-1.5 font-medium text-(--brick)">
                  <WarningIcon weight="duotone" aria-hidden="true" className="size-4 shrink-0" />
                  <span className="tabular-nums">{expired} expired</span>
                </span>
              )}
            </span>
          )}

          <span className="text-xs text-muted-foreground">{timeLabel}</span>
        </span>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[min(72rem,calc(100%-2rem))] grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-[min(72rem,calc(100%-2rem))] sm:p-6">
        <div className="flex min-w-0 items-start gap-4 pr-9">
        <DialogHeader className="min-w-0 flex-1">
          <DialogTitle className="flex items-start gap-2 [overflow-wrap:anywhere]">
            <FormTile product={formProduct} tone={tone} size="sm" />
            <span>{title}</span>
            {scan.status === "complete" && !editingProduct && (
              <button
                type="button"
                aria-label="Change medicine"
                title="Change medicine"
                onClick={() => setEditingProduct(true)}
                className="-my-1 shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <PencilSimpleIcon weight="duotone" aria-hidden="true" className="size-5" />
              </button>
            )}
          </DialogTitle>
          {editingProduct && (
            <div className="flex items-start gap-2 pt-1">
              <div className="min-w-0 flex-1">
                <ProductCombobox value={null} autoFocus onChange={(picked) => {
                  if (!picked) return;
                  onProductChange(picked);
                  setEditingProduct(false);
                }} />
              </div>
              <Button type="button" variant="ghost" onClick={() => setEditingProduct(false)}>Cancel</Button>
            </div>
          )}
          <DialogDescription>{timeLabel}</DialogDescription>
        </DialogHeader>
        {status && <StockFraction status={status} className="shrink-0" />}
        </div>
        <div className="min-h-0 overflow-y-auto">
          <div className="grid min-w-0 items-start gap-4">
            {scan.status === "complete" && <Transcription transcription={scan.transcription} imported={scan.source === "import"} pages={scan.pages} hasOffer={hasOffer} hasRequest={hasRequest} onCreate={(mode, quantity, expiry) => { setOpen(false); onCreate(mode, quantity, expiry); }} onEdit={onEdit} />}
            {scan.status === "processing" && <p role="status" className="text-sm text-muted-foreground">Reading the stock card…</p>}
            {scan.status !== "complete" && scan.pages.length > 0 && (
              <div className="flex flex-wrap items-start gap-2"><ScanPages pages={scan.pages} /></div>
            )}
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
    </div>
  );
}
