create schema if not exists archive_private;
revoke all on schema archive_private from public, anon, authenticated;
create table archive_private.allowed_email (
  singleton boolean primary key default true check(singleton),
  email text not null
);
revoke all on archive_private.allowed_email from public, anon, authenticated;

create function archive_private.provision_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and exists (
    select 1 from archive_private.allowed_email where lower(email) = lower(new.email)
  ) then
    insert into public.archive_owner(user_id) values (new.id) on conflict do nothing;
    insert into public.recipe_archive(user_id)
      select user_id from public.archive_owner where user_id = new.id on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function archive_private.provision_owner() from public, anon, authenticated;
create trigger archive_on_confirmation after insert or update of email_confirmed_at on auth.users
for each row execute function archive_private.provision_owner();
