"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, CalendarDays, Cloud, HardDrive, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Logo } from "@/components/layout/logo";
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
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Loader2 className="size-8 animate-spin text-indigo-500" aria-label="Cargando" />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <section className="hidden flex-1 flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-xl font-bold">UniHub</div>
        <div>
          <h1 className="text-4xl font-bold leading-tight">Tu vida universitaria,<br />organizada en un solo lugar.</h1>
          <ul className="mt-8 space-y-4 text-indigo-100">
            <li className="flex items-center gap-3"><BookOpen className="size-5" /> Materias y notas con promedio automático</li>
            <li className="flex items-center gap-3"><CalendarDays className="size-5" /> Calendario de evaluaciones</li>
            <li className="flex items-center gap-3"><Cloud className="size-5" /> Sincronizado entre tu PC y tu celular</li>
          </ul>
        </div>
        <p className="text-sm text-indigo-200">Instálala en tu celular o computadora como una app.</p>
      </section>

      <section className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center lg:justify-start">
            <Logo />
          </div>

          {supabaseEnabled ? (
            <>
              <h2 className="text-2xl font-bold text-slate-900">
                {mode === "login" ? "Bienvenido de nuevo" : "Crea tu cuenta"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === "login"
                  ? "Inicia sesión para ver tus materias en cualquier dispositivo."
                  : "Solo necesitas un correo y una contraseña."}
              </p>

              <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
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
                      mode === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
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
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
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
              <h2 className="text-2xl font-bold text-slate-900">Bienvenido a UniHub</h2>
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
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
              <p className="mt-4 text-xs text-slate-500">
                Para activar las cuentas y la sincronización, sigue los pasos del archivo README.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
