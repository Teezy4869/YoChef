import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { NoticeModal } from "@/components/NoticeModal";
import { MoveToPantryModal } from "@/features/pantry/components/MoveToPantryModal";
import { triggerHaptic } from "@/lib/haptics";
import { colors, radius, shadows, spacing, touchTarget } from "@/theme/tokens";

import type { ShoppingItem } from "@/features/shopping/api/shoppingApi";
import { ShoppingAddModal } from "./ShoppingAddModal";
import { ShoppingItemRow } from "./ShoppingItemRow";
import type { useShoppingList } from "@/features/shopping/hooks/useShoppingList";

type ShoppingListState = ReturnType<typeof useShoppingList>;

type ShoppingListTabProps = {
  list: ShoppingListState;
  toBuy: ShoppingItem[];
  bought: ShoppingItem[];
  addSheetOpen: boolean;
  onOpenAddSheet: () => void;
  onCloseAddSheet: () => void;
  onMovedToPantry: () => void;
};

/** Shopping list tab: progress bar, to-buy/bought sections, add sheet, and move-to-pantry flow. */
export function ShoppingListTab({
  list,
  toBuy,
  bought,
  addSheetOpen,
  onOpenAddSheet,
  onCloseAddSheet,
  onMovedToPantry,
}: ShoppingListTabProps) {
  // Track bought items unchecked by the user from being moved to pantry
  const [deselectedForPantry, setDeselectedForPantry] = useState<Set<string>>(
    () => new Set(),
  );
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [movedNotice, setMovedNotice] = useState<string | null>(null);

  const selectedForPantry = useMemo(
    () => bought.filter((i) => !deselectedForPantry.has(i.id)),
    [bought, deselectedForPantry],
  );

  const toggleMoveSelect = (id: string) => {
    triggerHaptic("light");
    setDeselectedForPantry((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const ratio = list.items.length > 0 ? bought.length / list.items.length : 0;

  return (
    <>
      {list.items.length > 0 ? (
        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <AppText variant="label" testID="shopping-progress">
              {`Đã mua ${bought.length}/${list.items.length}`}
            </AppText>
            <AppText variant="caption" tone="muted" tabularNums>
              {`${Math.round(ratio * 100)}%`}
            </AppText>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${ratio * 100}%` }]} />
          </View>
        </View>
      ) : null}

      <NoticeModal text={movedNotice} setText={setMovedNotice} />
      {list.actionError ? (
        <Banner tone="error" message={list.actionError} />
      ) : null}

      {list.items.length === 0 ? (
        <EmptyState
          icon="basket-outline"
          title="Danh sách đang trống"
          message="Thêm món ở nút “+ Thêm món” hoặc bấm “Thêm vào đi chợ” trên trang công thức."
          action={
            <Button
              title="Thêm món cần mua"
              icon="add"
              onPress={onOpenAddSheet}
            />
          }
          testID="shopping-empty"
        />
      ) : null}

      {toBuy.length > 0 ? (
        <View style={styles.sectionCard} testID="shopping-to-buy">
          <View style={styles.sectionHeaderRow}>
            <AppText variant="heading">Cần mua</AppText>
            <Button
              title="Chọn tất cả"
              icon="checkmark-done-outline"
              variant="soft"
              size="sm"
              fullWidth={false}
              onPress={() => {
                triggerHaptic("success");
                void list.checkAll();
              }}
              testID="check-all-btn"
            />
          </View>
          {toBuy.map((i) => (
            <ShoppingItemRow
              key={i.id}
              item={i}
              onToggle={() => {
                triggerHaptic("light");
                list.toggle(i);
              }}
              onRemove={() => list.remove(i)}
            />
          ))}
        </View>
      ) : null}

      {bought.length > 0 ? (
        <View style={styles.sectionCard} testID="shopping-bought">
          <View style={styles.boughtHead}>
            <AppText variant="heading">Đã mua</AppText>
            <AppText variant="caption" tone="muted">
              Chọn các món muốn cất rồi nhấn “Cất vào tủ lạnh”.
            </AppText>
          </View>
          {bought.map((i) => (
            <View key={i.id} style={styles.boughtRow}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !deselectedForPantry.has(i.id) }}
                accessibilityLabel={`Chọn cất ${i.label} vào tủ lạnh`}
                onPress={() => toggleMoveSelect(i.id)}
                style={styles.movePick}
              >
                <View
                  style={[
                    styles.smallBox,
                    !deselectedForPantry.has(i.id) ? styles.smallBoxOn : null,
                  ]}
                >
                  {!deselectedForPantry.has(i.id) ? (
                    <AppIcon name="checkmark" size={14} tone="onPrimary" />
                  ) : null}
                </View>
              </Pressable>
              <View style={styles.boughtMain}>
                <ShoppingItemRow
                  item={i}
                  onToggle={() => {
                    triggerHaptic("light");
                    list.toggle(i);
                  }}
                  onRemove={() => list.remove(i)}
                />
              </View>
            </View>
          ))}
          <View style={styles.boughtActions}>
            <Button
              title={`Cất vào tủ lạnh (${selectedForPantry.length})`}
              icon="snow-outline"
              disabled={selectedForPantry.length === 0}
              onPress={() => setShowMoveModal(true)}
              testID="move-to-pantry-btn"
            />
            <Button
              title={`Xóa các món đã mua (${bought.length})`}
              variant="secondary"
              onPress={list.clearChecked}
            />
          </View>
        </View>
      ) : null}

      <ShoppingAddModal
        visible={addSheetOpen}
        onClose={onCloseAddSheet}
        onAdd={list.add}
      />

      <MoveToPantryModal
        visible={showMoveModal}
        items={selectedForPantry}
        onClose={() => setShowMoveModal(false)}
        onMoved={() => {
          const count = selectedForPantry.length;
          setShowMoveModal(false);
          setDeselectedForPantry(new Set());
          setMovedNotice(`Đã cất ${count} món vào tủ lạnh.`);
          onMovedToPantry();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  progressCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    backgroundColor: colors.success,
    borderRadius: radius.pill,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  boughtHead: { gap: spacing.xxs },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  boughtActions: { gap: spacing.xs, marginTop: spacing.xs },
  boughtRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  movePick: {
    minWidth: 36,
    minHeight: touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },
  smallBox: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  smallBoxOn: { backgroundColor: colors.success, borderColor: colors.success },
  boughtMain: { flex: 1 },
});
