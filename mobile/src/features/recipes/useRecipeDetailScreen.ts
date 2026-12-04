import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/AuthProvider";
import { checkRecipeAvailability } from "@/features/pantry/pantryApi";
import { usePantry } from "@/features/pantry/usePantry";
import { clampServings, MIN_SERVINGS } from "@/features/recipes/servings";
import type { IngredientLine, RecipeDetail } from "@/features/recipes/types";
import { triggerHaptic } from "@/lib/haptics";
import { useSupabase } from "@/lib/supabase";

export type ShopNotice = {
  tone: "success" | "error";
  text: string;
};

/** Manages servings scaling, pantry availability, shopping additions, and cook launch for RecipeDetailScreen. */
export function useRecipeDetailScreen(
  recipe: RecipeDetail,
  onCook: (servings: number) => void,
) {
  const supabase = useSupabase();
  const { status, session } = useAuth();
  const userId = status === "signedIn" && session ? session.user.id : null;
  const pantry = usePantry(supabase, userId);
  const { reload: reloadPantry } = pantry;
  const didMountFocus = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!didMountFocus.current) {
        didMountFocus.current = true;
        return;
      }
      if (userId) reloadPantry();
    }, [userId, reloadPantry]),
  );

  const base = recipe.defaultServings;
  const [servings, setServings] = useState(base ?? MIN_SERVINGS);
  const [shopNotice, setShopNotice] = useState<ShopNotice | null>(null);
  const [showMissingModal, setShowMissingModal] = useState(false);
  const [addingMissing, setAddingMissing] = useState(false);

  const availability = useMemo(
    () =>
      userId && !pantry.loading && !pantry.error
        ? checkRecipeAvailability(recipe, servings, pantry.items)
        : null,
    [userId, pantry.loading, pantry.error, pantry.items, recipe, servings],
  );

  const decrementServings = useCallback(() => {
    triggerHaptic("light");
    setServings((s) => clampServings(s - 1));
  }, []);

  const incrementServings = useCallback(() => {
    triggerHaptic("light");
    setServings((s) => clampServings(s + 1));
  }, []);

  const resetServings = useCallback(() => {
    if (base !== null) setServings(base);
  }, [base]);

  const addSingleMissing = useCallback(
    async (line: IngredientLine) => {
      if (!userId) return;
      setShopNotice(null);
      try {
        const { addIngredientLines } =
          await import("@/features/shopping/shoppingApi");
        await addIngredientLines(supabase, userId, [line], base, servings);
        triggerHaptic("success");
        setShopNotice({
          tone: "success",
          text: `Đã thêm "${line.name}" vào danh sách đi chợ.`,
        });
      } catch (e) {
        setShopNotice({
          tone: "error",
          text: e instanceof Error ? e.message : "Không thêm được vào đi chợ.",
        });
      }
    },
    [supabase, userId, base, servings],
  );

  const addAllMissingAndClose = useCallback(async () => {
    if (!userId || !availability) return;
    setAddingMissing(true);
    try {
      const { addIngredientLines } =
        await import("@/features/shopping/shoppingApi");
      const lines = availability.missingOrInsufficient.map((m) => m.line);
      await addIngredientLines(supabase, userId, lines, base, servings);
      triggerHaptic("success");
      setShowMissingModal(false);
      setShopNotice({
        tone: "success",
        text: `Đã thêm ${lines.length} nguyên liệu còn thiếu vào danh sách đi chợ.`,
      });
    } catch (e) {
      setShopNotice({
        tone: "error",
        text: e instanceof Error ? e.message : "Không thêm được vào đi chợ.",
      });
      setShowMissingModal(false);
    } finally {
      setAddingMissing(false);
    }
  }, [supabase, userId, availability, base, servings]);

  const handleStartCook = useCallback(() => {
    if (availability && availability.missingOrInsufficient.length > 0) {
      setShowMissingModal(true);
      return;
    }
    onCook(servings);
  }, [availability, onCook, servings]);

  return {
    userId,
    servings,
    base,
    canScale: base !== null,
    shopNotice,
    showMissingModal,
    setShowMissingModal,
    addingMissing,
    availability,
    decrementServings,
    incrementServings,
    resetServings,
    addSingleMissing,
    addAllMissingAndClose,
    handleStartCook,
  };
}
