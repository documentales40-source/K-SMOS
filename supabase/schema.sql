-- =========================================================
-- UniHub · Fase 1 · Esquema de base de datos para Supabase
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
  color       text not null default '#6366f1' check (color ~ '^#[0-9a-fA-F]{6}$'),
  uv          smallint not null default 4 check (uv between 1 and 99),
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

-- ---------- Tiempo real (sincronización PC <-> celular) ----------
do $$
declare
  t text;
begin
  foreach t in array array['academic_cycles', 'subjects', 'evaluations'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
