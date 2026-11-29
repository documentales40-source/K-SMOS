"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { DEMO_USER_ID } from "@/lib/data/demo-repository";

const DEMO_SESSION_KEY = "kosmos-demo-session";
const LEGACY_DEMO_SESSION_KEY = "unihub-demo-session";

export interface AppUser {
  id: string;
  email: string | null;
  isDemo: boolean;
}

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  supabaseEnabled: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  enterDemo(): void;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const demoUser: AppUser = { id: DEMO_USER_ID, email: null, isDemo: true };

const translateAuthError = (message: string) => {
  if (/Invalid login credentials/i.test(message)) return "Correo o contraseña incorrectos.";
  if (/Email not confirmed/i.test(message)) return "Debes confirmar tu correo antes de entrar. Revisa tu bandeja de entrada.";
  if (/already registered/i.test(message)) return "Ese correo ya tiene una cuenta. Inicia sesión.";
  if (/Password should be at least/i.test(message)) return "La contraseña debe tener al menos 6 caracteres.";
  if (/rate limit/i.test(message)) return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
  if (/Failed to fetch/i.test(message)) return "No hay conexión con el servidor. Revisa tu internet.";
  return message;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setUser(localStorage.getItem(DEMO_SESSION_KEY) ?? localStorage.getItem(LEGACY_DEMO_SESSION_KEY) ? demoUser : null);
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user;
      setUser(sessionUser ? { id: sessionUser.id, email: sessionUser.email ?? null, isDemo: false } : null);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user;
      setUser(sessionUser ? { id: sessionUser.id, email: sessionUser.email ?? null, isDemo: false } : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const supabase = getSupabase();
    if (!supabase) throw new Error("Supabase no está configurado.");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(translateAuthError(error.message));
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const supabase = getSupabase();
    if (!supabase) throw new Error("Supabase no está configurado.");
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw new Error(translateAuthError(error.message));
    return { needsConfirmation: !data.session };
  }, []);

  const enterDemo = useCallback(() => {
    localStorage.setItem(DEMO_SESSION_KEY, "1");
    setUser(demoUser);
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
    localStorage.removeItem(DEMO_SESSION_KEY);
    localStorage.removeItem(LEGACY_DEMO_SESSION_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, supabaseEnabled: isSupabaseConfigured, signIn, signUp, enterDemo, signOut }),
    [user, loading, signIn, signUp, enterDemo, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return context;
}
