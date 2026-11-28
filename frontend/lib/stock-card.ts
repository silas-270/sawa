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

export const stockCardImageTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const stockCardPdfType = "application/pdf";
export const stockCardFileTypes = [...stockCardImageTypes, stockCardPdfType] as const;
export const maxStockCardBytes = 10 * 1024 * 1024;

/** Private Storage bucket for the scanned pages: `<facility_id>/<scan_id>/<page>.<ext>`. */
export const stockCardBucket = "stock-cards";
export const storedPageSchema = z.object({ path: z.string(), type: z.string() });
export type StoredPage = z.infer<typeof storedPageSchema>;
