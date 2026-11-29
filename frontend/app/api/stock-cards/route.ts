import { z } from "zod";
import { stockCardBucket, stockCardSchema, storedPageSchema } from "@/lib/stock-card";
import { createSawaServerClient } from "@/lib/sawa/server";
import type { Json } from "@/lib/sawa/database.types";

const savedCardSchema = z.object({
  card: stockCardSchema,
  adjustments: z.record(z.string(), z.partialRecord(z.enum(["quantityIn", "quantityOut", "stock"]), z.enum(["scan", "edit"]))),
});

export async function GET() {
  const supabase = await createSawaServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Log in to view stock cards." }, { status: 401 });

  const { data, error } = await supabase.from("stock_card_scans")
    .select("id, scanned_at, source, transcription, adjustments, next_delivery_date, pages, product:products(*)")
    .eq("facility_id", user.id)
    .order("scanned_at", { ascending: false });
  if (error) return Response.json({ error: "Could not load stock cards." }, { status: 500 });

  // Private bucket: hand out short-lived links (a reload fetches new ones).
  const stored = data.map((scan) => storedPageSchema.array().catch([]).parse(scan.pages));
  const paths = stored.flat().map((page) => page.path);
  const { data: signed } = paths.length
    ? await supabase.storage.from(stockCardBucket).createSignedUrls(paths, 60 * 60)
    : { data: [] };
  const urls = new Map((signed ?? []).flatMap((link) => link.path && link.signedUrl ? [[link.path, link.signedUrl]] : []));
  const scans = data.map((scan, index) => ({
    ...scan,
    pages: stored[index].flatMap((page) => urls.has(page.path) ? [{ url: urls.get(page.path)!, type: page.type }] : []),
  }));
  return Response.json(scans, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const supabase = await createSawaServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Log in to edit stock cards." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = z.object({
    id: z.string().uuid(),
    transcription: savedCardSchema.optional(),
    nextDeliveryDate: z.iso.date().nullable().optional(),
    productId: z.string().uuid().nullable().optional(),
  }).refine((value) => value.transcription !== undefined || value.nextDeliveryDate !== undefined || value.productId !== undefined).safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid stock card." }, { status: 400 });

  const { data, error } = await supabase.from("stock_card_scans")
    .update({
      ...(parsed.data.transcription ? {
        transcription: parsed.data.transcription.card as Json,
        adjustments: parsed.data.transcription.adjustments as Json,
      } : {}),
      ...(parsed.data.nextDeliveryDate !== undefined ? { next_delivery_date: parsed.data.nextDeliveryDate } : {}),
      ...(parsed.data.productId !== undefined ? { product_id: parsed.data.productId } : {}),
    })
    .eq("id", parsed.data.id)
    .eq("facility_id", user.id)
    .select("id")
    .maybeSingle();
  if (error || !data) return Response.json({ error: "Could not save stock card edits." }, { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const supabase = await createSawaServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Log in to delete stock cards." }, { status: 401 });

  const parsed = z.object({ id: z.string().uuid() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid stock card." }, { status: 400 });

  const { data, error } = await supabase.from("stock_card_scans")
    .delete()
    .eq("id", parsed.data.id)
    .eq("facility_id", user.id)
    .select("pages")
    .maybeSingle();
  if (error) return Response.json({ error: "Could not delete the stock card." }, { status: 500 });

  // The scan is gone either way; leftover files only cost storage.
  const paths = storedPageSchema.array().catch([]).parse(data?.pages ?? []).map((page) => page.path);
  if (paths.length) {
    const { error: removeError } = await supabase.storage.from(stockCardBucket).remove(paths);
    if (removeError) console.warn("Could not remove stock card pages", { message: removeError.message });
  }
  return Response.json({ ok: true });
}
