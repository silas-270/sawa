import { z } from "zod";

const date = z.object({
  raw: z.string().nullable(),
  iso: z.string().nullable(),
});

export const stockCardSchema = z.object({
  description: z.string().nullable(),
  code: z.string().nullable(),
  warningLevel: z.number().nullable(),
  carriedForwardStock: z.number().nullable(),
  carriedForwardExpiryDates: z.array(z.string()),
  rows: z.array(z.object({
    sourceRow: z.number().int(),
    date,
    originDestinationReference: z.string().nullable(),
    quantityIn: z.number().nullable(),
    quantityOut: z.number().nullable(),
    stock: z.number().nullable(),
    expiryDates: z.array(z.string()),
  })),
  reviewFlags: z.array(z.object({
    sourceRow: z.number().int().nullable(),
    message: z.string(),
  })),
});

export type StockCardTranscription = z.infer<typeof stockCardSchema>;

type MovementRow = StockCardTranscription["rows"][number];

function isEmptyRow(row: MovementRow): boolean {
  return !row.date.raw?.trim() && !row.date.iso && !row.originDestinationReference?.trim()
    && row.quantityIn === null && row.quantityOut === null && row.stock === null && row.expiryDates.length === 0;
}

/** Blank or fully crossed-out lines on the card don't get a row (nor review flags pointing at them). */
export function withoutEmptyRows(card: StockCardTranscription): StockCardTranscription {
  const empty = new Set(card.rows.filter(isEmptyRow).map((row) => row.sourceRow));
  if (!empty.size) return card;
  return {
    ...card,
    rows: card.rows.filter((row) => !empty.has(row.sourceRow)),
    reviewFlags: card.reviewFlags.filter((flag) => flag.sourceRow === null || !empty.has(flag.sourceRow)),
  };
}

export const stockCardImageTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const stockCardPdfType = "application/pdf";
export const stockCardFileTypes = [...stockCardImageTypes, stockCardPdfType] as const;
export const maxStockCardBytes = 10 * 1024 * 1024;

/** Private Storage bucket for the scanned pages: `<facility_id>/<scan_id>/<page>.<ext>`. */
export const stockCardBucket = "stock-cards";
export const storedPageSchema = z.object({ path: z.string(), type: z.string() });
export type StoredPage = z.infer<typeof storedPageSchema>;
