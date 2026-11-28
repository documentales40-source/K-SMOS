import { GraduationCap } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-nebula to-[#1b8fa0] text-deep shadow-[0_0_18px_-4px_rgba(57,212,226,0.7)]">
        <GraduationCap className="size-5" />
      </div>
      {!compact && <span className="text-lg font-bold tracking-tight text-fg">UniHub</span>}
    </div>
  );
}
