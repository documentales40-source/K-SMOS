"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, Cloud, HardDrive, Wallet } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { BrandLoader, Logo, LogoMark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { cn } from "@/lib/cn";

type Mode = "login" | "register";

export default function LoginPage() {
  const { user, loading, supabaseEnabled, signIn, signUp, enterDemo } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(email.trim(), password);
      } else {
        const { needsConfirmation } = await signUp(email.trim(), password);
        if (needsConfirmation) {
          setNotice("¡Cuenta creada! Te enviamos un correo para confirmarla. Después vuelve aquí e inicia sesión.");
          setMode("login");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading || user) {
    return <BrandLoader />;
  }

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <section className="relative hidden flex-1 flex-col justify-between overflow-hidden border-r border-nebula/15 bg-deep/70 p-12 text-fg lg:flex">
        <div aria-hidden className="pointer-events-none absolute -left-40 -top-40 size-[32rem] rounded-full bg-nebula/15 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-32 size-[30rem] rounded-full bg-pulse/12 blur-3xl" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative">
          <LogoMark className="animate-breathe mb-8 size-28 rounded-3xl" />
          <h1 className="font-display text-4xl font-semibold leading-tight">
            Organiza. Aprende.
            <br />
            <span className="text-nebula">Avanza.</span>
          </h1>
          <ul className="mt-8 space-y-4 text-fg/80">
            <li className="flex items-center gap-3"><BookOpen className="size-5 text-nebula" /> Materias, notas y promedio de carrera (CUM)</li>
            <li className="flex items-center gap-3"><Wallet className="size-5 text-pulse" /> Finanzas, presupuestos y metas de ahorro</li>
            <li className="flex items-center gap-3"><Cloud className="size-5 text-nebula" /> Sincronizado entre tu PC y tu celular</li>
          </ul>
        </div>
        <p className="relative text-xs font-medium uppercase tracking-[0.3em] text-muted">Tu vida, en equilibrio</p>
      </section>

      <section className="relative isolate flex flex-1 items-center justify-center overflow-hidden px-5 py-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 lg:hidden"
          style={{ background: "radial-gradient(70% 80% at 50% 0%, rgba(57, 212, 226, 0.14), transparent 70%), radial-gradient(50% 60% at 100% 0%, rgba(255, 61, 142, 0.12), transparent 70%)" }}
        />
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center lg:justify-start">
            <Logo />
          </div>

          {supabaseEnabled ? (
            <>
              <h2 className="font-display text-2xl font-semibold text-fg">
                {mode === "login" ? "Bienvenido de nuevo" : "Crea tu cuenta"}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {mode === "login"
                  ? "Inicia sesión para ver tus materias en cualquier dispositivo."
                  : "Solo necesitas un correo y una contraseña."}
              </p>

              <div className="mt-6 grid grid-cols-2 rounded-xl bg-white/5 p-1 text-sm font-medium">
                {(["login", "register"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setMode(value);
                      setError(null);
                    }}
                    className={cn(
                      "rounded-lg py-2 transition-colors",
                      mode === value ? "bg-nebula/15 text-nebula shadow-[0_0_14px_-4px_rgba(57,212,226,0.5)]" : "text-muted",
                    )}
                  >
                    {value === "login" ? "Iniciar sesión" : "Registrarse"}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <Field label="Correo electrónico" htmlFor="email">
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tucorreo@ejemplo.com"
                  />
                </Field>
                <Field label="Contraseña" htmlFor="password" hint={mode === "register" ? "Mínimo 6 caracteres." : undefined}>
                  <Input
                    id="password"
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
                <FormError message={error} />
                {notice && (
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
                    {notice}
                  </div>
                )}
                <Button type="submit" className="w-full" loading={busy}>
                  {mode === "login" ? "Entrar" : "Crear cuenta"}
                </Button>
              </form>
            </>
          ) : (
            <>
              <h2 className="font-display text-2xl font-semibold text-fg">Bienvenido a KÓSMOS</h2>
              <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200">
                <p className="flex items-center gap-2 font-semibold">
                  <HardDrive className="size-4" /> Modo demo local
                </p>
                <p className="mt-1">
                  La nube (Supabase) aún no está configurada. Puedes probar la app ahora: tus datos se guardarán solo en
                  este navegador y no se sincronizarán con otros dispositivos.
                </p>
              </div>
              <Button className="mt-6 w-full" onClick={enterDemo}>
                Entrar en modo demo
              </Button>
              <p className="mt-4 text-xs text-muted">
                Para activar las cuentas y la sincronización, sigue los pasos del archivo README.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
