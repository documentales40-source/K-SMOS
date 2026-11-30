import { NextResponse } from "next/server";
import { isPushConfigured, sendToSubscriptions } from "@/lib/server/push";
import { getAdminClient, userIdFromRequest } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const admin = getAdminClient();
  if (!admin || !isPushConfigured()) {
    return NextResponse.json({ error: "Los recordatorios no están configurados en el servidor." }, { status: 503 });
  }
  const userId = await userIdFromRequest(admin, request);
  if (!userId) return NextResponse.json({ error: "Inicia sesión de nuevo." }, { status: 401 });

  const { endpoint } = (await request.json().catch(() => ({}))) as { endpoint?: unknown };
  let query = admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  if (typeof endpoint === "string") query = query.eq("endpoint", endpoint);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "No se pudieron leer tus dispositivos." }, { status: 500 });

  const sent = await sendToSubscriptions(admin, data ?? [], {
    title: "KÓSMOS · Recordatorios activados",
    body: "Así te llegarán los avisos de tus evaluaciones y tareas de hoy y mañana.",
    url: "/calendario",
  });
  return NextResponse.json({ sent });
}
