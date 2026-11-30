import { NextResponse } from "next/server";
import { addDaysISO, buildReminder, isoDateInZone, safeTimeZone, type ReminderItem } from "@/lib/reminders";
import { isPushConfigured, sendToSubscriptions, type StoredSubscription } from "@/lib/server/push";
import { getAdminClient } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SubjectRef = { name: string } | { name: string }[] | null;
const subjectName = (subject: SubjectRef) => (Array.isArray(subject) ? subject[0]?.name : subject?.name) ?? null;

/** Lo ejecuta Vercel Cron una vez al día (ver vercel.json). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
  const admin = getAdminClient();
  if (!admin || !isPushConfigured()) return NextResponse.json({ error: "Sin configurar." }, { status: 503 });

  const { data: subscriptions, error } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, timezone");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Un grupo por usuario y zona horaria: cada dispositivo recibe los días según su fecha local.
  const groups = new Map<string, (StoredSubscription & { user_id: string; timezone: string })[]>();
  for (const subscription of subscriptions ?? []) {
    const key = `${subscription.user_id}|${subscription.timezone}`;
    groups.set(key, [...(groups.get(key) ?? []), subscription]);
  }

  let sent = 0;
  for (const devices of groups.values()) {
    const userId = devices[0].user_id;
    const today = isoDateInZone(new Date(), safeTimeZone(devices[0].timezone));
    const days = [today, addDaysISO(today, 1)];
    const [evaluations, tasks] = await Promise.all([
      admin.from("evaluations").select("name, due_date, subjects(name)").eq("user_id", userId).is("grade", null).in("due_date", days),
      admin.from("tasks").select("title, due_date, subjects(name)").eq("user_id", userId).neq("status", "completada").in("due_date", days),
    ]);
    if (evaluations.error || tasks.error) {
      console.error("Error al leer pendientes", evaluations.error?.message ?? tasks.error?.message);
      continue;
    }
    const items: ReminderItem[] = [
      ...evaluations.data.map((row) => ({
        kind: "evaluacion" as const,
        title: row.name as string,
        subject: subjectName(row.subjects as SubjectRef),
        due_date: row.due_date as string,
      })),
      ...tasks.data.map((row) => ({
        kind: "tarea" as const,
        title: row.title as string,
        subject: subjectName(row.subjects as SubjectRef),
        due_date: row.due_date as string,
      })),
    ];
    const message = buildReminder(items, today);
    if (message) sent += await sendToSubscriptions(admin, devices, message);
  }
  return NextResponse.json({ users: new Set((subscriptions ?? []).map((row) => row.user_id)).size, sent });
}
