-- Market-signal reports for Launch My Startup (safe to re-run).
-- Run in Supabase → SQL Editor after setup_startup_projects.sql.

create table if not exists public.startup_stage_outputs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.startup_projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  stage text not null check (
    stage in ('research', 'content', 'offer', 'conversion', 'pack', 'launch')
  ),
  agent_name text not null check (char_length(agent_name) between 1 and 80),
  agent_version text not null check (char_length(agent_version) between 1 and 40),
  status text not null check (
    status in ('ready', 'failed', 'approved', 'rejected', 'superseded')
  ),
  output jsonb not null default '{}'::jsonb,
  warnings text[] not null default '{}',
  error text not null default '' check (char_length(error) <= 500),
  created_at timestamptz not null default now(),
  constraint startup_stage_outputs_object check (jsonb_typeof(output) = 'object')
);

create index if not exists startup_stage_outputs_project_idx
  on public.startup_stage_outputs (project_id, stage, created_at desc);

alter table public.startup_stage_outputs enable row level security;

drop policy if exists "Members manage own startup stage outputs" on public.startup_stage_outputs;
create policy "Members manage own startup stage outputs"
  on public.startup_stage_outputs
  for all
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1
      from public.startup_projects as project
      where project.id = project_id
        and project.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.startup_projects as project
      where project.id = project_id
        and project.user_id = auth.uid()
    )
  );

comment on table public.startup_stage_outputs is
  'Saved agent outputs for a startup project. A ready report is not an approved decision, and it is not a live integration.';
