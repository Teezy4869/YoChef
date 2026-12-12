import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/features/auth/stores/AuthProvider";
import {
  matchRecipesFromPantry,
  type PantryMatchRecipe,
} from "@/features/pantry/api/pantryApi";
import { fetchCategories } from "@/features/recipes/api/recipeApi";
import {
  EMPTY_FILTERS,
  type Category,
  type SearchFilters,
} from "@/features/recipes/types";
import { useRecipeSearch } from "@/features/recipes/hooks/useRecipeSearch";
import { useSupabase } from "@/lib/supabase";

/** Orchestrates HomeScreen recipe feed, category filters, and pantry-match mode. */
export function useHomeScreen() {
  const supabase = useSupabase();
  const { status, session } = useAuth();
  const signedIn = status === "signedIn";
  const userId = signedIn && session ? session.user.id : undefined;

  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [pantrySelected, setPantrySelected] = useState(false);
  const pantryOnly = signedIn && pantrySelected;
  const [pantryReloadTick, setPantryReloadTick] = useState(0);
  const [pantryResult, setPantryResult] = useState<{
    key: string;
    error: string | null;
    items: PantryMatchRecipe[];
    total: number;
  } | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const search = useRecipeSearch(supabase, filters);

  // Categories are a convenience: if they fail to load, search still works.
  useEffect(() => {
    let active = true;
    fetchCategories(supabase).then(
      (c) => active && setCategories(c),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [supabase]);

  useFocusEffect(
    useCallback(() => {
      if (pantryOnly) setPantryReloadTick((n) => n + 1);
    }, [pantryOnly]),
  );

  const pantryKey = `${signedIn ? "1" : "0"}:${pantryReloadTick}`;

  useEffect(() => {
    if (!pantryOnly) return;
    let active = true;
    matchRecipesFromPantry(supabase, { limit: 40, offset: 0 }).then(
      (res) =>
        active &&
        setPantryResult({
          key: pantryKey,
          error: null,
          items: res.items,
          total: res.total,
        }),
      (e: unknown) =>
        active &&
        setPantryResult({
          key: pantryKey,
          error:
            e instanceof Error ? e.message : "Không gợi ý được món từ tủ lạnh.",
          items: [],
          total: 0,
        }),
    );
    return () => {
      active = false;
    };
  }, [supabase, pantryOnly, pantryKey, userId]);

  const currentPantry =
    pantryOnly && pantryResult?.key === pantryKey ? pantryResult : null;
  const pantryState = {
    loading: pantryOnly && currentPantry === null,
    error: currentPantry?.error ?? null,
    items: currentPantry?.items ?? [],
    total: currentPantry?.total ?? 0,
  };

  const patchFilters = useCallback((patch: Partial<SearchFilters>) => {
    setPantrySelected(false);
    setFilters((f) => ({ ...f, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(EMPTY_FILTERS);
  }, []);

  const retryPantry = useCallback(() => {
    setPantryReloadTick((n) => n + 1);
  }, []);

  const hasFilters =
    filters.query.trim() !== "" ||
    filters.categorySlug !== null ||
    filters.difficulty !== null ||
    filters.maxTotalMinutes !== null;

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    if (pantryOnly) {
      setPantryReloadTick((n) => n + 1);
    } else {
      search.retry();
    }
    setTimeout(() => setRefreshing(false), 300);
  }, [pantryOnly, search]);

  return {
    supabase,
    signedIn,
    filters,
    categories,
    pantryOnly,
    setPantrySelected,
    pantryState,
    search,
    hasFilters,
    refreshing,
    patchFilters,
    resetFilters,
    retryPantry,
    handleRefresh,
  };
}
