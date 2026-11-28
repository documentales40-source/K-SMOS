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

export function createSupabaseRepository(client: SupabaseClient, userId: string): Repository {
  return {
    async loadAll(): Promise<Snapshot> {
      const [cycles, subjects, evaluations] = await Promise.all([
        client.from("academic_cycles").select("*").order("created_at"),
        client.from("subjects").select("*").order("created_at"),
        client.from("evaluations").select("*").order("created_at"),
      ]);
      for (const result of [cycles, subjects, evaluations]) {
        if (result.error) throw result.error;
      }
      return {
        cycles: cycles.data ?? [],
        subjects: (subjects.data ?? []).map((row) => normalize("subjects", row)),
        evaluations: (evaluations.data ?? []).map((row) => normalize("evaluations", row)),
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
      for (const table of TABLES) {
        channel.on(
          "postgres_changes",
          { event: "*", schema: "public", table, filter: `user_id=eq.${userId}` },
          () => onChange(),
        );
      }
      channel.subscribe();
      return () => {
        void client.removeChannel(channel);
      };
    },
  };
}
