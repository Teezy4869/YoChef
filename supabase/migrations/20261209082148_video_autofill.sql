-- =============================================================================
-- 4.9 automatic video suggestions
--
-- youtube-refresh (service role, daily pg_cron) now also searches YouTube for
-- published recipes that have no usable primary video, verifies the candidates
-- with videos.list and makes the first verified one primary with source 'auto'.
-- The public policy, the 30-day freshness check and retention from 4.4 apply to
-- these rows unchanged.
--
-- An editor still wins: an editor's verified primary is never replaced, and a
-- video an editor removes is never suggested again for that recipe (the next
-- run picks another candidate). Attempts are rate limited per recipe so a
-- recipe with no result does not spend 100 quota units every day.
-- =============================================================================

alter table public.recipe_videos
  add column source text not null default 'editor' check (source in ('editor', 'auto'));

create table private.video_autofill_attempts (
  recipe_id          uuid primary key references public.recipes (id) on delete cascade,
  outcome            text not null check (outcome in ('pending', 'assigned', 'no_result', 'failed', 'editor_removed')),
  attempted_at       timestamptz not null default now(),
  rejected_video_ids text[] not null default '{}'
);
revoke all on private.video_autofill_attempts from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Service role only (youtube-refresh)
-- -----------------------------------------------------------------------------
-- Due: published, no verified primary video, and not attempted recently
-- (20 hours after a failure, 7 days after a result or no result, at once after
-- an editor removed the video). Claiming stamps 'pending', so a second run
-- in parallel or within 20 hours does not search the same recipe again.
create or replace function public.claim_recipes_for_autofill(p_limit int default 60)
returns table (recipe_id uuid, recipe_name text, rejected_video_ids text[])
language sql
security definer
set search_path = ''
as $$
  with due as (
    select r.id, r.name, coalesce(a.rejected_video_ids, '{}') as rejected
    from public.recipes r
    left join private.video_autofill_attempts a on a.recipe_id = r.id
    where r.status = 'published'
      and not exists (
        select 1 from public.recipe_videos v
        where v.recipe_id = r.id and v.is_primary and v.verification_status = 'verified'
      )
      and (
        a.recipe_id is null
        or a.outcome = 'editor_removed'
        or (a.outcome in ('pending', 'failed') and a.attempted_at < now() - interval '20 hours')
        or (a.outcome in ('assigned', 'no_result') and a.attempted_at < now() - interval '7 days')
      )
    order by a.attempted_at nulls first, r.slug
    limit greatest(1, least(coalesce(p_limit, 60), 90))
    for update of r skip locked
  ),
  stamped as (
    insert into private.video_autofill_attempts as t (recipe_id, outcome, attempted_at)
    select due.id, 'pending', now() from due
    on conflict on constraint video_autofill_attempts_pkey
      do update set outcome = 'pending', attempted_at = now()
    returning t.recipe_id
  )
  select due.id, due.name, due.rejected
  from due join stamped on stamped.recipe_id = due.id
  order by due.name;
$$;

-- p_results: [{recipe_id, outcome: assigned|no_result|failed, video_id?, title?, channel_title?}]
create or replace function public.apply_video_autofill(p_results jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r         jsonb;
  v_recipe  uuid;
  v_outcome text;
  assigned  int := 0;
  no_result int := 0;
  failed    int := 0;
  skipped   int := 0;
begin
  for r in select * from jsonb_array_elements(coalesce(p_results, '[]'::jsonb)) loop
    v_recipe := (r ->> 'recipe_id')::uuid;
    v_outcome := coalesce(r ->> 'outcome', 'failed');
    -- Same row lock as assign_recipe_video, so an editor acting meanwhile is seen.
    perform 1 from public.recipes x where x.id = v_recipe and x.status = 'published' for update;
    if not found
       or not exists (select 1 from private.video_autofill_attempts a where a.recipe_id = v_recipe and a.outcome = 'pending')
       or exists (select 1 from public.recipe_videos v
                  where v.recipe_id = v_recipe and v.is_primary and v.verification_status = 'verified') then
      skipped := skipped + 1;
      continue;
    end if;

    if v_outcome = 'assigned' then
      update public.recipe_videos set is_primary = false where recipe_id = v_recipe and is_primary;
      insert into public.recipe_videos as t
        (recipe_id, youtube_video_id, title, channel_title, is_primary, verification_status,
         last_verified_at, last_checked_at, source)
      values (v_recipe, r ->> 'video_id', r ->> 'title', nullif(btrim(r ->> 'channel_title'), ''), true, 'verified',
              now(), now(), 'auto')
      on conflict (recipe_id, youtube_video_id) do update set
        title = excluded.title, channel_title = excluded.channel_title, is_primary = true,
        verification_status = 'verified', last_verified_at = excluded.last_verified_at,
        last_checked_at = excluded.last_checked_at, refresh_failures = 0, unavailable_reason = null, source = 'auto';
      assigned := assigned + 1;
    elsif v_outcome = 'no_result' then
      no_result := no_result + 1;
    else
      v_outcome := 'failed';
      failed := failed + 1;
    end if;
    update private.video_autofill_attempts set outcome = v_outcome, attempted_at = now() where recipe_id = v_recipe;
  end loop;
  perform private.audit('video.autofill', 'recipe_videos', null, null,
                        jsonb_build_object('assigned', assigned, 'no_result', no_result, 'failed', failed, 'skipped', skipped));
  return jsonb_build_object('assigned', assigned, 'no_result', no_result, 'failed', failed, 'skipped', skipped);
end;
$$;

-- -----------------------------------------------------------------------------
-- Editors: same contract as 4.4, plus the source column and the rejection list
-- -----------------------------------------------------------------------------
create or replace function public.assign_recipe_video(p_recipe_id uuid, p_video_id text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := (select auth.uid());
  v_receipt private.video_verifications%rowtype;
  v_id      uuid;
begin
  if v_actor is null or not private.is_editor() then
    raise exception 'only editors assign videos' using errcode = '42501';
  end if;
  -- The recipe row lock serializes editors; the partial unique index is the last line of defence.
  perform 1 from public.recipes r where r.id = p_recipe_id for update;
  if not found then
    raise exception 'recipe % not found', p_recipe_id using errcode = 'P0002';
  end if;
  select * into v_receipt
  from private.video_verifications x
  where x.youtube_video_id = p_video_id and x.actor_id = v_actor and x.status = 'verified'
    and x.consumed_at is null and x.created_at > now() - interval '15 minutes'
  order by x.created_at desc
  limit 1
  for update;
  if not found then
    raise exception 'verify the video first (a fresh verification of your own is needed)' using errcode = '22023';
  end if;
  update private.video_verifications set consumed_at = now() where id = v_receipt.id;

  update public.recipe_videos set is_primary = false where recipe_id = p_recipe_id and is_primary;
  insert into public.recipe_videos as t
    (recipe_id, youtube_video_id, title, channel_title, is_primary, verification_status, last_verified_at, last_checked_at, source)
  values (p_recipe_id, p_video_id, v_receipt.title, v_receipt.channel_title, true, 'verified', v_receipt.created_at, v_receipt.created_at, 'editor')
  on conflict (recipe_id, youtube_video_id) do update set
    title = excluded.title, channel_title = excluded.channel_title, is_primary = true, verification_status = 'verified',
    last_verified_at = excluded.last_verified_at, last_checked_at = excluded.last_checked_at,
    refresh_failures = 0, unavailable_reason = null, source = 'editor'
  returning id into v_id;
  perform private.audit('video.assign', 'recipes', p_recipe_id, null, jsonb_build_object('youtube_video_id', p_video_id));
  return v_id;
end;
$$;

-- Removing a video also tells the next autofill run never to suggest it again here.
create or replace function public.remove_recipe_video(p_recipe_id uuid, p_video_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_editor() then
    raise exception 'only editors remove videos' using errcode = '42501';
  end if;
  delete from public.recipe_videos where recipe_id = p_recipe_id and youtube_video_id = p_video_id;
  if not found then
    return false;
  end if;
  insert into private.video_autofill_attempts as t (recipe_id, outcome, rejected_video_ids)
  values (p_recipe_id, 'editor_removed', array[p_video_id])
  on conflict on constraint video_autofill_attempts_pkey do update set
    outcome = 'editor_removed', attempted_at = now(),
    rejected_video_ids = case when p_video_id = any (t.rejected_video_ids) then t.rejected_video_ids
                              else t.rejected_video_ids || p_video_id end;
  perform private.audit('video.remove', 'recipes', p_recipe_id, null, jsonb_build_object('youtube_video_id', p_video_id));
  return true;
end;
$$;

revoke all on function public.claim_recipes_for_autofill(int) from public, anon, authenticated;
revoke all on function public.apply_video_autofill(jsonb) from public, anon, authenticated;
revoke all on function public.assign_recipe_video(uuid, text) from public, anon, authenticated;
revoke all on function public.remove_recipe_video(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_recipes_for_autofill(int) to service_role;
grant execute on function public.apply_video_autofill(jsonb) to service_role;
grant execute on function public.assign_recipe_video(uuid, text) to authenticated;
grant execute on function public.remove_recipe_video(uuid, text) to authenticated;
