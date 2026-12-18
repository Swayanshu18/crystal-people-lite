-- Crystal People (Lite) — Supabase schema
-- Run this once in the Supabase SQL editor, then run seed.sql (optional demo history).

create table if not exists public.reviews (
  id              uuid primary key default gen_random_uuid(),
  employee_id     text        not null,
  employee_name   text        not null,
  manager_id      text        not null,
  manager_name    text        not null,
  review_month    date        not null check (extract(day from review_month) = 1),
  output_quality  smallint    not null check (output_quality between 1 and 5),
  attendance      smallint    not null check (attendance     between 1 and 5),
  teamwork        smallint    not null check (teamwork       between 1 and 5),
  overall_score   numeric(3,2) generated always as
                    (round((output_quality + attendance + teamwork)::numeric / 3, 2)) stored,
  comment         text        not null check (char_length(comment) between 1 and 4000),
  ai_assisted     boolean     not null default false,  -- manager applied the AI coach's rewrite
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- exactly one review per employee per month
  constraint reviews_employee_month_key unique (employee_id, review_month)
);

create index if not exists reviews_employee_month_idx
  on public.reviews (employee_id, review_month desc);

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists reviews_touch_updated_at on public.reviews;
create trigger reviews_touch_updated_at
  before update on public.reviews
  for each row execute function public.touch_updated_at();

-- Row Level Security.
-- The brief allows hardcoded users (no auth system), so the browser talks to
-- Supabase with the anon key and these policies are intentionally open for
-- select/insert/update. Deletes are NOT allowed. In production, switch to
-- Supabase Auth and scope rows with auth.uid() (see docs/TECHNICAL.md).
alter table public.reviews enable row level security;

drop policy if exists "prototype read"   on public.reviews;
drop policy if exists "prototype insert" on public.reviews;
drop policy if exists "prototype update" on public.reviews;

create policy "prototype read"   on public.reviews for select to anon using (true);
create policy "prototype insert" on public.reviews for insert to anon with check (true);
create policy "prototype update" on public.reviews for update to anon using (true) with check (true);
