"use client";

// The ONE Supabase client of the app (browser). Login/signup and all pages use this.
import { createBrowserClient } from "@supabase/ssr";
import { createSawaApi } from "./api";
import type { Database } from "./database.types";

export const SUPABASE_URL = "https://cbmnsqqrstbrhwibintl.supabase.co";
// Publishable key: safe to ship to the browser (RLS protects the data).
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_HQ8IBGrc9AW0QKCdIpBPYw_CvXZ9DrZ";

export const supabase = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
export const api = createSawaApi(supabase);
