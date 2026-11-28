import type { SupabaseClient } from "@supabase/supabase-js";
import type { Repository, Snapshot, TableName, TableRows } from "./repository";

const TABLES: TableName[] = ["academic_cycles", "subjects", "evaluations"];

function normalize<K extends TableName>(table: K, row: TableRows[K]): TableRows[K] {
  if (table === "subjects") {
    const subject = row as TableRows["subjects"];
    return { ...subject, credits: subject.credits === null ? null : Number(subject.credits) } as TableRows[K];
  }
  if (table === "evaluations") {
    const evaluation = row as TableRows["evaluations"];
    return {
      ...evaluation,
      weight: Number(evaluation.weight),
      grade: evaluation.grade === null ? null : Number(evaluation.grade),
    } as TableRows[K];
  }
  return row;
}

const PAGE_SIZE = 1000;

async function selectAll<K extends TableName>(client: SupabaseClient, table: K): Promise<TableRows[K][]> {
  const rows: TableRows[K][] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from(table)
      .select("*")
      .order("created_at")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as TableRows[K][]));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

export function createSupabaseRepository(client: SupabaseClient, userId: string): Repository {
  const knownIds = new Set<string>();
  return {
    async loadAll(): Promise<Snapshot> {
      const [cycles, subjects, evaluations] = await Promise.all([
        selectAll(client, "academic_cycles"),
        selectAll(client, "subjects"),
        selectAll(client, "evaluations"),
      ]);
      knownIds.clear();
      for (const row of [...cycles, ...subjects, ...evaluations]) knownIds.add(row.id);
      return {
        cycles,
        subjects: subjects.map((row) => normalize("subjects", row)),
        evaluations: evaluations.map((row) => normalize("evaluations", row)),
      };
    },

    async insert(table, values) {
      const { data, error } = await client.from(table).insert(values as Record<string, unknown>).select().single();
      if (error) throw error;
      return normalize(table, data);
    },

    async update(table, id, patch) {
      const { data, error } = await client.from(table).update(patch as Record<string, unknown>).eq("id", id).select().single();
      if (error) throw error;
      return normalize(table, data);
    },

    async remove(table, id) {
      const { error } = await client.from(table).delete().eq("id", id);
      if (error) throw error;
    },

    async setActiveCycle(id) {
      const { error } = await client.rpc("set_active_cycle", { target: id });
      if (error) throw error;
    },

    subscribe(onChange) {
      const channel = client.channel(`unihub-${userId}`);
      const filter = `user_id=eq.${userId}`;
      for (const table of TABLES) {
        channel
          .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, () => onChange())
          .on("postgres_changes", { event: "UPDATE", schema: "public", table, filter }, () => onChange())
          // Supabase no puede filtrar DELETE (con RLS solo envía el id): se ignoran los ids ajenos.
          .on("postgres_changes", { event: "DELETE", schema: "public", table }, (payload) => {
            const id = (payload.old as { id?: string }).id;
            if (id && knownIds.has(id)) onChange();
          });
      }
      channel.subscribe();
      return () => {
        void client.removeChannel(channel);
      };
    },
  };
}
