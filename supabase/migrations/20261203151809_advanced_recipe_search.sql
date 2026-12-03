-- =============================================================================
-- Advanced recipe search & autocomplete suggestions
--
-- Keeps public.search_recipes() untouched for backward compatibility with
-- existing callers and smoke tests, and adds:
--   1. public.search_recipes_advanced(...)  multi-criteria filter, include/
--      exclude ingredients, pantry matching, sorting, rating & video metadata.
--   2. public.suggest_search_terms(...)     Vietnamese-folded autocomplete over
--      published recipe names and catalog ingredients.
--
-- Both functions are SECURITY INVOKER with set search_path = '' and explicitly
-- restrict recipes to status = 'published' and videos to fresh verified rows
-- (since editors have broader RLS policies under 4.5 / 4.4).
-- =============================================================================

create or replace function public.search_recipes_advanced(
  p_query                  text     default null,
  p_category_slugs         text[]   default null,
  p_difficulties           text[]   default null,
  p_min_total_minutes      int      default null,
  p_max_total_minutes      int      default null,
  p_min_servings           int      default null,
  p_max_servings           int      default null,
  p_include_ingredient_ids uuid[]   default null,
  p_exclude_ingredient_ids uuid[]   default null,
  p_min_rating             numeric  default null,
  p_has_video              boolean  default null,
  p_pantry_mode            text     default null,
  p_sort_by                text     default 'relevance',
  p_limit                  int      default 20,
  p_offset                 int      default 0
)
returns table (
  id                uuid,
  slug              text,
  name              text,
  description       text,
  category_slug     text,
  category_name     text,
  difficulty        text,
  default_servings  int,
  prep_time_minutes int,
  cook_time_minutes int,
  cover_image_path  text,
  avg_score         numeric,
  rating_count      int,
  has_video         boolean,
  matched_count     int,
  required_count    int,
  missing_count     int,
  total_count       bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid         uuid    := (select auth.uid());
  v_pantry_mode text    := case when p_pantry_mode in ('boost', 'full_only') then p_pantry_mode end;
  v_sort_by     text    := case when p_sort_by in ('relevance', 'fastest', 'rating', 'newest') then p_sort_by else 'relevance' end;
  v_pantry_ids  uuid[]  := null;
begin
  -- Read user_pantry only when requested by an authenticated user; anon lacks
  -- SELECT on user_pantry and PL/pgSQL skips preparing untaken IF branches.
  if v_pantry_mode is not null and v_uid is not null then
    select coalesce(array_agg(up.ingredient_id), '{}'::uuid[])
      into v_pantry_ids
    from public.user_pantry up
    where up.user_id = v_uid;
  else
    -- Guest callers cannot use pantry filtering; treat null-uid pantry requests cleanly.
    if v_pantry_mode is not null then
      v_pantry_ids := '{}'::uuid[];
    end if;
  end if;

  return query
  with params as (
    select
      coalesce(
        array_remove(
          string_to_array(btrim(regexp_replace(public.fold_vi(left(p_query, 100)), '\s+', ' ', 'g')), ' '),
          ''
        ),
        '{}'::text[]
      ) as terms,
      case when coalesce(cardinality(p_category_slugs), 0) > 0 then p_category_slugs end as cat_slugs,
      case when coalesce(cardinality(p_difficulties), 0) > 0 then p_difficulties end as diffs,
      case when coalesce(cardinality(p_include_ingredient_ids), 0) > 0 then p_include_ingredient_ids end as inc_ids,
      case when coalesce(cardinality(p_exclude_ingredient_ids), 0) > 0 then p_exclude_ingredient_ids end as exc_ids
  ),
  pantry_stats as (
    select
      ri.recipe_id,
      count(distinct ri.ingredient_id) filter (where not ri.is_optional)::int as req_cnt,
      count(distinct ri.ingredient_id)::int as all_cnt,
      count(distinct ri.ingredient_id) filter (where not ri.is_optional and ri.ingredient_id = any(v_pantry_ids))::int as req_hit,
      count(distinct ri.ingredient_id) filter (where ri.ingredient_id = any(v_pantry_ids))::int as all_hit
    from public.recipe_ingredients ri
    where v_pantry_mode is not null
    group by ri.recipe_id
  ),
  matched as (
    select
      r.id,
      r.slug,
      r.name,
      r.description,
      c.slug as c_slug,
      c.name as c_name,
      r.difficulty,
      r.default_servings,
      r.prep_time_minutes,
      r.cook_time_minutes,
      r.cover_image_path,
      r.source_recipe_number,
      r.published_at,
      rs.avg_score,
      rs.rating_count,
      exists (
        select 1
        from public.recipe_videos rv
        where rv.recipe_id = r.id
          and rv.is_primary
          and rv.verification_status = 'verified'
          and rv.last_verified_at > now() - interval '30 days'
      ) as has_video,
      case
        when v_pantry_mode is null then null::int
        when coalesce(ps.req_cnt, 0) > 0 then coalesce(ps.req_hit, 0)
        else coalesce(ps.all_hit, 0)
      end as matched_count,
      case
        when v_pantry_mode is null then null::int
        when coalesce(ps.req_cnt, 0) > 0 then ps.req_cnt
        else coalesce(ps.all_cnt, 0)
      end as required_count,
      case
        when v_pantry_mode is null then null::int
        else greatest(
          0,
          (case when coalesce(ps.req_cnt, 0) > 0 then ps.req_cnt else coalesce(ps.all_cnt, 0) end)
          - (case when coalesce(ps.req_cnt, 0) > 0 then coalesce(ps.req_hit, 0) else coalesce(ps.all_hit, 0) end)
        )::int
      end as missing_count,
      case
        when cardinality(p.terms) = 0 then 0
        when not exists (
          select 1 from unnest(p.terms) as t(term)
          where strpos(public.fold_vi(r.name), t.term) = 0
        ) then 0
        when not exists (
          select 1 from unnest(p.terms) as t(term)
          where strpos(public.fold_vi(r.name), t.term) = 0
            and not exists (
              select 1
              from public.recipe_ingredients ri
              join public.ingredients i on i.id = ri.ingredient_id
              where ri.recipe_id = r.id
                and strpos(public.fold_vi(i.name || ' ' || array_to_string(i.aliases, ' ')), t.term) > 0
            )
        ) then 1
        else 2
      end as text_rank
    from public.recipes r
    cross join params p
    left join public.categories c on c.id = r.category_id
    left join public.recipe_rating_summary rs on rs.recipe_id = r.id
    left join pantry_stats ps on ps.recipe_id = r.id
    where r.status = 'published'
      and (p.cat_slugs is null or c.slug = any(p.cat_slugs))
      and (p.diffs is null or r.difficulty = any(p.diffs))
      -- C5: unknown prep or cook time is NULL, never 0.
      and (
        (p_min_total_minutes is null and p_max_total_minutes is null)
        or (
          r.prep_time_minutes is not null
          and r.cook_time_minutes is not null
          and (p_min_total_minutes is null or r.prep_time_minutes + r.cook_time_minutes >= p_min_total_minutes)
          and (p_max_total_minutes is null or r.prep_time_minutes + r.cook_time_minutes <= p_max_total_minutes)
        )
      )
      and (
        (p_min_servings is null and p_max_servings is null)
        or (
          r.default_servings is not null
          and (p_min_servings is null or r.default_servings >= p_min_servings)
          and (p_max_servings is null or r.default_servings <= p_max_servings)
        )
      )
      -- Include all specified ingredients (AND)
      and (
        p.inc_ids is null
        or not exists (
          select 1 from unnest(p.inc_ids) as inc(id)
          where not exists (
            select 1 from public.recipe_ingredients ri
            where ri.recipe_id = r.id and ri.ingredient_id = inc.id
          )
        )
      )
      -- Exclude any specified ingredient
      and (
        p.exc_ids is null
        or not exists (
          select 1 from public.recipe_ingredients ri
          where ri.recipe_id = r.id and ri.ingredient_id = any(p.exc_ids)
        )
      )
      -- Rating filter (C5: unrated recipes have NULL avg_score)
      and (
        p_min_rating is null
        or (rs.avg_score is not null and rs.avg_score >= p_min_rating)
      )
      -- Video filter
      and (
        p_has_video is not true
        or exists (
          select 1
          from public.recipe_videos rv
          where rv.recipe_id = r.id
            and rv.is_primary
            and rv.verification_status = 'verified'
            and rv.last_verified_at > now() - interval '30 days'
        )
      )
      -- Pantry filter
      and (
        v_pantry_mode is null
        or (
          v_pantry_mode = 'boost'
          and (case when coalesce(ps.req_cnt, 0) > 0 then coalesce(ps.req_hit, 0) else coalesce(ps.all_hit, 0) end) > 0
        )
        or (
          v_pantry_mode = 'full_only'
          and (case when coalesce(ps.req_cnt, 0) > 0 then ps.req_cnt else coalesce(ps.all_cnt, 0) end) > 0
          and (case when coalesce(ps.req_cnt, 0) > 0 then coalesce(ps.req_hit, 0) else coalesce(ps.all_hit, 0) end)
              >= (case when coalesce(ps.req_cnt, 0) > 0 then ps.req_cnt else coalesce(ps.all_cnt, 0) end)
        )
      )
      -- Text query terms: every term matches name, ingredient(+alias), or description
      and not exists (
        select 1 from unnest(p.terms) as t(term)
        where strpos(public.fold_vi(r.name), t.term) = 0
          and strpos(public.fold_vi(r.description), t.term) = 0
          and not exists (
            select 1
            from public.recipe_ingredients ri
            join public.ingredients i on i.id = ri.ingredient_id
            where ri.recipe_id = r.id
              and strpos(public.fold_vi(i.name || ' ' || array_to_string(i.aliases, ' ')), t.term) > 0
          )
      )
  )
  select
    m.id,
    m.slug,
    m.name,
    m.description,
    m.c_slug,
    m.c_name,
    m.difficulty,
    m.default_servings,
    m.prep_time_minutes,
    m.cook_time_minutes,
    m.cover_image_path,
    m.avg_score,
    m.rating_count,
    m.has_video,
    m.matched_count,
    m.required_count,
    m.missing_count,
    count(*) over () as total_count
  from matched m
  order by
    case when v_sort_by = 'fastest' then (m.prep_time_minutes + m.cook_time_minutes) end asc nulls last,
    case when v_sort_by = 'rating' then m.avg_score end desc nulls last,
    case when v_sort_by = 'rating' then m.rating_count end desc nulls last,
    case when v_sort_by = 'newest' then m.published_at end desc nulls last,
    case when v_sort_by = 'relevance' then (m.missing_count = 0) end desc nulls last,
    case when v_sort_by = 'relevance' then (m.matched_count::numeric / nullif(m.required_count, 0)) end desc nulls last,
    case when v_sort_by = 'relevance' then m.missing_count end asc nulls last,
    case when v_sort_by = 'relevance' then m.text_rank end asc,
    case when v_sort_by = 'relevance' then m.avg_score end desc nulls last,
    case when v_sort_by = 'relevance' then m.source_recipe_number end asc nulls last,
    m.name asc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.suggest_search_terms(
  p_query text,
  p_limit int default 8
)
returns table (
  kind  text,
  id    uuid,
  label text,
  slug  text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select btrim(regexp_replace(public.fold_vi(left(p_query, 60)), '\s+', ' ', 'g')) as term
  ),
  candidates as (
    select
      'recipe'::text as kind,
      r.id,
      r.name as label,
      r.slug,
      case when strpos(public.fold_vi(r.name), q.term) = 1 then 0 else 1 end as prefix_rank,
      0 as kind_rank
    from public.recipes r
    cross join q
    where q.term <> ''
      and r.status = 'published'
      and strpos(public.fold_vi(r.name), q.term) > 0

    union all

    select
      'ingredient'::text as kind,
      i.id,
      i.name as label,
      i.slug,
      case when strpos(public.fold_vi(i.name), q.term) = 1 then 0 else 1 end as prefix_rank,
      1 as kind_rank
    from public.ingredients i
    cross join q
    where q.term <> ''
      and strpos(public.fold_vi(i.name || ' ' || array_to_string(i.aliases, ' ')), q.term) > 0
  )
  select c.kind, c.id, c.label, c.slug
  from candidates c
  order by c.prefix_rank asc, c.kind_rank asc, c.label asc
  limit least(greatest(coalesce(p_limit, 8), 1), 20);
$$;

revoke all on function public.search_recipes_advanced(
  text, text[], text[], int, int, int, int, uuid[], uuid[], numeric, boolean, text, text, int, int
) from public, anon, authenticated;

revoke all on function public.suggest_search_terms(text, int) from public, anon, authenticated;

grant execute on function public.search_recipes_advanced(
  text, text[], text[], int, int, int, int, uuid[], uuid[], numeric, boolean, text, text, int, int
) to anon, authenticated;

grant execute on function public.suggest_search_terms(text, int) to anon, authenticated;
