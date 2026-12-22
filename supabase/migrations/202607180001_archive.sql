-- 관리자만 소유자 한 명을 등록한다.
create table public.archive_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid unique not null references auth.users(id)
);
create table public.recipe_archive (
  user_id uuid primary key references public.archive_owner(user_id),
  revision integer not null default 0,
  recipes jsonb not null default '[]' check (jsonb_typeof(recipes) = 'array')
);
alter table public.archive_owner enable row level security;
alter table public.recipe_archive enable row level security;
revoke all on public.archive_owner, public.recipe_archive from public, anon, authenticated;
grant select on public.archive_owner, public.recipe_archive to authenticated;
grant update (recipes, revision) on public.recipe_archive to authenticated;
create policy own_identity on public.archive_owner for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_archive on public.recipe_archive for select to authenticated
  using (user_id = (select auth.uid()));
create policy edit_archive on public.recipe_archive for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-originals', 'recipe-originals', false, 8000000, array['image/png','image/jpeg','image/webp']);
create policy recipe_photo_select on storage.objects for select to authenticated
  using (bucket_id = 'recipe-originals' and exists (
    select 1 from public.archive_owner where user_id = (select auth.uid())
  ));
create policy recipe_photo_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-originals' and exists (
    select 1 from public.archive_owner where user_id = (select auth.uid())
  ));
create policy recipe_photo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-originals' and exists (
    select 1 from public.archive_owner where user_id = (select auth.uid())
  ));
