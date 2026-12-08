import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role client for Auth admin calls (inviting users).
 *
 * It bypasses RLS, so it must never be imported by a client component or used
 * for ordinary reads. The secret key is server-only: it is read from the
 * environment here and never exposed through a NEXT_PUBLIC_ variable.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "SUPABASE_SECRET_KEY is missing. Add the Supabase secret key to the server environment."
    );
  }

  return createSupabaseClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
