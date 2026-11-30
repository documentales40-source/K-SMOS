import { getSupabase } from "@/lib/supabase";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushSupport = "ok" | "ios-browser" | "unsupported";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window && VAPID_PUBLIC_KEY) return "ok";
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios-browser" : "unsupported";
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

async function api(path: string, method: "POST" | "DELETE", body: unknown) {
  const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token;
  if (!token) throw new Error("Inicia sesión de nuevo.");
  const response = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await response.json().catch(() => ({}))) as { error?: string; sent?: number };
  if (!response.ok) throw new Error(json.error ?? "No se pudo completar la acción.");
  return json;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  return (await registration()).pushManager.getSubscription();
}

export async function enableReminders(): Promise<PushSubscription> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Las notificaciones están bloqueadas. Permítelas en el candado de la barra de direcciones (o en Ajustes del celular) y vuelve a intentarlo."
        : "Necesitas aceptar el permiso de notificaciones.",
    );
  }
  const reg = await registration();
  let subscription = await reg.pushManager.getSubscription();
  try {
    subscription ??= await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY),
    });
  } catch {
    throw new Error("Este navegador no dejó activar los avisos. Las ventanas de incógnito no los permiten; usa una ventana normal o la app instalada.");
  }
  const json = subscription.toJSON();
  await api("/api/push/subscribe", "POST", {
    endpoint: json.endpoint,
    keys: json.keys,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return subscription;
}

export async function disableReminders(subscription: PushSubscription): Promise<void> {
  await api("/api/push/subscribe", "DELETE", { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}

export async function sendTestReminder(subscription: PushSubscription): Promise<number> {
  const { sent } = await api("/api/push/test", "POST", { endpoint: subscription.endpoint });
  return sent ?? 0;
}

/** Al cerrar sesión, este dispositivo deja de recibir los avisos de la cuenta. */
export async function forgetThisDevice(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const subscription = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!subscription) return;
  await api("/api/push/subscribe", "DELETE", { endpoint: subscription.endpoint }).catch(() => {});
  await subscription.unsubscribe();
}
