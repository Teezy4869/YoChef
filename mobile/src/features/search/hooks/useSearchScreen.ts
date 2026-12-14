import { useCallback, useEffect, useMemo, useState } from "react";
import { Keyboard } from "react-native";

import { useAuth } from "@/features/auth/stores/AuthProvider";
import {
  fetchCatalogIngredients,
  foldVi,
  type CatalogIngredient,
} from "@/features/pantry/api/pantryApi";
import { fetchCategories } from "@/features/recipes/api/recipeApi";
import { suggestSearchTerms } from "@/features/search/api/searchApi";
import {
  EMPTY_ADVANCED_FILTERS,
  type AdvancedSearchFilters,
  type Category,
  type SearchSuggestion,
} from "@/features/recipes/types";
import { useSupabase } from "@/lib/supabase";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import {
  addSearchHistory,
  clearSearchHistory,
  loadSearchHistory,
  removeSearchHistory,
} from "@/features/search/utils/searchHistory";
import { buildActiveTags } from "@/features/search/utils/searchTags";

import {
  countActiveAdvancedFilters,
  hasAnyAdvancedCriteria,
  useAdvancedSearch,
} from "./useAdvancedSearch";

const SEARCH_DEBOUNCE_MS = 300;
const SUGGEST_DEBOUNCE_MS = 180;

/** Tham số khởi tạo tùy chọn khi điều hướng vào SearchScreen (vd: từ một danh mục ở Home). */
export type SearchInitialParams = {
  initialQuery?: string;
  initialCategorySlug?: string;
};

/**
 * Hook điều phối toàn bộ màn hình SearchScreen:
 * giữ state bộ lọc, gợi ý từ khóa, lịch sử tìm kiếm, và nối xuống `useAdvancedSearch`.
 */
export function useSearchScreen(params?: SearchInitialParams) {
  // Lấy Supabase client từ Context để truyền (inject) xuống các hàm API và SearchResultsList.
  const supabase = useSupabase();
  const { status, session } = useAuth();
  const signedIn = status === "signedIn";
  // Dùng userId làm một phần của cache key để khi đăng nhập/đăng xuất, kết quả pantryMode tự làm mới.
  const userKey = signedIn && session ? session.user.id : "anon";

  // State bộ lọc chính; khởi tạo từ route.params nếu có.
  const [filters, setFilters] = useState<AdvancedSearchFilters>(() => ({
    ...EMPTY_ADVANCED_FILTERS,
    query: params?.initialQuery ?? "",
    categorySlugs: params?.initialCategorySlug
      ? [params.initialCategorySlug]
      : [],
  }));
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  // Theo dõi ô input có đang focus không để quyết định có hiện hộp gợi ý hay không.
  const [inputFocused, setInputFocused] = useState(true);
  // Dữ liệu nền: danh mục, danh mục nguyên liệu, và lịch sử tìm kiếm lưu trên máy.
  const [categories, setCategories] = useState<Category[]>([]);
  const [ingredients, setIngredients] = useState<CatalogIngredient[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  // Lưu gợi ý từ server kèm theo `query` tương ứng để tránh hiển thị nhầm gợi ý của từ khóa cũ.
  const [remoteSuggestions, setRemoteSuggestions] = useState<{
    query: string;
    items: SearchSuggestion[];
  }>({ query: "", items: [] });
  const [refreshing, setRefreshing] = useState(false);

  // Debounce từ khóa:
  // - debouncedQuery: chờ người dùng ngừng gõ lâu hơn một chút rồi mới gọi tìm kiếm chính.
  // - debouncedSuggest: phản hồi nhanh hơn để hiện gợi ý từ khóa kịp thời.
  const debouncedQuery = useDebouncedValue(filters.query, SEARCH_DEBOUNCE_MS);
  const debouncedSuggest = useDebouncedValue(
    filters.query,
    SUGGEST_DEBOUNCE_MS,
  );

  // Đánh dấu người dùng có đang tìm kiếm hoặc bật ít nhất 1 bộ lọc hay không.
  const hasCriteria = useMemo(
    () =>
      hasAnyAdvancedCriteria({
        ...filters,
        query: debouncedQuery,
      }),
    [filters, debouncedQuery],
  );

  // Khi màn hình đang rỗi (chưa gõ từ khóa và chưa bật bộ lọc nào),
  // tự động đổi sortBy sang "rating" để phần "Món ăn gợi ý" hiện các món điểm cao nhất.
  const effectiveFilters = useMemo<AdvancedSearchFilters>(
    () => ({
      ...filters,
      query: debouncedQuery,
      sortBy:
        !hasCriteria && filters.sortBy === "relevance"
          ? "rating"
          : filters.sortBy,
    }),
    [filters, debouncedQuery, hasCriteria],
  );

  // Giao việc gọi RPC tìm kiếm + phân trang cho `useAdvancedSearch`.
  const search = useAdvancedSearch(supabase, effectiveFilters, userKey);

  // Tải danh mục, danh sách nguyên liệu, và lịch sử tìm kiếm 1 lần khi mở màn hình.
  useEffect(() => {
    let active = true;
    fetchCategories(supabase).then(
      (c) => active && setCategories(c),
      () => undefined,
    );
    fetchCatalogIngredients(supabase).then(
      (list) => active && setIngredients(list),
      () => undefined,
    );
    loadSearchHistory().then((h) => active && setHistory(h));
    return () => {
      active = false;
    };
  }, [supabase]);

  // Gọi API gợi ý từ khóa mỗi khi `debouncedSuggest` thay đổi.
  useEffect(() => {
    const q = debouncedSuggest.trim();
    if (!q) return;
    let active = true;
    suggestSearchTerms(supabase, q, 8).then(
      (items) => active && setRemoteSuggestions({ query: q, items }),
      () => active && setRemoteSuggestions({ query: q, items: [] }),
    );
    return () => {
      active = false;
    };
  }, [supabase, debouncedSuggest]);

  // Chỉ dùng gợi ý từ server nếu nó khớp đúng với từ khóa đã debounce hiện tại.
  const activeRemoteSuggestions = useMemo(
    () =>
      debouncedSuggest.trim() &&
      remoteSuggestions.query === debouncedSuggest.trim()
        ? remoteSuggestions.items
        : [],
    [debouncedSuggest, remoteSuggestions],
  );

  // Fallback cục bộ: nếu server chưa trả về gợi ý (hoặc rỗng),
  // tự lọc trên danh sách nguyên liệu đã tải sẵn (hỗ trợ gõ tiếng Việt không dấu qua `foldVi`).
  const localIngredientSuggestions = useMemo<SearchSuggestion[]>(() => {
    const q = foldVi(filters.query);
    if (!q || activeRemoteSuggestions.length > 0) return [];
    return ingredients
      .filter(
        (ing) =>
          foldVi(ing.name).includes(q) ||
          ing.aliases.some((a) => foldVi(a).includes(q)),
      )
      .slice(0, 5)
      .map((ing) => ({
        kind: "ingredient",
        id: ing.id,
        label: ing.name,
        slug: ing.slug,
      }));
  }, [filters.query, ingredients, activeRemoteSuggestions.length]);

  // Ưu tiên gợi ý từ server; nếu không có thì dùng gợi ý nguyên liệu cục bộ.
  const suggestions =
    activeRemoteSuggestions.length > 0
      ? activeRemoteSuggestions
      : localIngredientSuggestions;

  // Chỉ hiện hộp gợi ý khi ô nhập đang focus, có chữ, và có ít nhất 1 gợi ý.
  const showSuggestions =
    inputFocused && filters.query.trim().length > 0 && suggestions.length > 0;

  // Đếm số bộ lọc đang bật để hiển thị badge trên nút lọc.
  const activeFilterCount = useMemo(
    () => countActiveAdvancedFilters(filters),
    [filters],
  );

  // Map slug -> tên tiếng Việt của danh mục để `buildActiveTags` hiển thị tên đẹp trên chip.
  const categoryNameBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c.name])),
    [categories],
  );

  // Tạo danh sách các chip bộ lọc đang bật (kèm callback bấm X để gỡ từng cái).
  const activeTags = useMemo(
    () => buildActiveTags(filters, categoryNameBySlug, setFilters),
    [filters, categoryNameBySlug],
  );

  // Chốt từ khóa khi người dùng bấm Enter, chọn gợi ý, hoặc bấm lịch sử/từ khóa nhanh:
  // cập nhật query, đóng bàn phím + ẩn hộp gợi ý, và lưu vào lịch sử trên máy.
  const commitQuery = useCallback((term: string) => {
    const cleaned = term.trim();
    setFilters((f) => ({ ...f, query: cleaned }));
    setInputFocused(false);
    Keyboard.dismiss();
    if (cleaned) {
      addSearchHistory(cleaned).then(setHistory);
    }
  }, []);

  // Cập nhật query khi đang gõ (hoặc khi bấm nút X xóa sạch ô tìm kiếm).
  const setQuery = useCallback((query: string, focus = true) => {
    setFilters((f) => ({ ...f, query }));
    if (focus) setInputFocused(true);
  }, []);

  // Xóa toàn bộ từ khóa lẫn bộ lọc về mặc định.
  const resetAll = useCallback(() => {
    setFilters(EMPTY_ADVANCED_FILTERS);
  }, []);

  // Chỉ xóa các bộ lọc nâng cao, giữ nguyên từ khóa đang gõ.
  const clearFiltersOnly = useCallback(() => {
    setFilters((f) => ({ ...EMPTY_ADVANCED_FILTERS, query: f.query }));
  }, []);

  // Cập nhật một phần bộ lọc (dùng cho các nút "Gợi ý nhanh" ở trạng thái rỗi).
  const patchFilters = useCallback((patch: Partial<AdvancedSearchFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
  }, []);

  // Mở modal bộ lọc nâng cao (ẩn bàn phím và hộp gợi ý trước cho gọn).
  const openFilterModal = useCallback(() => {
    Keyboard.dismiss();
    setInputFocused(false);
    setFilterModalOpen(true);
  }, []);

  // Áp dụng bộ lọc nháp từ modal và đóng modal.
  const applyFilters = useCallback((next: AdvancedSearchFilters) => {
    setFilters(next);
    setFilterModalOpen(false);
  }, []);

  // Xử lý kéo để làm mới danh sách kết quả.
  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    search.retry();
    setTimeout(() => setRefreshing(false), 300);
  }, [search]);

  // Xóa 1 mục khỏi lịch sử tìm kiếm.
  const removeHistoryTerm = useCallback((term: string) => {
    removeSearchHistory(term).then(setHistory);
  }, []);

  // Xóa toàn bộ lịch sử tìm kiếm.
  const clearAllHistory = useCallback(() => {
    clearSearchHistory().then(setHistory);
  }, []);

  return {
    supabase,
    signedIn,
    filters,
    filterModalOpen,
    setFilterModalOpen,
    setInputFocused,
    categories,
    ingredients,
    history,
    refreshing,
    hasCriteria,
    search,
    suggestions,
    showSuggestions,
    activeFilterCount,
    activeTags,
    commitQuery,
    setQuery,
    resetAll,
    clearFiltersOnly,
    patchFilters,
    openFilterModal,
    applyFilters,
    handleRefresh,
    removeHistoryTerm,
    clearAllHistory,
  };
}
