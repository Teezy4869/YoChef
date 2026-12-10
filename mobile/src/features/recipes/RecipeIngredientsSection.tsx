import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import type { IngredientAvailability } from "@/features/pantry/pantryApi";
import { joinMeta } from "@/features/recipes/format";
import { IngredientRows } from "@/features/recipes/IngredientRows";
import { MAX_SERVINGS, MIN_SERVINGS } from "@/features/recipes/servings";
import type {
  IngredientLine,
  RecipeDetail,
  ServingBasis,
} from "@/features/recipes/types";
import type { ShopNotice } from "@/features/recipes/useRecipeDetailScreen";
import { AddToShoppingButton } from "@/features/shopping/AddToShoppingButton";
import { triggerHaptic } from "@/lib/haptics";
import { colors, radius, shadows, spacing, touchTarget } from "@/theme/tokens";

const SERVING_BASIS_LABEL: Record<ServingBasis, string> = {
  book: "Khẩu phần theo sách",
  editor_estimate: "Khẩu phần do biên tập ước tính",
  inferred_yield: "Khẩu phần suy ra từ thành phẩm",
};

const COLLAPSED_INGREDIENTS_LIMIT = 3;

type Props = {
  recipe: RecipeDetail;
  servings: number;
  base: number | null;
  canScale: boolean;
  availability?: IngredientAvailability[];
  shopNotice: ShopNotice | null;
  addedToShopping?: ReadonlySet<number>;
  onDecrementServings: () => void;
  onIncrementServings: () => void;
  onResetServings: () => void;
  onAddMissing?: (line: IngredientLine) => void;
  onAddToPantry?: (item: IngredientAvailability) => void;
  addingToPantry: boolean;
  onPantryChanged: () => void;
  onAddAllToPantry: () => void;
};

/** Servings stepper, ingredient list with collapse toggle, and shopping action for RecipeDetailScreen. */
export function RecipeIngredientsSection({
  recipe,
  servings,
  base,
  canScale,
  availability,
  shopNotice,
  addedToShopping,
  onDecrementServings,
  onIncrementServings,
  onResetServings,
  onAddMissing,
  onAddToPantry,
  addingToPantry,
  onPantryChanged,
  onAddAllToPantry,
}: Props) {
  const [expanded, setExpanded] = useState(false);

  const hasMore = recipe.ingredients.length > COLLAPSED_INGREDIENTS_LIMIT;
  const visibleIngredients =
    hasMore && !expanded
      ? recipe.ingredients.slice(0, COLLAPSED_INGREDIENTS_LIMIT)
      : recipe.ingredients;
  const hiddenCount = recipe.ingredients.length - COLLAPSED_INGREDIENTS_LIMIT;

  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <AppIcon name="list-outline" size={20} tone="primary" />
        <AppText variant="title">Nguyên liệu</AppText>
      </View>

      {canScale ? (
        <View style={styles.stepper} testID="servings-stepper">
          <View style={styles.stepperPill}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Giảm khẩu phần"
              disabled={servings <= MIN_SERVINGS}
              onPress={onDecrementServings}
              style={[
                styles.stepBtn,
                servings <= MIN_SERVINGS ? styles.stepOff : null,
              ]}
            >
              <AppIcon name="remove" size={18} tone="default" />
            </Pressable>
            <AppText
              variant="heading"
              tabularNums
              accessibilityLiveRegion="polite"
              testID="servings-value"
              style={styles.servingsValue}
            >
              {`${servings} người`}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tăng khẩu phần"
              disabled={servings >= MAX_SERVINGS}
              onPress={onIncrementServings}
              style={[
                styles.stepBtn,
                servings >= MAX_SERVINGS ? styles.stepOff : null,
              ]}
            >
              <AppIcon name="add" size={18} tone="default" />
            </Pressable>
          </View>
          {base !== null && servings !== base ? (
            <Button
              title={`Về ${base} người`}
              variant="soft"
              size="sm"
              fullWidth={false}
              onPress={onResetServings}
            />
          ) : null}
        </View>
      ) : (
        <AppText tone="muted">
          Chưa rõ khẩu phần gốc nên không thể điều chỉnh.
        </AppText>
      )}

      {recipe.servingBasis || recipe.servingNote ? (
        <AppText variant="caption" tone="muted">
          {joinMeta([
            recipe.servingBasis
              ? SERVING_BASIS_LABEL[recipe.servingBasis]
              : null,
            recipe.servingNote,
          ])}
        </AppText>
      ) : null}

      <IngredientRows
        ingredients={visibleIngredients}
        defaultServings={base}
        servings={servings}
        availability={availability}
        addedToShopping={addedToShopping}
        onAddMissing={onAddMissing}
        onAddToPantry={onAddToPantry}
      />

      {hasMore ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            expanded
              ? "Ẩn bớt nguyên liệu"
              : `Hiện thêm ${hiddenCount} nguyên liệu`
          }
          onPress={() => {
            triggerHaptic("light");
            setExpanded((v) => !v);
          }}
          style={({ pressed }) => [
            styles.expandBtn,
            pressed ? styles.expandBtnPressed : null,
          ]}
          testID="toggle-ingredients-btn"
        >
          <AppText variant="label" tone="primary">
            {expanded ? "Ẩn bớt" : `Hiện thêm ${hiddenCount} nguyên liệu`}
          </AppText>
          <AppIcon
            name={expanded ? "chevron-up" : "chevron-down"}
            size={16}
            tone="primary"
          />
        </Pressable>
      ) : null}

      {shopNotice ? (
        <Banner tone={shopNotice.tone} message={shopNotice.text} />
      ) : null}

      {recipe.ingredients.length > 0 ? (
        <Button
          title={`Thêm vào tủ lạnh (${servings} người)`}
          icon="snow-outline"
          variant="secondary"
          loading={addingToPantry}
          onPress={onAddAllToPantry}
        />
      ) : null}
      <AddToShoppingButton
        recipe={recipe}
        servings={servings}
        onPantryChanged={onPantryChanged}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  stepperPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    padding: spacing.xs,
  },
  stepBtn: {
    width: touchTarget - 10,
    height: touchTarget - 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  servingsValue: {
    minWidth: 74,
    textAlign: "center",
  },
  stepOff: { opacity: 0.4 },
  expandBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    minHeight: touchTarget - 4,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  expandBtnPressed: { opacity: 0.75 },
});
