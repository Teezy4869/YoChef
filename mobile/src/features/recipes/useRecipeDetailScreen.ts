import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useMemo, useRef, useState } from "react";

import { useAuth } from "@/features/auth/AuthProvider";
import {
  addOrMergePantryItems,
  checkRecipeAvailability,
  pantryTopUp,
  removePantryItem,
  type IngredientAvailability,
  type PantryEntryInput,
  type PantryItem,
} from "@/features/pantry/pantryApi";
import { usePantry } from "@/features/pantry/usePantry";
import { clampServings, MIN_SERVINGS } from "@/features/recipes/servings";
import type { IngredientLine, RecipeDetail } from "@/features/recipes/types";
import { addIngredientLines } from "@/features/shopping/shoppingApi";
import { getErrorMessage } from "@/lib/errors";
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
  // Lines sent to the shopping list, at the servings they were sent for.
  const [sent, setSent] = useState<{ servings: number; lines: Set<number> }>({
    servings: 0,
    lines: new Set(),
  });
  const addedToShopping = sent.servings === servings ? sent.lines : undefined;
  const markSent = useCallback(
    (lines: IngredientLine[], on: boolean) =>
      setSent((s) => {
        const next = new Set(s.servings === servings ? s.lines : []);
        for (const l of lines) {
          if (on) next.add(l.sortOrder);
          else next.delete(l.sortOrder);
        }
        return { servings, lines: next };
      }),
    [servings],
  );
  const [addingMissing, setAddingMissing] = useState(false);
  const [addingToPantry, setAddingToPantry] = useState(false);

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

  const pantryItems = pantry.items;
  const sending = useRef(new Set<number>());

  const addSingleMissing = useCallback(
    async (line: IngredientLine) => {
      if (!userId || sending.current.has(line.sortOrder)) return;
      sending.current.add(line.sortOrder);
      setShopNotice(null);
      markSent([line], true); // before the request: a second tap must not add it again
      try {
        const added = await addIngredientLines(
          supabase,
          userId,
          [line],
          base,
          servings,
        );
        // Stock without an amount: buying it again means it ran out.
        const ranOut = pantryItems.filter(
          (p) => p.ingredientId === line.ingredientId && p.quantity === null,
        );
        for (const p of ranOut) await removePantryItem(supabase, p.id);
        if (ranOut.length > 0) reloadPantry();
        triggerHaptic("success");
        setShopNotice({
          tone: "success",
          text:
            (added.length > 0
              ? `Đã thêm "${line.name}" vào danh sách đi chợ.`
              : `"${line.name}" đã có trong danh sách đi chợ.`) +
            (ranOut.length > 0 ? " Đã bỏ khỏi tủ lạnh." : ""),
        });
      } catch (e) {
        markSent([line], false);
        setShopNotice({
          tone: "error",
          text: e instanceof Error ? e.message : "Không thêm được vào đi chợ.",
        });
      } finally {
        sending.current.delete(line.sortOrder);
      }
    },
    [supabase, userId, base, servings, markSent, pantryItems, reloadPantry],
  );

  const addAllMissingAndClose = useCallback(async () => {
    if (!userId || !availability) return;
    setAddingMissing(true);
    try {
      const lines = availability.missingOrInsufficient.map((m) => m.line);
      const added = await addIngredientLines(
        supabase,
        userId,
        lines,
        base,
        servings,
      );
      triggerHaptic("success");
      markSent(lines, true);
      setShowMissingModal(false);
      setShopNotice({
        tone: "success",
        text:
          added.length > 0
            ? `Đã thêm ${added.length} nguyên liệu còn thiếu vào danh sách đi chợ.`
            : "Các nguyên liệu còn thiếu đã có trong danh sách đi chợ.",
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
  }, [supabase, userId, availability, base, servings, markSent]);

  // The stock each ingredient was last topped up from: until the pantry reloads, a
  // second tap would add the same shortfall again.
  const toppedUpFrom = useRef(new Map<string, PantryItem[]>());

  const addToPantry = useCallback(
    async (items: IngredientAvailability[]) => {
      const done = toppedUpFrom.current;
      const key = (e: PantryEntryInput) => `${e.ingredientId} ${e.unit}`;
      const entries = items
        .map(pantryTopUp)
        .filter((e): e is PantryEntryInput => e !== null)
        .filter((e) => done.get(key(e)) !== pantryItems);
      for (const e of entries) done.set(key(e), pantryItems);
      try {
        await addOrMergePantryItems(supabase, entries);
      } catch (e) {
        for (const entry of entries) done.delete(key(entry));
        throw e;
      }
      triggerHaptic("success");
      reloadPantry();
      return entries.length;
    },
    [supabase, pantryItems, reloadPantry],
  );

  const addSingleToPantry = useCallback(
    async (item: IngredientAvailability) => {
      setShopNotice(null);
      try {
        await addToPantry([item]);
        setShopNotice({
          tone: "success",
          text: `Đã thêm "${item.line.name}" vào tủ lạnh.`,
        });
      } catch (e) {
        setShopNotice({ tone: "error", text: getErrorMessage(e, "Không thêm được vào tủ lạnh.", true) });
      }
    },
    [addToPantry],
  );

  const addAllToPantry = useCallback(async () => {
    setShopNotice(null);
    if (!availability) {
      reloadPantry();
      setShopNotice({ tone: "error", text: "Chưa tải được tủ lạnh. Vui lòng thử lại." });
      return;
    }
    setAddingToPantry(true);
    try {
      const count = await addToPantry(availability.lines);
      setShopNotice({
        tone: "success",
        text:
          count > 0
            ? `Đã thêm ${count} nguyên liệu vào tủ lạnh.`
            : "Tủ lạnh đã có đủ nguyên liệu của món này.",
      });
    } catch (e) {
      setShopNotice({ tone: "error", text: getErrorMessage(e, "Không thêm được vào tủ lạnh.", true) });
    } finally {
      setAddingToPantry(false);
    }
  }, [addToPantry, availability, reloadPantry]);

  const addAllToPantryAndCook = useCallback(async () => {
    if (!availability) return;
    setAddingToPantry(true);
    try {
      await addToPantry(availability.missingOrInsufficient);
      setShowMissingModal(false);
      onCook(servings);
    } catch (e) {
      setShowMissingModal(false);
      setShopNotice({ tone: "error", text: getErrorMessage(e, "Không thêm được vào tủ lạnh.", true) });
    } finally {
      setAddingToPantry(false);
    }
  }, [addToPantry, availability, onCook, servings]);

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
    addedToShopping,
    showMissingModal,
    setShowMissingModal,
    addingMissing,
    addingToPantry,
    availability,
    decrementServings,
    incrementServings,
    resetServings,
    addSingleMissing,
    addAllMissingAndClose,
    addSingleToPantry,
    addAllToPantry,
    addAllToPantryAndCook,
    handleStartCook,
  };
}
