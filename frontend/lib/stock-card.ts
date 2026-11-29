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

/**
 * A date typed into the table → ISO (YYYY-MM-DD), or null while it isn't a complete, real date.
 * Accepts ISO and the card's day-month-year (17.11.26, 17/11/2026, 17-11-26).
 */
export function parseCardDate(text: string): string | null {
  const value = text.trim();
  let year: number, month: number, day: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const dmy = /^(\d{1,2})[./\s-](\d{1,2})[./\s-](\d{2}|\d{4})$/.exec(value);
  if (iso) [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (dmy) [day, month, year] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3])];
  else return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : null;
}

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
