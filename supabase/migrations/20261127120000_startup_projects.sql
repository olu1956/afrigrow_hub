-- Launch My Startup workspace: one member can keep several startup projects.
-- The existing startup_drafts table (one written draft per member) is unchanged.

create table if not exists public.startup_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  status text not null default 'draft' check (
    status in ('draft', 'in_progress', 'paused', 'archived')
  ),
  current_stage text not null default 'intake' check (
    current_stage in (
      'intake',
      'research',
      'content',
      'offer',
      'conversion',
      'pack',
      'launch'
    )
  ),
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint startup_projects_context_object check (jsonb_typeof(context) = 'object')
);

create index if not exists startup_projects_user_updated_idx
  on public.startup_projects (user_id, updated_at desc);

alter table public.startup_projects enable row level security;

drop policy if exists "Members manage own startup projects" on public.startup_projects;
create policy "Members manage own startup projects"
  on public.startup_projects
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.set_startup_projects_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists startup_projects_set_updated_at on public.startup_projects;
create trigger startup_projects_set_updated_at
  before update on public.startup_projects
  for each row
  execute function public.set_startup_projects_updated_at();

create or replace function public.limit_startup_projects()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (
    select count(*)
    from public.startup_projects
    where user_id = new.user_id
  ) >= 12 then
    raise exception 'Startup project limit reached';
  end if;
  return new;
end;
$$;

drop trigger if exists startup_projects_limit on public.startup_projects;
create trigger startup_projects_limit
  before insert on public.startup_projects
  for each row
  execute function public.limit_startup_projects();

comment on table public.startup_projects is
  'Member-owned startup ideas for Launch My Startup. Agents read this context later. Not a company registration.';
