import { BookOpen, CalendarDays, CheckSquare, FolderOpen, Home, Sparkles, Trophy, Wallet, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  /** false: no va en la barra inferior del celular (se abre desde el encabezado). */
  mobile?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Hoy", shortLabel: "Hoy", icon: Home },
  { href: "/materias", label: "Materias y Notas", shortLabel: "Materias", icon: BookOpen },
  { href: "/calendario", label: "Calendario", shortLabel: "Calendario", icon: CalendarDays },
  { href: "/tareas", label: "Tracker de Tareas", shortLabel: "Tareas", icon: CheckSquare },
  { href: "/recursos", label: "Banco de Recursos", shortLabel: "Recursos", icon: FolderOpen },
  { href: "/finanzas", label: "Finanzas", shortLabel: "Finanzas", icon: Wallet },
  { href: "/logros-y-metas", label: "Logros y Metas", shortLabel: "Logros", icon: Trophy },
  { href: "/asistente", label: "Asistente IA", shortLabel: "Asistente", icon: Sparkles, mobile: false },
];

export const MOBILE_NAV_ITEMS = NAV_ITEMS.filter((item) => item.mobile !== false);

export function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
