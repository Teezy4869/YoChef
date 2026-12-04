-- =============================================================================
-- Admin management of comment keyword/pattern review rules.
--
-- Keeps private.comment_review_rules hidden from anon and regular users while
-- letting moderators and super admins list, add, toggle, and delete rules from
-- the admin web via SECURITY DEFINER RPCs.
-- =============================================================================

alter table private.comment_review_rules
  add column is_active  boolean not null default true,
  add column created_at timestamptz not null default now(),
  add column created_by uuid references public.profiles (id) on delete set null;

revoke all on table private.comment_review_rules from public, anon, authenticated;

create or replace function private.comment_needs_review(p_content text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with t as (
    -- Soft hyphen, zero-width and bidi controls, word joiners, BOM.
    select regexp_replace(
             normalize(lower(coalesce(p_content, '')), nfc),
             '[­​-‏‪-‮⁠-⁤﻿]', '', 'g'
           ) as txt
  )
  select exists (
    select 1
    from private.comment_review_rules r, t
    where r.is_active
      and (
        (r.match_mode = 'raw_regex' and t.txt ~ r.pattern)
        or (r.match_mode = 'raw_word' and t.txt ~ ('\m' || r.pattern || '\M'))
        or (r.match_mode = 'folded_word'
            and public.fold_vi(t.txt) ~ ('(^|[^a-z0-9])' || r.pattern || '($|[^a-z0-9])'))
      )
  );
$$;

revoke all on function private.comment_needs_review(text) from public, anon, authenticated;

create or replace function public.list_comment_review_rules()
returns table (
  id         integer,
  pattern    text,
  match_mode text,
  note       text,
  is_active  boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_moderator() then
    raise exception 'only moderators can manage review rules' using errcode = '42501';
  end if;

  return query
    select r.id, r.pattern, r.match_mode, r.note, r.is_active, r.created_at
    from private.comment_review_rules r
    order by r.id desc;
end;
$$;

create or replace function public.add_comment_review_rule(
  p_pattern    text,
  p_match_mode text,
  p_note       text default null
)
returns table (
  id         integer,
  pattern    text,
  match_mode text,
  note       text,
  is_active  boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := (select auth.uid());
  v_pattern text;
  v_note    text := nullif(btrim(p_note), '');
begin
  if v_actor is null or not private.is_moderator() then
    raise exception 'only moderators can manage review rules' using errcode = '42501';
  end if;

  if p_match_mode is null or p_match_mode not in ('folded_word', 'raw_word', 'raw_regex') then
    raise exception 'unknown match_mode %', p_match_mode using errcode = '22023';
  end if;

  v_pattern := regexp_replace(
    normalize(lower(coalesce(btrim(p_pattern), '')), nfc),
    '[­​-‏‪-‮⁠-⁤﻿]', '', 'g'
  );
  if p_match_mode = 'folded_word' then
    v_pattern := regexp_replace(public.fold_vi(v_pattern), '\s+', ' ', 'g');
  end if;

  if v_pattern = '' or char_length(v_pattern) > 200 then
    raise exception 'pattern must be 1..200 characters' using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 200 then
    raise exception 'note must be at most 200 characters' using errcode = '22023';
  end if;

  if p_match_mode in ('raw_regex', 'raw_word') then
    begin
      perform '' ~ v_pattern;
    exception when invalid_regular_expression then
      raise exception 'invalid regex pattern' using errcode = '22023';
    end;
  end if;

  return query
    insert into private.comment_review_rules (pattern, match_mode, note, is_active, created_by)
    values (v_pattern, p_match_mode, v_note, true, v_actor)
    returning
      comment_review_rules.id,
      comment_review_rules.pattern,
      comment_review_rules.match_mode,
      comment_review_rules.note,
      comment_review_rules.is_active,
      comment_review_rules.created_at;
end;
$$;

create or replace function public.toggle_comment_review_rule(
  p_id        integer,
  p_is_active boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_moderator() then
    raise exception 'only moderators can manage review rules' using errcode = '42501';
  end if;

  if p_is_active is null then
    raise exception 'is_active is required' using errcode = '22023';
  end if;

  update private.comment_review_rules
     set is_active = p_is_active
   where id = p_id;
  if not found then
    raise exception 'review rule % not found', p_id using errcode = 'P0002';
  end if;

  return p_is_active;
end;
$$;

create or replace function public.delete_comment_review_rule(p_id integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_moderator() then
    raise exception 'only moderators can manage review rules' using errcode = '42501';
  end if;

  delete from private.comment_review_rules where id = p_id;
  if not found then
    raise exception 'review rule % not found', p_id using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.list_comment_review_rules() from public, anon, authenticated;
grant execute on function public.list_comment_review_rules() to authenticated;

revoke all on function public.add_comment_review_rule(text, text, text) from public, anon, authenticated;
grant execute on function public.add_comment_review_rule(text, text, text) to authenticated;

revoke all on function public.toggle_comment_review_rule(integer, boolean) from public, anon, authenticated;
grant execute on function public.toggle_comment_review_rule(integer, boolean) to authenticated;

revoke all on function public.delete_comment_review_rule(integer) from public, anon, authenticated;
grant execute on function public.delete_comment_review_rule(integer) to authenticated;
