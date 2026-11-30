import webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReminderMessage } from "@/lib/reminders";

export type StoredSubscription = { id: string; endpoint: string; p256dh: string; auth: string };

let configured = false;

export function isPushConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

function configure() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "https://kosmos-hub.vercel.app",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  configured = true;
}

/** Envía el aviso a cada dispositivo y borra los que el navegador ya dio de baja. Devuelve cuántos se enviaron. */
export async function sendToSubscriptions(
  admin: SupabaseClient,
  subscriptions: StoredSubscription[],
  message: ReminderMessage,
): Promise<number> {
  configure();
  const payload = JSON.stringify(message);
  const expired: string[] = [];
  let sent = 0;
  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
          payload,
          { TTL: 12 * 60 * 60, urgency: "high" },
        );
        sent++;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) expired.push(subscription.id);
        else console.error("Error al enviar push", status);
      }
    }),
  );
  if (expired.length) await admin.from("push_subscriptions").delete().in("id", expired);
  return sent;
}
