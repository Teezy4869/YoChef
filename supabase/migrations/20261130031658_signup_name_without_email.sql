-- =============================================================================
-- Sign-up no longer publishes the e-mail's local part (audit finding
-- YC-SEC-06, docs/security/YO_CHEF_SECURITY_AUDIT.md).
--
-- profiles.display_name is readable by anon. When a user signed up without a
-- display name, handle_new_user() used the part before '@' of the e-mail, so
-- "nguyenvana.b23dccn001@..." became a public name that reveals the address (and
-- here a student number). The name now comes from metadata only and is NULL
-- otherwise; the app already shows "Người dùng YoChef" for NULL.
-- Existing profiles are NOT changed by this migration (no data rewrite).
-- =============================================================================

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '')
  );
  v_name := nullif(btrim(left(v_name, 50)), '');

  insert into public.profiles (id, display_name)
  values (new.id, v_name)
  on conflict (id) do nothing;

  return new;
end;
$$;
revoke all on function private.handle_new_user() from public, anon, authenticated;
