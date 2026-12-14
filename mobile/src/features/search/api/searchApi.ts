// API tìm kiếm nâng cao và gợi ý từ khóa thông qua hàm RPC của Supabase.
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

// Bảng quy đổi mốc thời gian trên UI (vd: "under_30") sang cặp [min, max] phút để gửi xuống DB.
// Giá trị null nghĩa là không giới hạn đầu đó.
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

// Bảng quy đổi mốc khẩu phần trên UI (vd: "3_4") sang cặp [min, max] người ăn.
const SERVINGS_BOUNDS: Record<
  ServingsRangeOption,
  { min: number | null; max: number | null }
> = {
  "1_2": { min: 1, max: 2 },
  "3_4": { min: 3, max: 4 },
  "5_plus": { min: 5, max: null },
};

/**
 * Gọi RPC `search_recipes_advanced` trên Supabase để tìm kiếm & lọc công thức theo nhiều tiêu chí.
 * - client: Supabase client được truyền từ hook (giúp dễ test với fake client).
 * - filters: toàn bộ bộ lọc hiện tại (từ khóa, danh mục, độ khó, thời gian, nguyên liệu, tủ lạnh...).
 * - page: phân trang với limit (mặc định PAGE_SIZE = 20) và offset (vị trí bắt đầu).
 */
export async function searchRecipesAdvanced(
  client: YoChefClient,
  filters: AdvancedSearchFilters,
  page: { limit?: number; offset?: number } = {},
): Promise<{ items: RecipeSummary[]; total: number }> {
  // Đổi enum thời gian & khẩu phần sang min/max; nếu không chọn thì để null.
  const time = filters.timeRange ? TIME_BOUNDS[filters.timeRange] : null;
  const servings = filters.servingsRange
    ? SERVINGS_BOUNDS[filters.servingsRange]
    : null;

  // Gọi stored procedure `search_recipes_advanced` trong Postgres.
  // Quy ước của DB: tiêu chí nào không lọc thì truyền `null` (không truyền mảng rỗng [] hay chuỗi rỗng "").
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
    // Chuyển từng dòng dữ liệu thô từ DB sang kiểu RecipeSummary của app.
    items: rows.map(toSummary),
    // Mỗi dòng trả về đều đính kèm `total_count` (tổng số món khớp toàn bộ bộ lọc để làm phân trang).
    total: rows.length > 0 ? (asNumber(rows[0].total_count) ?? rows.length) : 0,
  };
}

/**
 * Gọi RPC `suggest_search_terms` để lấy gợi ý tên món ăn hoặc nguyên liệu khi người dùng đang gõ.
 * Trả về mảng rỗng nếu từ khóa trống hoặc khi gặp lỗi mạng (để không làm gián đoạn việc gõ).
 */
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
  // Gợi ý là tính năng phụ: nếu lỗi mạng thì âm thầm trả [] để UI fallback sang gợi ý cục bộ.
  if (error) return [];

  return ((data ?? []) as Row[])
    .map((r): SearchSuggestion | null => {
      // Chỉ giữ lại các dòng có kind hợp lệ ("recipe" hoặc "ingredient") và đủ label + slug.
      const kind =
        r.kind === "recipe" || r.kind === "ingredient" ? r.kind : null;
      const label = asText(r.label);
      const slug = asText(r.slug);
      if (!kind || !label || !slug) return null;
      return { kind, id: String(r.id), label, slug };
    })
    .filter((x): x is SearchSuggestion => x !== null);
}
