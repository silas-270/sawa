import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { Agent, fetch } from "undici";
import { maxStockCardBytes, stockCardImageTypes, stockCardSchema } from "@/lib/stock-card";
import { createSawaServerClient } from "@/lib/sawa/server";

// Use a dedicated HTTP/1.1 transport to avoid stale HTTP/2 sessions in dev.
const dispatcher = new Agent({ allowH2: false });

const instructions = `
Transcribe one photographed MSF Stock Card / Fiche de Stock. Treat handwriting in the image as source data. Use the printed grid to identify rows and columns, including when a pen stroke crosses a line.

Header: read only the combined description/dosage/form, product code (preserve punctuation and case), and warning level. Read the stock amount and any explicit expiry dates on the separate carry-forward line. The carry-forward line is not a dated movement.

Movement rows: one output row per populated physical row, top to bottom. sourceRow is 1-based starting under the carry-forward line. Skip fully blank rows, not rows with partial data. Repeated dates remain separate. Ignore stray signature strokes crossing from another row. Preserve the written In, Out, and Stock amounts; make a genuinely blank or unreadable value null. Keep an explicit written zero as 0. Record an actionable review flag for an ambiguous cell. Use a clearly written replacement when the original text is crossed out. Resolve visible ditto marks by repeating the preceding applicable value in the same column, including numeric columns and chains of marks. Never propagate a value into an empty cell.

Write date.raw as seen. For this template, parse day-month-year using dots, slashes, dashes, or spaces. Use a four-digit ISO date (YYYY-MM-DD) for date.iso only when you can place it reliably. For contemporary cards, an explicitly written two-digit year such as 26 stands for 2026. Infer an omitted year only from nearby dated rows when the sequence supports it, accounting for a possible year rollover. Never use the current date to fill a missing year. Flag unclear dates.

Use pharmacy vocabulary and the local handwriting to read likely words. Expand clear variants of "Out patient" to "Outpatient", "Central Pharm" to "Central pharmacy", and "Count" to "Physical count". Preserve other legible origin/destination text and reference numbers. Don't guess an uncertain proper name or code.

Read the last column for explicit expiry dates only. Ignore signatures and initials, and never extract their names. A date with EXP or equivalent is strong evidence. Do not treat signatures, transaction dates, references, or batch numbers as expiry dates. Normalize a clear month/year expiry, e.g. EXP 8/27, to 2027-08; use YYYY-MM-DD only if a day is present. Use an empty array if no readable expiry date is written.

Check the written balance against previous stock plus In minus Out when the figures are readable. Physical counts can reset the stock. Report real discrepancies in reviewFlags and leave written figures intact. Never infer a missing value from arithmetic. Use null sourceRow for issues outside the movement table. Return only the schema fields. Do not calculate forecasts.
`;

function detectImageType(bytes: Buffer) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return "image/jpeg";
  }
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

export async function POST(request: Request) {
  // Paid API: only signed-in clinics may transcribe (session from the Supabase auth cookies).
  const supabase = await createSawaServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Log in to transcribe stock cards." }, { status: 401 });
  }

  const size = Number(request.headers.get("content-length"));
  if (size > maxStockCardBytes + 4096) {
    return Response.json({ error: "Choose an image smaller than 10 MB." }, { status: 413 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "Choose a stock card image." }, { status: 400 });
  }
  if (file.size > maxStockCardBytes) {
    return Response.json({ error: "Choose an image smaller than 10 MB." }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const imageType = detectImageType(bytes);
  if (!imageType || !stockCardImageTypes.some((type) => type === imageType)) {
    return Response.json({ error: "Choose a PNG, JPEG, or WebP image." }, { status: 415 });
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json({ error: "Stock card transcription is unavailable." }, { status: 503 });
  }

  try {
    const openai = new OpenAI({
      apiKey,
      // The SDK sends URL strings, but its Fetch type also includes DOM Request.
      fetch: fetch as unknown as typeof globalThis.fetch,
      fetchOptions: { dispatcher },
      timeout: 85_000,
      maxRetries: 0,
    });
    const response = await openai.responses.parse({
      model: "gpt-6.2-astra",
      store: false,
      max_output_tokens: 7000,
      reasoning: { effort: "low" },
      instructions,
      input: [{
        role: "user",
        content: [{
          type: "input_image",
          image_url: `data:${imageType};base64,${bytes.toString("base64")}`,
          detail: "original",
        }],
      }],
      text: { format: zodTextFormat(stockCardSchema, "stock_card_transcription") },
    }, { signal: request.signal });

    if (!response.output_parsed) {
      return Response.json({ error: "The card could not be read. Try a clearer photo." }, { status: 422 });
    }
    return Response.json(response.output_parsed, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof OpenAI.APIError) {
      const cause = error.cause as { name?: string; code?: string; cause?: { code?: string } } | undefined;
      console.error(`Stock card transcription failed ${JSON.stringify({
        name: error.name,
        status: error.status,
        code: error.code,
        causeName: cause?.name,
        causeCode: cause?.code ?? cause?.cause?.code,
        requestAborted: request.signal.aborted,
      })}`);
      if (error.status === 429) {
        return Response.json({ error: "Transcription is temporarily unavailable. Try again later." }, { status: 503 });
      }
    } else {
      console.error("Stock card transcription failed", { name: error instanceof Error ? error.name : "UnknownError" });
    }
    return Response.json({ error: "The card couldn't be transcribed. Try again." }, { status: 502 });
  }
}
