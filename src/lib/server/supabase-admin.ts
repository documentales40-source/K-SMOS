import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Cliente con la clave service_role. Solo para rutas del servidor. */
export function getAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Id del usuario dueño del token `Authorization: Bearer …`, o `null`. */
export async function userIdFromRequest(admin: SupabaseClient, request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}
