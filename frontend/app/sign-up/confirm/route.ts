import { NextRequest, NextResponse } from "next/server";
import { createSawaServerClient } from "@/lib/sawa/server";
import { AFTER_LOGIN } from "@/lib/sawa/redirect";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSawaServerClient(true);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(AFTER_LOGIN, request.url));
  }

  return new NextResponse(
    "The confirmation link could not be completed. Open it in the browser you used to register.",
    { status: 400 },
  );
}
