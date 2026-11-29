import { Briefcase, Bus, Gamepad2, GraduationCap, Lightbulb, Shapes, UtensilsCrossed, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "Alimentación": UtensilsCrossed,
  Transporte: Bus,
  "Universidad / Materiales": GraduationCap,
  Ocio: Gamepad2,
  Servicios: Lightbulb,
  "Trabajo / Mesada": Briefcase,
};

export function categoryIcon(category: string): LucideIcon {
  return Object.hasOwn(ICONS, category) ? ICONS[category] : Shapes;
}
