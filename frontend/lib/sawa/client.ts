"use client";

// The ONE browser-side Supabase client + API of the app. Pages, header and signup all use this.
// URL/key come from lib/sawa/config.ts (env vars with the project defaults).
import { createSawaApi } from "./api";
import { getSawaBrowserClient } from "./browser";

export const supabase = getSawaBrowserClient(); // @supabase/ssr returns a singleton in the browser
export const api = createSawaApi(supabase);

/** Auth routes. For a login link that returns to the current page use loginHref(next) from ./redirect. */
export const SIGN_UP_HREF = "/sign-up";
export const LOGIN_HREF = "/login";
