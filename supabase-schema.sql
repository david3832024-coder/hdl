create table if not exists public.run_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  stage integer not null default 1,
  best_score integer not null default 0,
  cleared boolean not null default false,
  lives integer not null default 3,
  last_checkpoint integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, stage)
);

alter table public.run_progress enable row level security;

drop policy if exists "Players can read their own progress" on public.run_progress;
create policy "Players can read their own progress"
on public.run_progress
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Players can insert their own progress" on public.run_progress;
create policy "Players can insert their own progress"
on public.run_progress
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Players can update their own progress" on public.run_progress;
create policy "Players can update their own progress"
on public.run_progress
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create or replace function public.touch_run_progress_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_run_progress_updated_at on public.run_progress;
create trigger touch_run_progress_updated_at
before update on public.run_progress
for each row
execute function public.touch_run_progress_updated_at();
