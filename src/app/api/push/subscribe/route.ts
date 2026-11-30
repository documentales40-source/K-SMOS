import { NextResponse } from "next/server";
import { safeTimeZone } from "@/lib/reminders";
import { isPushConfigured } from "@/lib/server/push";
import { getAdminClient, userIdFromRequest } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

type Body = { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown }; timezone?: unknown };

const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= max;

async function authenticate(request: Request) {
  const admin = getAdminClient();
  if (!admin || !isPushConfigured()) {
    return { error: NextResponse.json({ error: "Los recordatorios no están configurados en el servidor." }, { status: 503 }) };
  }
  const userId = await userIdFromRequest(admin, request);
  if (!userId) return { error: NextResponse.json({ error: "Inicia sesión de nuevo." }, { status: 401 }) };
  return { admin, userId };
}

export async function POST(request: Request) {
  const auth = await authenticate(request);
  if ("error" in auth) return auth.error;
  const body = (await request.json().catch(() => ({}))) as Body;
  const { endpoint, keys, timezone } = body;
  if (!isText(endpoint, 1000) || !endpoint.startsWith("https://") || !isText(keys?.p256dh, 200) || !isText(keys?.auth, 100)) {
    return NextResponse.json({ error: "Suscripción inválida." }, { status: 400 });
  }
  const { error } = await auth.admin.from("push_subscriptions").upsert(
    {
      user_id: auth.userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      timezone: safeTimeZone(typeof timezone === "string" ? timezone : null),
    },
    { onConflict: "endpoint" },
  );
  if (error) return NextResponse.json({ error: "No se pudo guardar el dispositivo." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await authenticate(request);
  if ("error" in auth) return auth.error;
  const { endpoint } = (await request.json().catch(() => ({}))) as Body;
  if (!isText(endpoint, 1000)) return NextResponse.json({ error: "Suscripción inválida." }, { status: 400 });
  const { error } = await auth.admin.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", auth.userId);
  if (error) return NextResponse.json({ error: "No se pudo quitar el dispositivo." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
