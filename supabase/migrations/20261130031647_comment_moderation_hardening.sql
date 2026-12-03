-- =============================================================================
-- Hardening of the comment auto-moderation (20261125045500), security audit
-- findings YC-SEC-02, -03 and -04 (docs/security/YO_CHEF_SECURITY_AUDIT.md).
--
-- 1. The word list is matched on NFC text with invisible format characters
--    removed: NFD input ("lồn" typed as l + o + U+0302 + U+0300 + n) and
--    zero-width splits no longer skip it.
-- 2. A comment a moderator has decided on (moderated_at is set) goes back to
--    'pending' when its author edits it. Before, any edit of a held comment
--    was re-checked by the word list only and published at once, so a
--    one-character edit undid a moderator's hold.
-- 3. Bursts wait for review: from the 6th comment a user writes within 10
--    minutes, new comments stay 'pending' instead of going public at once.
--
-- Clean comments outside a burst are still approved on insert, as decided in
-- 20261125045500. Only the two functions change; no table, grant or policy.
-- =============================================================================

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
    where (r.match_mode = 'raw_regex' and t.txt ~ r.pattern)
       or (r.match_mode = 'raw_word' and t.txt ~ ('\m' || r.pattern || '\M'))
       or (r.match_mode = 'folded_word'
           and public.fold_vi(t.txt) ~ ('(^|[^a-z0-9])' || r.pattern || '($|[^a-z0-9])'))
  );
$$;

revoke all on function private.comment_needs_review(text) from public, anon, authenticated;

create or replace function private.auto_moderate_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Only client writes are auto-moderated; the moderation RPC, seeds and the
  -- service role keep the status they set. ('role' is the caller's role even
  -- inside this SECURITY DEFINER function.)
  if current_setting('role', true) not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if private.comment_needs_review(new.content)
       or (select count(*) from public.comments c
           where c.user_id = new.user_id
             and c.created_at > now() - interval '10 minutes') >= 5 then
      new.status := 'pending';
    else
      new.status := 'approved';
    end if;
  elsif new.content is distinct from old.content and old.status <> 'rejected' then
    if old.moderated_at is not null or private.comment_needs_review(new.content) then
      new.status := 'pending';
    else
      new.status := 'approved';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.auto_moderate_comment() from public, anon, authenticated;
