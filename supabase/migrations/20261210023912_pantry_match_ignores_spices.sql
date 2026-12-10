-- Spices (ingredients.pantry_group = 'spices') are assumed to be at home and "to
-- taste" lines have no amount to miss: pantry matching no longer counts either as
-- required, matched or missing. Finding or
-- excluding a recipe by a spice is unchanged.
--
-- Both functions are the previous definitions (20261124155148, 20261203151809)
-- plus one join; signatures and grants are the same.

create or replace function public.match_recipes_from_pantry(
  p_limit  int default 20,
  p_offset int default 0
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
  matched_count     int,
  required_count    int,
  missing_count     int,
  total_count       bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with my_pantry as (
    select ingredient_id
    from public.user_pantry
    where user_id = (select auth.uid())
  ),
  recipe_ing_sets as (
    select
      ri.recipe_id,
      count(distinct ri.ingredient_id) filter (where not ri.is_optional)::int as req_cnt,
      count(distinct ri.ingredient_id)::int as all_cnt,
      count(distinct ri.ingredient_id) filter (where not ri.is_optional and mp.ingredient_id is not null)::int as req_hit,
      count(distinct ri.ingredient_id) filter (where mp.ingredient_id is not null)::int as all_hit
    from public.recipe_ingredients ri
    join public.ingredients i on i.id = ri.ingredient_id and i.pantry_group <> 'spices'
      and ri.quantity_basis <> 'to_taste'
    left join my_pantry mp on mp.ingredient_id = ri.ingredient_id
    group by ri.recipe_id
  ),
  scored as (
    select
      r.id,
      r.slug,
      r.name,
      r.description,
      c.slug as category_slug,
      c.name as category_name,
      r.difficulty,
      r.default_servings,
      r.prep_time_minutes,
      r.cook_time_minutes,
      r.cover_image_path,
      case when s.req_cnt > 0 then s.req_hit else s.all_hit end as matched_count,
      case when s.req_cnt > 0 then s.req_cnt else s.all_cnt end as required_count,
      greatest(0, (case when s.req_cnt > 0 then s.req_cnt else s.all_cnt end) - (case when s.req_cnt > 0 then s.req_hit else s.all_hit end))::int as missing_count
    from public.recipes r
    join recipe_ing_sets s on s.recipe_id = r.id
    left join public.categories c on c.id = r.category_id
    where r.status = 'published'
      and (case when s.req_cnt > 0 then s.req_hit else s.all_hit end) > 0
  )
  select
    sc.id,
    sc.slug,
    sc.name,
    sc.description,
    sc.category_slug,
    sc.category_name,
    sc.difficulty,
    sc.default_servings,
    sc.prep_time_minutes,
    sc.cook_time_minutes,
    sc.cover_image_path,
    sc.matched_count,
    sc.required_count,
    sc.missing_count,
    count(*) over () as total_count
  from scored sc
  order by
    (sc.missing_count = 0) desc,
    (sc.matched_count::numeric / nullif(sc.required_count, 0)) desc,
    sc.missing_count asc,
    sc.matched_count desc,
    sc.name asc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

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
    join public.ingredients i on i.id = ri.ingredient_id and i.pantry_group <> 'spices'
      and ri.quantity_basis <> 'to_taste'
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

revoke all on function public.match_recipes_from_pantry(int, int) from public, anon, authenticated;
grant execute on function public.match_recipes_from_pantry(int, int) to authenticated;

revoke all on function public.search_recipes_advanced(
  text, text[], text[], int, int, int, int, uuid[], uuid[], numeric, boolean, text, text, int, int
) from public, anon, authenticated;
grant execute on function public.search_recipes_advanced(
  text, text[], text[], int, int, int, int, uuid[], uuid[], numeric, boolean, text, text, int, int
) to anon, authenticated;
