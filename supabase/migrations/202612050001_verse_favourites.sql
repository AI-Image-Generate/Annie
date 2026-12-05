begin;

create table public.verse_favourites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  verse_id text not null check (verse_id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  primary key (user_id, verse_id)
);

alter table public.verse_favourites enable row level security;

revoke all on public.verse_favourites from anon, authenticated;
grant select, insert, delete on public.verse_favourites to authenticated;

create policy "Read own favourites" on public.verse_favourites
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own favourites" on public.verse_favourites
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Remove own favourites" on public.verse_favourites
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;
