-- =============================================================================
-- Ingredient pantry_group column + editor RPCs
-- Moves fridge group classification from hardcoded client prefixes into data.
-- =============================================================================

alter table public.ingredients
  add column if not exists pantry_group text not null default 'dry_other'
  constraint ingredients_pantry_group_check
    check (pantry_group in ('meat_seafood', 'vegetables', 'spices', 'dry_other'));

-- Replace 1-arg create_ingredient with 2-arg (defaulting p_pantry_group) so
-- existing callers passing only p_name continue to work without ambiguity.
drop function if exists public.create_ingredient(text);

create or replace function public.create_ingredient(
  p_name         text,
  p_pantry_group text default 'dry_other'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name  text := btrim(p_name);
  v_group text := coalesce(nullif(btrim(p_pantry_group), ''), 'dry_other');
  v_base  text;
  v_slug  text;
  v_id    uuid;
  n       int := 1;
begin
  if not private.is_editor() then
    raise exception 'only editors create ingredients' using errcode = '42501';
  end if;
  if v_name is null or v_name = '' or char_length(v_name) > 150 then
    raise exception 'an ingredient name of 1 to 150 characters is required' using errcode = '22023';
  end if;
  if v_group not in ('meat_seafood', 'vegetables', 'spices', 'dry_other') then
    raise exception 'invalid pantry_group' using errcode = '22023';
  end if;

  select i.id into v_id from public.ingredients i where lower(i.name) = lower(v_name);
  if found then
    return v_id;
  end if;

  v_base := coalesce(nullif(btrim(regexp_replace(public.fold_vi(v_name), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'nguyen-lieu');
  v_slug := v_base;
  while exists (select 1 from public.ingredients i where i.slug = v_slug) loop
    n := n + 1;
    v_slug := v_base || '-' || n;
  end loop;

  insert into public.ingredients (slug, name, pantry_group)
  values (v_slug, v_name, v_group)
  returning id into v_id;

  perform private.audit(
    'ingredient.create',
    'ingredients',
    v_id,
    null,
    jsonb_build_object('name', v_name, 'pantry_group', v_group)
  );
  return v_id;
end;
$$;

create or replace function public.set_ingredient_pantry_group(
  p_ingredient_id uuid,
  p_pantry_group  text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
begin
  if not private.is_editor() then
    raise exception 'only editors update ingredients' using errcode = '42501';
  end if;
  if p_ingredient_id is null then
    raise exception 'ingredient id is required' using errcode = '22023';
  end if;
  if p_pantry_group is null or p_pantry_group not in ('meat_seafood', 'vegetables', 'spices', 'dry_other') then
    raise exception 'invalid pantry_group' using errcode = '22023';
  end if;

  select i.pantry_group into v_old from public.ingredients i where i.id = p_ingredient_id;
  if not found then
    raise exception 'ingredient not found' using errcode = '22023';
  end if;

  if v_old is distinct from p_pantry_group then
    update public.ingredients
    set pantry_group = p_pantry_group
    where id = p_ingredient_id;

    perform private.audit(
      'ingredient.pantry_group',
      'ingredients',
      p_ingredient_id,
      null,
      jsonb_build_object('from', v_old, 'to', p_pantry_group)
    );
  end if;
end;
$$;

revoke all on function public.create_ingredient(text, text) from public, anon, authenticated;
revoke all on function public.set_ingredient_pantry_group(uuid, text) from public, anon, authenticated;
grant execute on function public.create_ingredient(text, text) to authenticated;
grant execute on function public.set_ingredient_pantry_group(uuid, text) to authenticated;
