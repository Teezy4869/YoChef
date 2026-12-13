// Advanced recipe search and keyword suggestions via Supabase RPC.
import type { YoChefClient } from "@/lib/supabase";
import { asNumber, asText, fail, type Row } from "@/lib/supabaseMappers";
import { PAGE_SIZE, toSummary } from "@/features/recipes/api/recipeApi";
import type {
  AdvancedSearchFilters,
  RecipeSummary,
  SearchSuggestion,
  ServingsRangeOption,
  TimeRangeOption,
} from "@/features/recipes/types";

const TIME_BOUNDS: Record<
  TimeRangeOption,
  { min: number | null; max: number | null }
> = {
  under_15: { min: null, max: 15 },
  under_30: { min: null, max: 30 },
  under_45: { min: null, max: 45 },
  under_60: { min: null, max: 60 },
  over_60: { min: 61, max: null },
};

const SERVINGS_BOUNDS: Record<
  ServingsRangeOption,
  { min: number | null; max: number | null }
> = {
  "1_2": { min: 1, max: 2 },
  "3_4": { min: 3, max: 4 },
  "5_plus": { min: 5, max: null },
};

export async function searchRecipesAdvanced(
  client: YoChefClient,
  filters: AdvancedSearchFilters,
  page: { limit?: number; offset?: number } = {},
): Promise<{ items: RecipeSummary[]; total: number }> {
  const time = filters.timeRange ? TIME_BOUNDS[filters.timeRange] : null;
  const servings = filters.servingsRange
    ? SERVINGS_BOUNDS[filters.servingsRange]
    : null;

  const { data, error } = await client.rpc("search_recipes_advanced", {
    p_query: filters.query.trim() || null,
    p_category_slugs:
      filters.categorySlugs.length > 0 ? filters.categorySlugs : null,
    p_difficulties:
      filters.difficulties.length > 0 ? filters.difficulties : null,
    p_min_total_minutes: time?.min ?? null,
    p_max_total_minutes: time?.max ?? null,
    p_min_servings: servings?.min ?? null,
    p_max_servings: servings?.max ?? null,
    p_include_ingredient_ids:
      filters.includeIngredients.length > 0
        ? filters.includeIngredients.map((i) => i.id)
        : null,
    p_exclude_ingredient_ids:
      filters.excludeIngredients.length > 0
        ? filters.excludeIngredients.map((i) => i.id)
        : null,
    p_min_rating: filters.minRating,
    p_has_video: filters.hasVideo ? true : null,
    p_pantry_mode: filters.pantryMode,
    p_sort_by: filters.sortBy,
    p_limit: page.limit ?? PAGE_SIZE,
    p_offset: page.offset ?? 0,
  });
  if (error) fail(error, "Không tìm kiếm được công thức.");
  const rows = (data ?? []) as Row[];
  return {
    items: rows.map(toSummary),
    total: rows.length > 0 ? (asNumber(rows[0].total_count) ?? rows.length) : 0,
  };
}

export async function suggestSearchTerms(
  client: YoChefClient,
  query: string,
  limit = 8,
): Promise<SearchSuggestion[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const { data, error } = await client.rpc("suggest_search_terms", {
    p_query: trimmed,
    p_limit: limit,
  });
  if (error) return [];
  return ((data ?? []) as Row[])
    .map((r): SearchSuggestion | null => {
      const kind =
        r.kind === "recipe" || r.kind === "ingredient" ? r.kind : null;
      const label = asText(r.label);
      const slug = asText(r.slug);
      if (!kind || !label || !slug) return null;
      return { kind, id: String(r.id), label, slug };
    })
    .filter((x): x is SearchSuggestion => x !== null);
}
