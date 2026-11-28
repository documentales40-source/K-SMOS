"use client";

import { useState } from "react";
import { Check, ChevronDown, Pencil, Plus, Trash2, X } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button, IconButton } from "@/components/ui/button";
import { FormError, Input } from "@/components/ui/form";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { cn } from "@/lib/cn";
import type { AcademicCycle } from "@/lib/types";

export function CycleManager({ open, onClose }: { open: boolean; onClose(): void }) {
  const { cycles, subjects, createCycle, renameCycle, deleteCycle, setActiveCycle } = useData();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [toDelete, setToDelete] = useState<AcademicCycle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const guard = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return setError("Escribe un nombre para el ciclo, por ejemplo: Ciclo 02-2026.");
    void guard(async () => {
      await createCycle(name, cycles.length === 0 || !cycles.some((c) => c.is_active));
      setNewName("");
    });
  };

  const handleRename = (cycle: AcademicCycle) => {
    const name = editName.trim();
    if (!name) return setError("El nombre no puede quedar vacío.");
    void guard(async () => {
      await renameCycle(cycle.id, name);
      setEditingId(null);
    });
  };

  const sorted = [...cycles].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <>
      <Modal open={open && !toDelete} onClose={onClose} title="Ciclos académicos">
        <div className="space-y-4">
          <form onSubmit={handleCreate} className="flex gap-2">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej. Ciclo 02-2026"
              maxLength={80}
              aria-label="Nombre del nuevo ciclo"
            />
            <Button type="submit" loading={busy} className="shrink-0">
              <Plus className="size-4" /> Crear
            </Button>
          </form>
          <FormError message={error} />
          {sorted.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">Aún no tienes ciclos. Crea el primero arriba.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
              {sorted.map((cycle) => {
                const count = subjects.filter((s) => s.cycle_id === cycle.id).length;
                const editing = editingId === cycle.id;
                return (
                  <li key={cycle.id} className="flex items-center gap-2 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => !cycle.is_active && void guard(() => setActiveCycle(cycle.id))}
                      aria-label={cycle.is_active ? "Ciclo activo" : `Marcar ${cycle.name} como activo`}
                      title={cycle.is_active ? "Ciclo activo" : "Marcar como activo"}
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        cycle.is_active ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 hover:border-indigo-400",
                      )}
                    >
                      {cycle.is_active && <Check className="size-3.5" />}
                    </button>
                    {editing ? (
                      <form
                        className="flex flex-1 items-center gap-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRename(cycle);
                        }}
                      >
                        <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={80} autoFocus />
                        <IconButton label="Guardar nombre" type="submit">
                          <Check className="size-4" />
                        </IconButton>
                        <IconButton label="Cancelar" onClick={() => setEditingId(null)}>
                          <X className="size-4" />
                        </IconButton>
                      </form>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">{cycle.name}</p>
                          <p className="text-xs text-slate-500">
                            {count} {count === 1 ? "materia" : "materias"}
                            {cycle.is_active && " · Activo"}
                          </p>
                        </div>
                        <IconButton
                          label="Renombrar"
                          onClick={() => {
                            setEditingId(cycle.id);
                            setEditName(cycle.name);
                          }}
                        >
                          <Pencil className="size-4" />
                        </IconButton>
                        <IconButton label="Eliminar" onClick={() => setToDelete(cycle)} className="hover:text-red-600">
                          <Trash2 className="size-4" />
                        </IconButton>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-xs text-slate-500">Toca el círculo para marcar el ciclo que estás cursando ahora.</p>
        </div>
      </Modal>
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar ciclo"
        message={
          <>
            Se eliminará <strong>{toDelete?.name}</strong> junto con todas sus materias y notas. Esta acción no se puede
            deshacer.
          </>
        }
        onConfirm={() => deleteCycle(toDelete!.id)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}

export function CycleSwitcher({ onOpen }: { onOpen(): void }) {
  const { activeCycle } = useData();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
    >
      {activeCycle?.name ?? "Sin ciclo activo"}
      <ChevronDown className="size-4 text-slate-400" />
    </button>
  );
}
