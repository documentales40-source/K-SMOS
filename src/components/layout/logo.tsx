import { GraduationCap } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
        <GraduationCap className="size-5" />
      </div>
      {!compact && <span className="text-lg font-bold tracking-tight text-slate-900">UniHub</span>}
    </div>
  );
}
