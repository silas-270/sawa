import { z } from "zod";
import { stockCardSchema } from "@/lib/stock-card";
import { createSawaServerClient } from "@/lib/sawa/server";
import type { Json } from "@/lib/sawa/database.types";

const savedCardSchema = z.object({
  card: stockCardSchema,
  adjustments: z.record(z.string(), z.record(z.enum(["quantityIn", "quantityOut", "stock"]), z.enum(["scan", "edit"]))),
});

export async function GET() {
  const supabase = await createSawaServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Log in to view stock cards." }, { status: 401 });

  const { data, error } = await supabase.from("stock_card_scans")
    .select("id, scanned_at, source, transcription, adjustments")
    .eq("facility_id", user.id)
    .order("scanned_at", { ascending: false });
  if (error) return Response.json({ error: "Could not load stock cards." }, { status: 500 });
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const supabase = await createSawaServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Log in to edit stock cards." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = z.object({ id: z.string().uuid(), transcription: savedCardSchema }).safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid stock card." }, { status: 400 });

  const { data, error } = await supabase.from("stock_card_scans")
    .update({
      transcription: parsed.data.transcription.card as Json,
      adjustments: parsed.data.transcription.adjustments as Json,
    })
    .eq("id", parsed.data.id)
    .eq("facility_id", user.id)
    .select("id")
    .maybeSingle();
  if (error || !data) return Response.json({ error: "Could not save stock card edits." }, { status: 500 });
  return Response.json({ ok: true });
}
