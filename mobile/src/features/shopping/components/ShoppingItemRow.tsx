import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { formatQuantity } from "@/features/recipes/utils/servings";
import { colors, radius, spacing, touchTarget } from "@/theme/tokens";

import type { ShoppingItem } from "@/features/shopping/api/shoppingApi";

/** "500 g", "2⅓ quả", or "" when the quantity is unknown. */
export function itemQuantity(
  item: Pick<ShoppingItem, "quantity" | "unit">,
): string {
  if (item.quantity === null) return "";
  const q = formatQuantity(item.quantity, true);
  return item.unit ? `${q} ${item.unit}` : q;
}

type ShoppingItemRowProps = {
  item: ShoppingItem;
  onToggle: () => void;
  onRemove: () => void;
};

/** Single checkable shopping list row with optional quantity, note, and delete button. */
export function ShoppingItemRow({
  item,
  onToggle,
  onRemove,
}: ShoppingItemRowProps) {
  const qty = itemQuantity(item);
  return (
    <View style={styles.item} testID="shopping-item">
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.isChecked }}
        accessibilityLabel={qty ? `${item.label}, ${qty}` : item.label}
        onPress={onToggle}
        style={styles.check}
      >
        <View style={[styles.box, item.isChecked ? styles.boxOn : null]}>
          {item.isChecked ? (
            <AppIcon name="checkmark" size={16} tone="onPrimary" />
          ) : null}
        </View>
        <View style={styles.text}>
          <AppText style={item.isChecked ? styles.done : null}>
            {item.label}
          </AppText>
          {qty ? (
            <AppText variant="caption" tone="muted" tabularNums>
              {qty}
            </AppText>
          ) : null}
          {item.note ? (
            <AppText variant="caption" tone="muted">
              {item.note}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Xóa ${item.label}`}
        onPress={onRemove}
        hitSlop={6}
        style={styles.removeBtn}
      >
        <AppIcon name="trash-outline" size={18} tone="muted" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  check: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: touchTarget,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: colors.primary },
  text: { flex: 1, gap: spacing.xxs },
  done: { textDecorationLine: "line-through", color: colors.textMuted },
  removeBtn: {
    width: touchTarget - 8,
    height: touchTarget - 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
});
