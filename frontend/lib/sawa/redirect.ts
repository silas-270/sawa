// Shared by client components and route handlers (no "use client").

/** Where to go after login when no (valid) `next` is given. */
export const AFTER_LOGIN = "/listings";

/** Only same-origin relative paths ("/listings?x=1"), never "//evil.com" or "https://…". */
export function safeNext(next: string | null | undefined, fallback = AFTER_LOGIN): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (next.startsWith("/login") || next.startsWith("/sign-up")) return fallback; // no auth loops
  return next;
}

/** Login URL that returns to `next` afterwards. */
export function loginHref(next?: string | null): string {
  return next && next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login";
}
