import { createBrowserClient } from "@supabase/ssr";
import { supabasePublishableKey, supabaseUrl } from "./config";
import type { Database } from "./database.types";

export function getSawaBrowserClient() {
  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
}
