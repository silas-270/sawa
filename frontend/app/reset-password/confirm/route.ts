import { NextRequest, NextResponse } from "next/server";
import { createSawaServerClient } from "@/lib/sawa/server";

// Target of the password-reset mail (same pattern as /sign-up/confirm): exchange the PKCE code
// for a session (cookies), then let the user choose a new password on /reset-password.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSawaServerClient(true);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/reset-password", request.url));
  }
  return NextResponse.redirect(new URL("/login?error=reset-link", request.url));
}
