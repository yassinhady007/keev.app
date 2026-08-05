import { createClient } from "@supabase/supabase-js";

// Server-side client — used only inside API routes.
// Uses the service role key, which bypasses row-level security,
// so this file must NEVER be imported into client ("use client") components.
export function getSupabaseServerClient() {
  const url = process.env.SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, serviceRoleKey);
}
