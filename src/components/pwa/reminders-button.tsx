"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/cn";
import {
  currentSubscription,
  disableReminders,
  enableReminders,
  pushSupport,
  sendTestReminder,
  type PushSupport,
} from "@/lib/push-client";

type Notice = { tone: "ok" | "error"; text: string } | null;

export function RemindersButton() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [support, setSupport] = useState<PushSupport>("unsupported");
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const canUse = support === "ok" && !user?.isDemo;

  useEffect(() => {
    const status = pushSupport();
    setSupport(status);
    if (status !== "ok" || user?.isDemo) return;
    currentSubscription()
      .then((current) => setSubscription(current && Notification.permission === "granted" ? current : null))
      .catch(() => setSubscription(null));
  }, [user?.isDemo]);

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    setNotice(null);
    try {
      setNotice({ tone: "ok", text: await action() });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Algo salió mal." });
    } finally {
      setBusy(false);
    }
  };

  const enable = () =>
    run(async () => {
      const created = await enableReminders();
      setSubscription(created);
      await sendTestReminder(created);
      return "Listo. Te enviamos un aviso de prueba a este dispositivo.";
    });

  const disable = () =>
    run(async () => {
      if (subscription) await disableReminders(subscription);
      setSubscription(null);
      return "Recordatorios desactivados en este dispositivo.";
    });

  const test = () =>
    run(async () => {
      if (!subscription) throw new Error("Activa los recordatorios primero.");
      const sent = await sendTestReminder(subscription);
      if (!sent) throw new Error("No se pudo enviar. Desactiva y vuelve a activar los recordatorios.");
      return "Aviso de prueba enviado.";
    });

  const Icon = subscription ? BellRing : Bell;

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-label="Recordatorios">
        <Icon className={cn("size-4", subscription && "text-pulse")} />
        <span className="hidden sm:inline">Recordatorios</span>
      </Button>
      <Modal
        open={open}
        title="Recordatorios"
        onClose={() => setOpen(false)}
        footer={
          canUse &&
          (subscription ? (
            <>
              <Button variant="secondary" onClick={disable} loading={busy}>
                Desactivar
              </Button>
              <Button onClick={test} loading={busy}>
                Enviar prueba
              </Button>
            </>
          ) : (
            <Button variant="accent" onClick={enable} loading={busy}>
              <BellRing className="size-4" /> Activar en este dispositivo
            </Button>
          ))
        }
      >
        <div className="space-y-3 text-sm leading-relaxed text-fg/85">
          <p>
            Cada día a las <strong className="text-fg">7:00 a.m.</strong> te avisamos de las evaluaciones sin nota y las
            tareas sin completar de <strong className="text-fg">hoy y mañana</strong>. Si no tienes nada, no te llega
            ningún aviso.
          </p>
          {user?.isDemo ? (
            <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-amber-100">
              Los recordatorios funcionan con tu cuenta, no en modo demo.
            </p>
          ) : support === "ios-browser" ? (
            <p className="rounded-xl border border-nebula/20 bg-nebula/10 p-3">
              En iPhone, primero instala KÓSMOS desde Safari (<strong>Compartir → Agregar a inicio</strong>) y abre la app
              desde su ícono. Ahí podrás activarlos.
            </p>
          ) : support === "unsupported" ? (
            <p className="rounded-xl border border-nebula/20 bg-nebula/10 p-3">
              Este navegador no permite notificaciones. Usa Chrome o Edge.
            </p>
          ) : (
            <p className={cn("font-medium", subscription ? "text-nebula" : "text-muted")}>
              {subscription ? "Activados en este dispositivo." : "Desactivados en este dispositivo."} Actívalos en cada
              PC o celular donde quieras recibirlos.
            </p>
          )}
          {notice && (
            <p role="status" className={notice.tone === "ok" ? "text-nebula" : "text-pulse"}>
              {notice.text}
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
