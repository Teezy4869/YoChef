import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useMemo, useRef, useState } from "react";

import { usePantry } from "@/features/pantry/hooks/usePantry";
import { useSupabase } from "@/lib/supabase";

import type { ShoppingSegment } from "@/features/shopping/components/ShoppingHeader";
import { useShoppingList } from "./useShoppingList";

/** Orchestrates shopping list + pantry state, tab focus reloads, and modal/segment UI state. */
export function useShoppingScreen(userId: string) {
  const supabase = useSupabase();
  const list = useShoppingList(supabase, userId);
  const pantry = usePantry(supabase, userId);
  const { reload: reloadList } = list;
  const { reload: reloadPantry } = pantry;
  const didMountFocus = useRef(false);

  // Items added from a recipe page or deducted in cooking appear when the tab comes back into view.
  useFocusEffect(
    useCallback(() => {
      if (!didMountFocus.current) {
        didMountFocus.current = true;
        return;
      }
      reloadList();
      reloadPantry();
    }, [reloadList, reloadPantry]),
  );

  const [segment, setSegment] = useState<ShoppingSegment>("shopping");
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [showPantryAddSheet, setShowPantryAddSheet] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const toBuy = useMemo(
    () => list.items.filter((i) => !i.isChecked),
    [list.items],
  );
  const bought = useMemo(
    () => list.items.filter((i) => i.isChecked),
    [list.items],
  );

  const handleRefresh = () => {
    setRefreshing(true);
    reloadList();
    reloadPantry();
    setTimeout(() => setRefreshing(false), 300);
  };

  const reloadAll = () => {
    reloadList();
    reloadPantry();
  };

  return {
    list,
    pantry,
    segment,
    setSegment,
    showAddSheet,
    setShowAddSheet,
    showPantryAddSheet,
    setShowPantryAddSheet,
    refreshing,
    toBuy,
    bought,
    handleRefresh,
    reloadAll,
  };
}
