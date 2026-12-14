-- =========================================================
-- KÓSMOS · Esquema de base de datos para Supabase (Fases 1, 2 y 3)
-- Copia todo este archivo en Supabase > SQL Editor > Run.
-- Se puede ejecutar varias veces sin romper nada.
-- =========================================================

create extension if not exists "pgcrypto";

-- ---------- Ciclos académicos ----------
create table if not exists public.academic_cycles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  is_active   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Solo un ciclo activo por usuario.
create unique index if not exists academic_cycles_one_active_per_user
  on public.academic_cycles (user_id) where is_active;

-- ---------- Materias ----------
create table if not exists public.subjects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cycle_id    uuid not null references public.academic_cycles (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  code        text check (code is null or char_length(code) <= 30),
  color       text not null default '#39d4e2' check (color ~ '^#[0-9a-fA-F]{6}$'),
  uv          smallint not null default 4 check (uv between 1 and 99),
  -- Nota final registrada a mano (materias de ciclos pasados). Si es null se usa el promedio de las actividades.
  final_grade numeric(4,2) check (final_grade is null or (final_grade >= 0 and final_grade <= 10)),
  created_at  timestamptz not null default now()
);
-- Migración segura: bases creadas antes usaban "credits" (decimal opcional); se pasa a "uv" entero.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'subjects' and column_name = 'credits'
  ) then
    alter table public.subjects drop constraint if exists subjects_credits_check;
    alter table public.subjects rename column credits to uv;
    alter table public.subjects
      alter column uv type smallint using greatest(1, least(99, round(coalesce(uv, 4))))::smallint,
      alter column uv set default 4,
      alter column uv set not null;
    alter table public.subjects add constraint subjects_uv_check check (uv between 1 and 99);
  end if;
end $$;

-- Migración segura: nota final opcional para el Promedio Global de Carrera (CUM).
alter table public.subjects
  add column if not exists final_grade numeric(4,2)
  check (final_grade is null or (final_grade >= 0 and final_grade <= 10));

create index if not exists subjects_user_idx on public.subjects (user_id);
create index if not exists subjects_cycle_idx on public.subjects (cycle_id);

-- ---------- Actividades evaluadas ----------
create table if not exists public.evaluations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id  uuid not null references public.subjects (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  weight      numeric(5,2) not null check (weight > 0 and weight <= 100),
  grade       numeric(4,2) check (grade is null or (grade >= 0 and grade <= 10)),
  due_date    date,
  created_at  timestamptz not null default now()
);
create index if not exists evaluations_user_idx on public.evaluations (user_id);
create index if not exists evaluations_subject_idx on public.evaluations (subject_id);
create index if not exists evaluations_due_date_idx on public.evaluations (user_id, due_date);

-- La suma de porcentajes de una materia no puede pasar de 100%.
create or replace function public.check_evaluation_weights()
returns trigger
language plpgsql
as $$
declare
  total numeric;
begin
  -- Bloquea la materia para que dos guardados simultáneos no superen el 100%.
  perform 1 from public.subjects where id = new.subject_id for update;

  select coalesce(sum(weight), 0) into total
  from public.evaluations
  where subject_id = new.subject_id and id <> new.id;

  if total + new.weight > 100 then
    raise exception 'La suma de porcentajes de la materia no puede superar 100%% (disponible: % %%)',
      100 - total
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists evaluations_weight_limit on public.evaluations;
create trigger evaluations_weight_limit
  before insert or update of weight, subject_id on public.evaluations
  for each row execute function public.check_evaluation_weights();

-- ---------- Seguridad: cada usuario solo ve y edita sus datos ----------
-- Los proyectos nuevos de Supabase no dan permisos por defecto a las tablas creadas por SQL.
revoke all on public.academic_cycles, public.subjects, public.evaluations from anon;
grant select, insert, update, delete on public.academic_cycles, public.subjects, public.evaluations to authenticated;

alter table public.academic_cycles enable row level security;
alter table public.subjects        enable row level security;
alter table public.evaluations     enable row level security;

drop policy if exists "academic_cycles_own" on public.academic_cycles;
create policy "academic_cycles_own" on public.academic_cycles
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "subjects_own" on public.subjects;
create policy "subjects_own" on public.subjects
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.academic_cycles c where c.id = cycle_id and c.user_id = auth.uid())
  );

drop policy if exists "evaluations_own" on public.evaluations;
create policy "evaluations_own" on public.evaluations
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())
  );

-- Cambia el ciclo activo en un solo paso.
create or replace function public.set_active_cycle(target uuid)
returns void
language plpgsql
security invoker
as $$
begin
  if not exists (select 1 from public.academic_cycles where id = target and user_id = auth.uid()) then
    raise exception 'El ciclo ya no existe' using errcode = 'no_data_found';
  end if;
  update public.academic_cycles set is_active = false
    where user_id = auth.uid() and is_active and id <> target;
  update public.academic_cycles set is_active = true
    where user_id = auth.uid() and id = target;
end;
$$;

grant execute on function public.set_active_cycle(uuid) to authenticated;

-- =========================================================
-- Fase 2 · Tareas y Banco de Recursos
-- =========================================================

-- ---------- Tareas ----------
create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id   uuid references public.subjects (id) on delete set null,
  title        text not null check (char_length(title) between 1 and 200),
  description  text check (description is null or char_length(description) <= 2000),
  due_date     date,
  priority     text not null default 'media' check (priority in ('alta', 'media', 'baja')),
  progress     smallint not null default 0 check (progress between 0 and 100),
  status       text not null default 'pendiente' check (status in ('pendiente', 'en_progreso', 'completada')),
  created_at   timestamptz not null default now()
);
create index if not exists tasks_user_idx on public.tasks (user_id);
create index if not exists tasks_subject_idx on public.tasks (subject_id);

-- El estado siempre sigue al avance: 0% pendiente, 1-99% en progreso, 100% completada.
create or replace function public.sync_task_status()
returns trigger
language plpgsql
as $$
begin
  new.status := case
    when new.progress >= 100 then 'completada'
    when new.progress > 0 then 'en_progreso'
    else 'pendiente'
  end;
  return new;
end;
$$;

drop trigger if exists tasks_sync_status on public.tasks;
create trigger tasks_sync_status
  before insert or update of progress, status on public.tasks
  for each row execute function public.sync_task_status();

-- ---------- Recursos ----------
create table if not exists public.resources (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id    uuid references public.subjects (id) on delete set null,
  title         text not null check (char_length(title) between 1 and 200),
  type          text not null check (type in ('archivo', 'enlace')),
  file_url      text check (file_url is null or file_url ~* '^https?://'),
  storage_path  text,
  file_name     text,
  file_size     bigint check (file_size is null or file_size >= 0),
  mime_type     text,
  tags          text[] not null default '{}',
  created_at    timestamptz not null default now(),
  constraint resources_type_source check (
    (type = 'enlace' and file_url is not null and storage_path is null)
    or (type = 'archivo' and storage_path is not null)
  )
);
create index if not exists resources_user_idx on public.resources (user_id);
create index if not exists resources_subject_idx on public.resources (subject_id);

revoke all on public.tasks, public.resources from anon;
grant select, insert, update, delete on public.tasks, public.resources to authenticated;

alter table public.tasks     enable row level security;
alter table public.resources enable row level security;

drop policy if exists "tasks_own" on public.tasks;
create policy "tasks_own" on public.tasks
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (subject_id is null or exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()))
  );

drop policy if exists "resources_own" on public.resources;
create policy "resources_own" on public.resources
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (subject_id is null or exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()))
    -- Los archivos solo pueden apuntar a la carpeta propia: "<user_id>/...".
    and (storage_path is null or split_part(storage_path, '/', 1) = auth.uid()::text)
  );

-- ---------- Storage: bucket privado "resources" ----------
-- Cada archivo se guarda en "<user_id>/<nombre>"; solo su dueño puede verlo, subirlo o borrarlo.
insert into storage.buckets (id, name, public, file_size_limit)
values ('resources', 'resources', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "resources_files_select" on storage.objects;
create policy "resources_files_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "resources_files_insert" on storage.objects;
create policy "resources_files_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "resources_files_update" on storage.objects;
create policy "resources_files_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "resources_files_delete" on storage.objects;
create policy "resources_files_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text);

-- =========================================================
-- Fase 3 · Finanzas personales (montos exactos en USD con numeric(10,2))
-- =========================================================

-- ---------- Movimientos (ingresos y gastos) ----------
create table if not exists public.transactions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type         text not null check (type in ('ingreso', 'gasto')),
  amount       numeric(10,2) not null check (amount > 0),
  category     text not null check (char_length(category) between 1 and 60),
  description  text check (description is null or char_length(description) <= 300),
  date         date not null default current_date,
  created_at   timestamptz not null default now()
);
create index if not exists transactions_user_date_idx on public.transactions (user_id, date);

-- ---------- Presupuestos mensuales por categoría ----------
create table if not exists public.budgets (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category       text not null check (char_length(category) between 1 and 60),
  monthly_limit  numeric(10,2) not null check (monthly_limit > 0),
  month          text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  created_at     timestamptz not null default now(),
  constraint budgets_unique_category_month unique (user_id, category, month)
);

-- ---------- Metas de ahorro ----------
create table if not exists public.savings_goals (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 120),
  target_amount   numeric(10,2) not null check (target_amount > 0),
  current_amount  numeric(10,2) not null default 0 check (current_amount >= 0),
  deadline        date,
  created_at      timestamptz not null default now()
);
create index if not exists savings_goals_user_idx on public.savings_goals (user_id);

revoke all on public.transactions, public.budgets, public.savings_goals from anon;
grant select, insert, update, delete on public.transactions, public.budgets, public.savings_goals to authenticated;

alter table public.transactions  enable row level security;
alter table public.budgets       enable row level security;
alter table public.savings_goals enable row level security;

drop policy if exists "transactions_own" on public.transactions;
create policy "transactions_own" on public.transactions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "budgets_own" on public.budgets;
create policy "budgets_own" on public.budgets
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "savings_goals_own" on public.savings_goals;
create policy "savings_goals_own" on public.savings_goals
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Abono atómico: dos dispositivos abonando a la vez no se pisan. Corre con los permisos (y RLS) del usuario.
create or replace function public.add_to_savings_goal(goal uuid, delta numeric)
returns public.savings_goals
language plpgsql
security invoker
set search_path = public
as $$
declare
  result public.savings_goals;
begin
  update public.savings_goals
     set current_amount = current_amount + round(delta, 2)
   where id = goal and user_id = auth.uid()
  returning * into result;
  if result.id is null then
    raise exception 'La meta ya no existe.';
  end if;
  return result;
end;
$$;

revoke all on function public.add_to_savings_goal(uuid, numeric) from public, anon;
grant execute on function public.add_to_savings_goal(uuid, numeric) to authenticated;

-- ---------- Tiempo real (sincronización PC <-> celular) ----------
do $$
declare
  t text;
begin
  foreach t in array array['academic_cycles', 'subjects', 'evaluations', 'tasks', 'resources', 'transactions', 'budgets', 'savings_goals'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- =========================================================
-- Logros y Metas
-- =========================================================

-- ---------- Metas de promedio y fondo personalizado (una fila por usuario) ----------
create table if not exists public.academic_targets (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  target_cycle_average   numeric(4,2) check (target_cycle_average is null or (target_cycle_average >= 0 and target_cycle_average <= 10)),
  target_cum             numeric(4,2) check (target_cum is null or (target_cum >= 0 and target_cum <= 10)),
  goals_background_url   text,
  goals_background_path  text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- ---------- Metas personales ----------
create table if not exists public.goals (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title                   text not null check (char_length(title) between 1 and 160),
  category                text not null default 'otro' check (category in ('certificacion', 'diplomado', 'concurso', 'academico', 'otro')),
  description             text check (description is null or char_length(description) <= 2000),
  motivation_note         text check (motivation_note is null or char_length(motivation_note) <= 1000),
  target_date             date,
  progress                smallint not null default 0 check (progress between 0 and 100),
  status                  text not null default 'en_progreso' check (status in ('en_progreso', 'completada')),
  milestones              jsonb not null default '[]'::jsonb check (jsonb_typeof(milestones) = 'array'),
  celebration_media_url   text,
  celebration_media_path  text,
  celebration_media_type  text check (celebration_media_type is null or celebration_media_type in ('audio', 'video')),
  created_at              timestamptz not null default now()
);
create index if not exists goals_user_idx on public.goals (user_id);

-- Metas académicas: avanzan solas con el promedio de un ciclo, el CUM al cierre de un ciclo o la nota de una evaluación.
-- "on delete set null": si se borra el ciclo o la evaluación, la meta (y su recompensa) sigue ahí hasta que la borres.
alter table public.goals add column if not exists kind text not null default 'personal';
alter table public.goals add column if not exists target_value numeric(4,2);
alter table public.goals add column if not exists cycle_id uuid references public.academic_cycles (id) on delete set null;
alter table public.goals add column if not exists evaluation_id uuid references public.evaluations (id) on delete set null;
alter table public.goals drop constraint if exists goals_kind_check;
alter table public.goals add constraint goals_kind_check
  check (kind in ('personal', 'promedio_ciclo', 'cum', 'evaluacion'));
alter table public.goals drop constraint if exists goals_target_value_check;
alter table public.goals add constraint goals_target_value_check
  check (target_value is null or (target_value >= 0 and target_value <= 10));
alter table public.goals drop constraint if exists goals_academic_target_check;
alter table public.goals add constraint goals_academic_target_check
  check (kind = 'personal' or target_value is not null);
create index if not exists goals_cycle_idx on public.goals (cycle_id);
create index if not exists goals_evaluation_idx on public.goals (evaluation_id);

-- ---------- Logros (certificados, diplomas, concursos, reconocimientos) ----------
create table if not exists public.achievements (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title                text not null check (char_length(title) between 1 and 200),
  issuer               text check (issuer is null or char_length(issuer) <= 200),
  issue_date           date,
  category             text not null default 'certificado' check (category in ('certificado', 'diploma', 'concurso', 'reconocimiento')),
  file_url             text,
  storage_path         text,
  file_name            text,
  file_size            bigint check (file_size is null or file_size >= 0),
  mime_type            text,
  notes                text check (notes is null or char_length(notes) <= 2000),
  is_featured          boolean not null default false,
  trophy_image_url     text,
  trophy_storage_path  text,
  created_at           timestamptz not null default now()
);
create index if not exists achievements_user_idx on public.achievements (user_id);

-- Máximo 3 logros destacados en la vitrina.
create or replace function public.limit_featured_achievements()
returns trigger
language plpgsql
as $$
begin
  if new.is_featured and (
    select count(*) from public.achievements
    where user_id = new.user_id and is_featured and id <> new.id
  ) >= 3 then
    raise exception 'achievements_featured_limit';
  end if;
  return new;
end;
$$;

drop trigger if exists achievements_featured_limit on public.achievements;
create trigger achievements_featured_limit
  before insert or update of is_featured on public.achievements
  for each row execute function public.limit_featured_achievements();

-- Las rutas de archivos siempre deben estar en la carpeta del usuario.
revoke all on public.academic_targets, public.goals, public.achievements from anon;
grant select, insert, update, delete on public.academic_targets, public.goals, public.achievements to authenticated;

alter table public.academic_targets enable row level security;
alter table public.goals            enable row level security;
alter table public.achievements     enable row level security;

drop policy if exists "academic_targets_own" on public.academic_targets;
create policy "academic_targets_own" on public.academic_targets
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (goals_background_path is null or split_part(goals_background_path, '/', 1) = auth.uid()::text)
  );

drop policy if exists "goals_own" on public.goals;
create policy "goals_own" on public.goals
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (celebration_media_path is null or split_part(celebration_media_path, '/', 1) = auth.uid()::text)
    and (cycle_id is null or exists (select 1 from public.academic_cycles c where c.id = cycle_id and c.user_id = auth.uid()))
    and (evaluation_id is null or exists (select 1 from public.evaluations e where e.id = evaluation_id and e.user_id = auth.uid()))
  );

drop policy if exists "achievements_own" on public.achievements;
create policy "achievements_own" on public.achievements
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (storage_path is null or split_part(storage_path, '/', 1) = auth.uid()::text)
    and (trophy_storage_path is null or split_part(trophy_storage_path, '/', 1) = auth.uid()::text)
  );

-- ---------- Storage: bucket privado "achievements" (25 MB por archivo) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('achievements', 'achievements', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "achievements_files_select" on storage.objects;
create policy "achievements_files_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'achievements' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "achievements_files_insert" on storage.objects;
create policy "achievements_files_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'achievements' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "achievements_files_update" on storage.objects;
create policy "achievements_files_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'achievements' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'achievements' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "achievements_files_delete" on storage.objects;
create policy "achievements_files_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'achievements' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Tiempo real ----------
do $$
declare
  t text;
begin
  foreach t in array array['academic_targets', 'goals', 'achievements'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- =====================================================================
-- Recordatorios (notificaciones push)
-- Dispositivos donde el usuario activó los avisos. Solo el servidor
-- (service_role) lee y escribe esta tabla; el navegador nunca la toca.
-- =====================================================================
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  endpoint    text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh      text not null,
  auth        text not null,
  timezone    text not null default 'America/El_Salvador',
  created_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;
-- El aviso diario lee las evaluaciones y tareas pendientes de cada usuario.
grant select on public.subjects, public.evaluations, public.tasks to service_role;

-- =====================================================================
-- Eventos propios del calendario (reuniones, fiestas, cumpleaños…)
-- =====================================================================
create table if not exists public.calendar_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  kind        text not null default 'otro'
              check (kind in ('reunion', 'fiesta', 'cumpleanos', 'personal', 'importante', 'otro')),
  date        date not null,
  start_time  time,
  location    text check (location is null or char_length(location) <= 200),
  notes       text check (notes is null or char_length(notes) <= 2000),
  created_at  timestamptz not null default now()
);
create index if not exists calendar_events_user_date_idx on public.calendar_events (user_id, date);

revoke all on public.calendar_events from anon;
grant select, insert, update, delete on public.calendar_events to authenticated;
grant select on public.calendar_events to service_role;
alter table public.calendar_events enable row level security;

drop policy if exists "calendar_events_own" on public.calendar_events;
create policy "calendar_events_own" on public.calendar_events
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'calendar_events'
  ) then
    alter publication supabase_realtime add table public.calendar_events;
  end if;
end $$;

-- =====================================================================
-- Horario semanal de clases
-- =====================================================================
create table if not exists public.class_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id  uuid not null references public.subjects (id) on delete cascade,
  -- 1 = lunes … 7 = domingo
  weekday     smallint not null check (weekday between 1 and 7),
  start_time  time not null,
  end_time    time not null,
  room        text check (room is null or char_length(room) <= 80),
  created_at  timestamptz not null default now(),
  constraint class_sessions_time_order check (end_time > start_time)
);
create index if not exists class_sessions_user_idx on public.class_sessions (user_id, weekday);
create index if not exists class_sessions_subject_idx on public.class_sessions (subject_id);

revoke all on public.class_sessions from anon;
grant select, insert, update, delete on public.class_sessions to authenticated;
alter table public.class_sessions enable row level security;

drop policy if exists "class_sessions_own" on public.class_sessions;
create policy "class_sessions_own" on public.class_sessions
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid())
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'class_sessions'
  ) then
    alter publication supabase_realtime add table public.class_sessions;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Asistente (Gemini): conversaciones y mensajes, privados por usuario
-- ---------------------------------------------------------------------------
create table if not exists public.assistant_conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists assistant_conversations_user_idx
  on public.assistant_conversations (user_id, updated_at desc);

create table if not exists public.assistant_messages (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid()
                   references auth.users (id) on delete cascade,
  conversation_id  uuid not null references public.assistant_conversations (id) on delete cascade,
  role             text not null check (role in ('user', 'model')),
  content          text not null,
  created_at       timestamptz not null default now()
);
alter table public.assistant_messages
  add column if not exists attachments jsonb not null default '[]'::jsonb;
alter table public.assistant_messages drop constraint if exists assistant_messages_attachments_check;
alter table public.assistant_messages add constraint assistant_messages_attachments_check
  check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 3);
alter table public.assistant_messages drop constraint if exists assistant_messages_content_check;
alter table public.assistant_messages add constraint assistant_messages_content_check
  check (char_length(content) between 1 and 100000);
create index if not exists assistant_messages_conversation_idx
  on public.assistant_messages (conversation_id, created_at);
-- Propuestas de cambio del asistente: qué hizo el usuario con cada una ({"0": "done", "1": "cancelled"}).
alter table public.assistant_messages
  add column if not exists action_status jsonb not null default '{}'::jsonb;
alter table public.assistant_messages drop constraint if exists assistant_messages_action_status_check;
alter table public.assistant_messages add constraint assistant_messages_action_status_check
  check (jsonb_typeof(action_status) = 'object');

-- El mensaje debe pertenecer a una conversación del mismo usuario.
create or replace function public.assistant_message_owner_check()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if not exists (
    select 1 from public.assistant_conversations c
    where c.id = new.conversation_id and c.user_id = new.user_id
  ) then
    raise exception 'conversation not found';
  end if;
  return new;
end $$;

drop trigger if exists assistant_message_owner_check on public.assistant_messages;
create trigger assistant_message_owner_check
  before insert or update on public.assistant_messages
  for each row execute function public.assistant_message_owner_check();

revoke all on public.assistant_conversations, public.assistant_messages from anon;
grant select, insert, update, delete on public.assistant_conversations to authenticated;
grant select, insert, delete on public.assistant_messages to authenticated;
grant update (action_status) on public.assistant_messages to authenticated;
alter table public.assistant_conversations enable row level security;
alter table public.assistant_messages enable row level security;

drop policy if exists "assistant_conversations_own" on public.assistant_conversations;
create policy "assistant_conversations_own" on public.assistant_conversations
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "assistant_messages_own" on public.assistant_messages;
create policy "assistant_messages_own" on public.assistant_messages
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Marca una propuesta como confirmada o cancelada solo si nadie la resolvió antes (evita aplicarla dos veces
-- desde dos dispositivos). Con p_status null se vuelve a dejar pendiente (si guardarla falló).
create or replace function public.assistant_set_action(p_message uuid, p_index int, p_status text)
returns boolean language plpgsql security invoker set search_path = public as $$
declare changed int;
begin
  if p_index < 0 or p_index > 20 then raise exception 'invalid index'; end if;
  if p_status is null then
    update public.assistant_messages set action_status = action_status - p_index::text
    where id = p_message and role = 'model';
  elsif p_status in ('done', 'cancelled') then
    update public.assistant_messages set action_status = action_status || jsonb_build_object(p_index::text, p_status)
    where id = p_message and role = 'model' and not (action_status ? p_index::text);
  else
    raise exception 'invalid status';
  end if;
  get diagnostics changed = row_count;
  return changed > 0;
end $$;
revoke all on function public.assistant_set_action(uuid, int, text) from public, anon;
grant execute on function public.assistant_set_action(uuid, int, text) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['assistant_conversations', 'assistant_messages'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Storage: bucket privado "assistant" (fotos y PDF del chat, 10 MB por archivo) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('assistant', 'assistant', false, 10485760,
        array['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "assistant_files_select" on storage.objects;
create policy "assistant_files_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'assistant' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "assistant_files_insert" on storage.objects;
create policy "assistant_files_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'assistant' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "assistant_files_delete" on storage.objects;
create policy "assistant_files_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'assistant' and (storage.foldername(name))[1] = auth.uid()::text);
