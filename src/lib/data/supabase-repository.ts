import type { SupabaseClient } from "@supabase/supabase-js";
import { safeFileName } from "../resources";
import type { Bucket, Repository, Snapshot, TableName, TableRows } from "./repository";

const TABLES: TableName[] = [
  "academic_cycles",
  "subjects",
  "evaluations",
  "tasks",
  "resources",
  "transactions",
  "budgets",
  "savings_goals",
  "academic_targets",
  "goals",
  "achievements",
  "calendar_events",
  "class_sessions",
];
const SIGNED_URL_SECONDS = 60 * 10;

function normalize<K extends TableName>(table: K, row: TableRows[K]): TableRows[K] {
  if (table === "subjects") {
    const subject = row as TableRows["subjects"];
    return {
      ...subject,
      uv: Number(subject.uv),
      final_grade: subject.final_grade == null ? null : Number(subject.final_grade),
    } as TableRows[K];
  }
  if (table === "evaluations") {
    const evaluation = row as TableRows["evaluations"];
    return {
      ...evaluation,
      weight: Number(evaluation.weight),
      grade: evaluation.grade === null ? null : Number(evaluation.grade),
    } as TableRows[K];
  }
  if (table === "calendar_events") {
    const event = row as TableRows["calendar_events"];
    return { ...event, start_time: event.start_time ? event.start_time.slice(0, 5) : null } as TableRows[K];
  }
  if (table === "class_sessions") {
    const session = row as TableRows["class_sessions"];
    return {
      ...session,
      weekday: Number(session.weekday),
      start_time: session.start_time.slice(0, 5),
      end_time: session.end_time.slice(0, 5),
    } as TableRows[K];
  }
  if (table === "tasks") {
    const task = row as TableRows["tasks"];
    return { ...task, progress: Number(task.progress) } as TableRows[K];
  }
  if (table === "resources") {
    const resource = row as TableRows["resources"];
    return {
      ...resource,
      file_size: resource.file_size === null ? null : Number(resource.file_size),
      tags: resource.tags ?? [],
    } as TableRows[K];
  }
  // PostgREST devuelve numeric como texto.
  if (table === "transactions") {
    const transaction = row as TableRows["transactions"];
    return { ...transaction, amount: Number(transaction.amount) } as TableRows[K];
  }
  if (table === "budgets") {
    const budget = row as TableRows["budgets"];
    return { ...budget, monthly_limit: Number(budget.monthly_limit) } as TableRows[K];
  }
  if (table === "savings_goals") {
    const goal = row as TableRows["savings_goals"];
    return { ...goal, target_amount: Number(goal.target_amount), current_amount: Number(goal.current_amount) } as TableRows[K];
  }
  if (table === "academic_targets") {
    const target = row as TableRows["academic_targets"];
    const num = (value: number | null) => (value === null ? null : Number(value));
    return { ...target, target_cycle_average: num(target.target_cycle_average), target_cum: num(target.target_cum) } as TableRows[K];
  }
  if (table === "goals") {
    const goal = row as TableRows["goals"];
    return {
      ...goal,
      kind: goal.kind ?? "personal",
      target_value: goal.target_value == null ? null : Number(goal.target_value),
      progress: Number(goal.progress),
      milestones: Array.isArray(goal.milestones) ? goal.milestones : [] } as TableRows[K];
  }
  if (table === "achievements") {
    const achievement = row as TableRows["achievements"];
    return { ...achievement, file_size: achievement.file_size === null ? null : Number(achievement.file_size) } as TableRows[K];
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
      const [cycles, subjects, evaluations, tasks, resources, transactions, budgets, savingsGoals, academicTargets, goals, achievements, calendarEvents, classSessions] = await Promise.all([
        selectAll(client, "academic_cycles"),
        selectAll(client, "subjects"),
        selectAll(client, "evaluations"),
        selectAll(client, "tasks"),
        selectAll(client, "resources"),
        selectAll(client, "transactions"),
        selectAll(client, "budgets"),
        selectAll(client, "savings_goals"),
        selectAll(client, "academic_targets"),
        selectAll(client, "goals"),
        selectAll(client, "achievements"),
        selectAll(client, "calendar_events"),
        selectAll(client, "class_sessions"),
      ]);
      knownIds.clear();
      for (const row of [
        ...cycles, ...subjects, ...evaluations, ...tasks, ...resources, ...transactions, ...budgets, ...savingsGoals,
        ...academicTargets, ...goals, ...achievements, ...calendarEvents, ...classSessions,
      ]) knownIds.add(row.id);
      return {
        cycles,
        subjects: subjects.map((row) => normalize("subjects", row)),
        evaluations: evaluations.map((row) => normalize("evaluations", row)),
        tasks: tasks.map((row) => normalize("tasks", row)),
        resources: resources.map((row) => normalize("resources", row)),
        transactions: transactions.map((row) => normalize("transactions", row)),
        budgets: budgets.map((row) => normalize("budgets", row)),
        savingsGoals: savingsGoals.map((row) => normalize("savings_goals", row)),
        academicTargets: academicTargets.map((row) => normalize("academic_targets", row)),
        goals: goals.map((row) => normalize("goals", row)),
        achievements: achievements.map((row) => normalize("achievements", row)),
        calendarEvents: calendarEvents.map((row) => normalize("calendar_events", row)),
        classSessions: classSessions.map((row) => normalize("class_sessions", row)),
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

    async addToGoal(id, delta) {
      const { data, error } = await client.rpc("add_to_savings_goal", { goal: id, delta });
      if (error) throw error;
      return normalize("savings_goals", data as TableRows["savings_goals"]);
    },

    async uploadFile(file, bucket: Bucket = "resources") {
      const path = `${userId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
      const { error } = await client.storage.from(bucket).upload(path, file, {
        contentType: file.type || undefined,
        upsert: false,
      });
      if (error) throw error;
      return path;
    },

    async fileUrl(path, downloadName, bucket: Bucket = "resources") {
      const { data, error } = await client.storage.from(bucket).createSignedUrl(path, SIGNED_URL_SECONDS);
      if (error) throw error;
      // El SDK codifica dos veces la opción `download` (Guía.pdf → Gu%C3%ADa.pdf), así que se agrega aquí.
      return downloadName
        ? `${data.signedUrl}&download=${encodeURIComponent(downloadName)}`
        : data.signedUrl;
    },

    async removeFile(path, bucket: Bucket = "resources") {
      const { error } = await client.storage.from(bucket).remove([path]);
      if (error) throw error;
    },

    subscribe(onChange) {
      const channel = client.channel(`kosmos-${userId}`);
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
