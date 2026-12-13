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

export type SearchInitialParams = {
  initialQuery?: string;
  initialCategorySlug?: string;
};

/** Orchestrates search filters, suggestions, history, and paginated results for SearchScreen. */
export function useSearchScreen(params?: SearchInitialParams) {
  const supabase = useSupabase();
  const { status, session } = useAuth();
  const signedIn = status === "signedIn";
  const userKey = signedIn && session ? session.user.id : "anon";

  const [filters, setFilters] = useState<AdvancedSearchFilters>(() => ({
    ...EMPTY_ADVANCED_FILTERS,
    query: params?.initialQuery ?? "",
    categorySlugs: params?.initialCategorySlug
      ? [params.initialCategorySlug]
      : [],
  }));
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [ingredients, setIngredients] = useState<CatalogIngredient[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [remoteSuggestions, setRemoteSuggestions] = useState<{
    query: string;
    items: SearchSuggestion[];
  }>({ query: "", items: [] });
  const [refreshing, setRefreshing] = useState(false);

  const debouncedQuery = useDebouncedValue(filters.query, SEARCH_DEBOUNCE_MS);
  const debouncedSuggest = useDebouncedValue(
    filters.query,
    SUGGEST_DEBOUNCE_MS,
  );

  const hasCriteria = useMemo(
    () =>
      hasAnyAdvancedCriteria({
        ...filters,
        query: debouncedQuery,
      }),
    [filters, debouncedQuery],
  );

  // When idle (no query and no active filter), show top-rated recipes as suggestions.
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

  const search = useAdvancedSearch(supabase, effectiveFilters, userKey);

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

  const activeRemoteSuggestions = useMemo(
    () =>
      debouncedSuggest.trim() &&
      remoteSuggestions.query === debouncedSuggest.trim()
        ? remoteSuggestions.items
        : [],
    [debouncedSuggest, remoteSuggestions],
  );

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

  const suggestions =
    activeRemoteSuggestions.length > 0
      ? activeRemoteSuggestions
      : localIngredientSuggestions;
  const showSuggestions =
    inputFocused && filters.query.trim().length > 0 && suggestions.length > 0;

  const activeFilterCount = useMemo(
    () => countActiveAdvancedFilters(filters),
    [filters],
  );

  const categoryNameBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c.name])),
    [categories],
  );

  const activeTags = useMemo(
    () => buildActiveTags(filters, categoryNameBySlug, setFilters),
    [filters, categoryNameBySlug],
  );

  const commitQuery = useCallback((term: string) => {
    const cleaned = term.trim();
    setFilters((f) => ({ ...f, query: cleaned }));
    setInputFocused(false);
    Keyboard.dismiss();
    if (cleaned) {
      addSearchHistory(cleaned).then(setHistory);
    }
  }, []);

  const setQuery = useCallback((query: string, focus = true) => {
    setFilters((f) => ({ ...f, query }));
    if (focus) setInputFocused(true);
  }, []);

  const resetAll = useCallback(() => {
    setFilters(EMPTY_ADVANCED_FILTERS);
  }, []);

  const clearFiltersOnly = useCallback(() => {
    setFilters((f) => ({ ...EMPTY_ADVANCED_FILTERS, query: f.query }));
  }, []);

  const patchFilters = useCallback((patch: Partial<AdvancedSearchFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
  }, []);

  const openFilterModal = useCallback(() => {
    Keyboard.dismiss();
    setInputFocused(false);
    setFilterModalOpen(true);
  }, []);

  const applyFilters = useCallback((next: AdvancedSearchFilters) => {
    setFilters(next);
    setFilterModalOpen(false);
  }, []);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    search.retry();
    setTimeout(() => setRefreshing(false), 300);
  }, [search]);

  const removeHistoryTerm = useCallback((term: string) => {
    removeSearchHistory(term).then(setHistory);
  }, []);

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
