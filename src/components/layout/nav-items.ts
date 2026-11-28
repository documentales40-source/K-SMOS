import { BookOpen, CalendarDays, CheckSquare, FolderOpen, Home, Wallet, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  soon?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Hoy", shortLabel: "Hoy", icon: Home },
  { href: "/materias", label: "Materias y Notas", shortLabel: "Materias", icon: BookOpen },
  { href: "/calendario", label: "Calendario", shortLabel: "Calendario", icon: CalendarDays },
  { href: "/tareas", label: "Tracker de Tareas", shortLabel: "Tareas", icon: CheckSquare, soon: "Fase 2" },
  { href: "/recursos", label: "Banco de Recursos", shortLabel: "Recursos", icon: FolderOpen, soon: "Fase 2" },
  { href: "/finanzas", label: "Finanzas", shortLabel: "Finanzas", icon: Wallet, soon: "Fase 3" },
];

export function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
