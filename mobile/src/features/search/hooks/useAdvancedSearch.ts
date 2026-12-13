import { useCallback, useEffect, useRef, useState } from "react";

import { getErrorMessage } from "@/lib/errors";
import type { YoChefClient } from "@/lib/supabase";
import { PAGE_SIZE } from "@/features/recipes/api/recipeApi";
import { searchRecipesAdvanced } from "@/features/search/api/searchApi";
import type { AdvancedSearchFilters, RecipeSummary } from "@/features/recipes/types";

type Result = {
  key: string;
  items: RecipeSummary[];
  total: number;
  error: string | null;
};

export function countActiveAdvancedFilters(f: AdvancedSearchFilters): number {
  let count = 0;
  if (f.categorySlugs.length > 0) count++;
  if (f.difficulties.length > 0) count++;
  if (f.timeRange !== null) count++;
  if (f.servingsRange !== null) count++;
  if (f.includeIngredients.length > 0) count++;
  if (f.excludeIngredients.length > 0) count++;
  if (f.minRating !== null) count++;
  if (f.hasVideo) count++;
  if (f.pantryMode !== null) count++;
  if (f.sortBy !== "relevance") count++;
  return count;
}

export function hasAnyAdvancedCriteria(f: AdvancedSearchFilters): boolean {
  return f.query.trim().length > 0 || countActiveAdvancedFilters(f) > 0;
}

/**
 * Paged advanced recipe search. `filters` must already be debounced for query typing.
 */
export function useAdvancedSearch(
  client: YoChefClient,
  filters: AdvancedSearchFilters,
  userKey = "anon",
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  const key = JSON.stringify([
    userKey,
    filters.query.trim(),
    filters.categorySlugs,
    filters.difficulties,
    filters.timeRange,
    filters.servingsRange,
    filters.includeIngredients.map((i) => i.id),
    filters.excludeIngredients.map((i) => i.id),
    filters.minRating,
    filters.hasVideo,
    filters.pantryMode,
    filters.sortBy,
    attempt,
  ]);

  const keyRef = useRef(key);
  const filtersRef = useRef(filters);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    keyRef.current = key;
    filtersRef.current = filters;
  }, [key, filters]);

  useEffect(() => {
    let active = true;
    searchRecipesAdvanced(client, filtersRef.current, { offset: 0 }).then(
      (r) =>
        active &&
        setResult({ key, items: r.items, total: r.total, error: null }),
      (e: unknown) =>
        active && setResult({ key, items: [], total: 0, error: getErrorMessage(e, undefined, true) }),
    );
    return () => {
      active = false;
    };
  }, [client, key]);

  const current = result && result.key === key ? result : null;

  const loadMore = useCallback(async () => {
    if (
      !current ||
      current.error ||
      loadingMoreRef.current ||
      current.items.length >= current.total
    )
      return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreError(null);
    const startKey = keyRef.current;
    try {
      const page = await searchRecipesAdvanced(client, filtersRef.current, {
        offset: current.items.length,
        limit: PAGE_SIZE,
      });
      if (keyRef.current !== startKey) return;
      setResult((prev) => {
        if (!prev || prev.key !== startKey) return prev;
        const seen = new Set(prev.items.map((i) => i.id));
        return {
          ...prev,
          items: [...prev.items, ...page.items.filter((i) => !seen.has(i.id))],
          total: page.total || prev.total,
        };
      });
    } catch (e) {
      if (keyRef.current === startKey) setMoreError(getErrorMessage(e, undefined, true));
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [client, current]);

  return {
    loading: current === null,
    error: current?.error ?? null,
    items: current?.items ?? [],
    total: current?.total ?? 0,
    loadingMore,
    moreError,
    loadMore,
    retry: () => setAttempt((n) => n + 1),
  };
}
