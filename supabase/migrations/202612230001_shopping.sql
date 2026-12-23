alter table public.recipe_archive
  add column shopping_plan jsonb not null default '{"ids":[],"marks":{},"snapshots":{}}'::jsonb,
  add column shopping_revision integer not null default 0;
grant update (shopping_plan, shopping_revision) on public.recipe_archive to authenticated;
