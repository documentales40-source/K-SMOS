import { Loader2 } from "lucide-react";

export function PageLoader() {
  return (
    <div className="flex justify-center py-20">
      <Loader2 className="size-7 animate-spin text-indigo-500" aria-label="Cargando" />
    </div>
  );
}
