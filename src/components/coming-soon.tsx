import { Sparkles, type LucideIcon } from "lucide-react";
import { Card, PageHeader } from "@/components/ui/card";

export function ComingSoon({
  title,
  phase,
  icon: Icon,
  features,
}: {
  title: string;
  phase: string;
  icon: LucideIcon;
  features: string[];
}) {
  return (
    <>
      <PageHeader title={title} />
      <Card className="flex flex-col items-center py-12 text-center">
        <div className="mb-4 flex size-16 items-center justify-center rounded-3xl bg-nebula/15 text-nebula">
          <Icon className="size-8" />
        </div>
        <span className="mb-3 inline-flex items-center gap-1 rounded-full bg-nebula/10 px-3 py-1 text-xs font-semibold text-nebula">
          <Sparkles className="size-3.5" /> Próximamente · {phase}
        </span>
        <h2 className="text-lg font-semibold text-fg">Estamos construyendo este módulo</h2>
        <ul className="mt-4 space-y-1.5 text-sm text-muted">
          {features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </Card>
    </>
  );
}
