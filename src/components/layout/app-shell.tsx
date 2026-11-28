"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Cloud, HardDrive, Loader2, LogOut } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { DataProvider, useData } from "@/components/providers/data-provider";
import { IconButton } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { Logo } from "./logo";
import { NAV_ITEMS, isActivePath } from "./nav-items";

function FullScreenLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Loader2 className="size-8 animate-spin text-indigo-500" aria-label="Cargando" />
    </div>
  );
}

function SyncBadge() {
  const { user } = useAuth();
  if (!user) return null;
  return user.isDemo ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
      <HardDrive className="size-3" /> Modo demo
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
      <Cloud className="size-3" /> Sincronizado
    </span>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
      <div className="px-5 py-5">
        <Logo />
      </div>
      <nav className="flex-1 space-y-1 px-3" aria-label="Principal">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              <item.icon className="size-5 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.soon && (
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                  {item.soon}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-100 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-800">{user?.email ?? "Usuario demo"}</p>
            <SyncBadge />
          </div>
          <IconButton label="Cerrar sesión" onClick={() => void signOut()}>
            <LogOut className="size-5" />
          </IconButton>
        </div>
      </div>
    </aside>
  );
}

function MobileHeader() {
  const { signOut } = useAuth();
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/70 bg-white/85 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur md:hidden">
      <Logo />
      <div className="flex items-center gap-1">
        <SyncBadge />
        <IconButton label="Cerrar sesión" onClick={() => void signOut()}>
          <LogOut className="size-5" />
        </IconButton>
      </div>
    </header>
  );
}

function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-6">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 px-0.5 py-2 text-[10px] font-medium transition-colors",
                  active ? "text-indigo-600" : "text-slate-500",
                  item.soon && !active && "opacity-60",
                )}
              >
                <span className={cn("rounded-full px-3 py-1 transition-colors", active && "bg-indigo-50")}>
                  <item.icon className="size-5" />
                </span>
                <span className="w-full truncate text-center">{item.shortLabel}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function DataErrorBanner() {
  const { error, refresh } = useData();
  if (!error) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <span>No se pudieron cargar tus datos: {error}</span>
      <button className="font-semibold underline" onClick={() => void refresh()}>
        Reintentar
      </button>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) return <FullScreenLoader />;

  return (
    <DataProvider>
      <Sidebar />
      <MobileHeader />
      <div className="md:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 md:pb-10 md:pt-8 lg:px-10">
          <DataErrorBanner />
          {children}
        </main>
      </div>
      <BottomNav />
    </DataProvider>
  );
}
