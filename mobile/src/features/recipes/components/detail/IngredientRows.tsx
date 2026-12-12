import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import {
  pantryTopUp,
  stockText,
  type IngredientAvailability,
} from "@/features/pantry/api/pantryApi";
import { colors, radius, spacing } from "@/theme/tokens";

import { joinMeta } from "@/features/recipes/utils/format";
import { quantityText } from "@/features/recipes/utils/servings";
import type { IngredientLine } from "@/features/recipes/types";

/** Ingredient list scaled to `servings`. Shared by the detail and cooking screens. */
export function IngredientRows({
  ingredients,
  defaultServings,
  servings,
  availability,
  addedToShopping,
  onAddMissing,
  onAddToPantry,
}: {
  ingredients: IngredientLine[];
  defaultServings: number | null;
  servings: number;
  availability?: IngredientAvailability[];
  /** Lines (by sortOrder) already sent to the shopping list at these servings. */
  addedToShopping?: ReadonlySet<number>;
  onAddMissing?: (line: IngredientLine) => void;
  onAddToPantry?: (item: IngredientAvailability) => void;
}) {
  if (ingredients.length === 0)
    return <AppText tone="muted">Chưa có danh sách nguyên liệu.</AppText>;

  const availBySort = new Map<number, IngredientAvailability>();
  if (availability) {
    for (const a of availability) availBySort.set(a.line.sortOrder, a);
  }

  return (
    <View style={styles.list}>
      {ingredients.map((i, idx) => {
        const note = joinMeta([i.preparationNote, i.quantityNote]);
        const av = availBySort.get(i.sortOrder);
        const isLast = idx === ingredients.length - 1;

        return (
          <View
            key={i.sortOrder}
            style={[styles.row, !isLast ? styles.rowDivider : null]}
            testID="ingredient-row"
          >
            <View style={styles.main}>
              <AppText style={styles.name}>
                {i.name}
                {i.isOptional ? " (tùy chọn)" : ""}
              </AppText>
              <AppText
                tone="primary"
                tabularNums
                style={styles.qty}
                testID="ingredient-qty"
              >
                {quantityText(
                  i.quantity,
                  i.unit,
                  i.basis,
                  defaultServings,
                  servings,
                )}
              </AppText>
            </View>
            {note ? (
              <AppText variant="caption" tone="muted">
                {note}
              </AppText>
            ) : null}
            {av ? (
              <View style={styles.pantryRow}>
                {av.status === "available" ? (
                  <View style={[styles.badge, styles.badgeOk]}>
                    <AppIcon name="checkmark-circle" size={14} tone="success" />
                    <AppText variant="caption" tone="success">
                      {av.pantryItem
                        ? `Đã có trong tủ (${stockText(av.pantryItem)})`
                        : "Có sẵn"}
                    </AppText>
                  </View>
                ) : av.status === "insufficient" ? (
                  <View style={[styles.badge, styles.badgeWarn]}>
                    <AppIcon name="alert-circle" size={14} tone="primary" />
                    <AppText variant="caption" tone="primary">
                      {av.pantryItem
                        ? `Thiếu (tủ còn ${stockText(av.pantryItem)})`
                        : "Không đủ"}
                    </AppText>
                  </View>
                ) : av.status === "unverified" && av.pantryItem ? (
                  <View style={[styles.badge, styles.badgeWarn]}>
                    <AppIcon name="help-circle-outline" size={14} tone="primary" />
                    <AppText variant="caption" tone="primary">
                      {`Tủ có ${stockText(av.pantryItem)}, chưa so được với ${i.unit ?? "đơn vị món"}`}
                    </AppText>
                  </View>
                ) : av.status === "missing" ? (
                  <View style={[styles.badge, styles.badgeWarn]}>
                    <AppIcon
                      name="alert-circle-outline"
                      size={14}
                      tone="primary"
                    />
                    <AppText variant="caption" tone="primary">
                      Thiếu
                    </AppText>
                  </View>
                ) : av.status === "self_prepared" ? (
                  <AppText variant="caption" tone="muted">
                    Tự chuẩn bị
                  </AppText>
                ) : null}

                {/* "Có sẵn" also offers the shopping list: that is how the user says it ran out. */}
                {(av.status === "missing" ||
                  av.status === "insufficient" ||
                  (av.status === "available" && !av.pantryItem)) &&
                onAddMissing ? (
                  <AddChip
                    title="Đi chợ"
                    label={`Thêm ${i.name} vào đi chợ`}
                    added={
                      av.status !== "available" &&
                      addedToShopping?.has(i.sortOrder)
                    }
                    onPress={() => onAddMissing(i)}
                  />
                ) : null}
                {onAddToPantry && av.status !== "optional" && pantryTopUp(av) ? (
                  <AddChip
                    title="Tủ lạnh"
                    label={`Thêm ${i.name} vào tủ lạnh`}
                    onPress={() => onAddToPantry(av)}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function AddChip({
  title,
  label,
  added = false,
  onPress,
}: {
  title: string;
  label: string;
  added?: boolean;
  onPress: () => void;
}) {
  const tone = added ? "success" : "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={added ? `${label}, đã thêm` : label}
      accessibilityState={{ disabled: added }}
      disabled={added}
      onPress={onPress}
      style={({ pressed }) => [
        styles.addBtn,
        added ? styles.addBtnDone : null,
        pressed ? styles.addBtnPressed : null,
      ]}
    >
      <AppIcon name={added ? "checkmark" : "add"} size={14} tone={tone} />
      <AppText variant="caption" tone={tone} style={styles.addBtnText}>
        {added ? "Đã thêm" : title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  row: { gap: spacing.xs, paddingVertical: spacing.sm },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  main: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  name: { flex: 1 },
  qty: { fontWeight: "600", textAlign: "right" },
  pantryRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    borderRadius: radius.pill,
  },
  badgeOk: { backgroundColor: colors.successSoft },
  badgeWarn: { backgroundColor: colors.primarySoft },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  addBtnDone: { borderColor: colors.success },
  addBtnPressed: { backgroundColor: colors.primarySoft },
  addBtnText: { fontWeight: "600" },
});
