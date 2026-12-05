begin;

-- One private row per signed-in visitor holding their Scripture Memory data:
-- wording edits, review schedules, added verses and hidden verses.
create table public.scripture_memory_sync (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 500000),
  saved_at bigint not null
);

alter table public.scripture_memory_sync enable row level security;

revoke all on public.scripture_memory_sync from anon, authenticated;
grant select, insert, update on public.scripture_memory_sync to authenticated;

create policy "Read own memory data" on public.scripture_memory_sync
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own memory data" on public.scripture_memory_sync
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own memory data" on public.scripture_memory_sync
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

commit;
