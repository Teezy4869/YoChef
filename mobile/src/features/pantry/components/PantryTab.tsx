import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon, type IconName } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ListRowSkeleton } from "@/components/Skeleton";
import { TextField } from "@/components/TextField";
import { useSupabase } from "@/lib/supabase";
import { colors, radius, shadows, spacing, touchTarget } from "@/theme/tokens";

import {
  fetchCatalogIngredients,
  fetchUnitConversions,
  foldVi,
  PANTRY_GROUP_LABEL,
  PANTRY_GROUP_ORDER,
  stockText,
  type CatalogIngredient,
  type PantryGroup,
  type PantryItem,
} from "@/features/pantry/api/pantryApi";
import { PantryAddModal } from "./PantryAddModal";
import { PantryEditModal } from "./PantryEditModal";
import type { IngredientFactors } from "@/features/pantry/utils/units";
import type { usePantry } from "@/features/pantry/hooks/usePantry";

type PantryState = ReturnType<typeof usePantry>;

const GROUP_ICON: Record<PantryGroup, IconName> = {
  meat_seafood: "fish-outline",
  vegetables: "leaf-outline",
  spices: "flask-outline",
  dry_other: "cube-outline",
  self_prepared: "water-outline",
};

export function PantryTab({
  pantry,
  addSheetOpen,
  onOpenAddSheet,
  onCloseAddSheet,
}: {
  pantry: PantryState;
  addSheetOpen: boolean;
  onOpenAddSheet: () => void;
  onCloseAddSheet: () => void;
}) {
  const supabase = useSupabase();
  const [catalog, setCatalog] = useState<CatalogIngredient[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState("");
  const [editing, setEditing] = useState<PantryItem | null>(null);
  const [editFactors, setEditFactors] = useState<{
    ingredientId: string;
    factors: IngredientFactors;
  } | null>(null);

  // Verified per-ingredient factors (volume or pieces -> grams). Without them the
  // editor still converts standard units; it never invents a factor.
  const editingIngredientId = editing?.ingredientId ?? null;
  useEffect(() => {
    if (!editingIngredientId) return;
    let active = true;
    fetchUnitConversions(supabase, [editingIngredientId]).then(
      (map) =>
        active &&
        setEditFactors({
          ingredientId: editingIngredientId,
          factors: map.get(editingIngredientId) ?? {},
        }),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [supabase, editingIngredientId]);

  useEffect(() => {
    let active = true;
    fetchCatalogIngredients(supabase).then(
      (rows) => active && setCatalog(rows),
      (e: unknown) =>
        active &&
        setCatalogError(
          e instanceof Error
            ? e.message
            : "Không tải được danh mục nguyên liệu.",
        ),
    );
    return () => {
      active = false;
    };
  }, [supabase]);

  const grouped = useMemo(() => {
    const q = foldVi(filterQuery);
    const filtered = q
      ? pantry.items.filter((i) => foldVi(i.name).includes(q))
      : pantry.items;
    const map: Record<PantryGroup, PantryItem[]> = {
      meat_seafood: [],
      vegetables: [],
      spices: [],
      dry_other: [],
      self_prepared: [],
    };
    for (const item of filtered) {
      map[item.group].push(item);
    }
    return map;
  }, [pantry.items, filterQuery]);

  if (pantry.loading) {
    return <ListRowSkeleton count={4} testID="pantry-loading" />;
  }

  if (pantry.error && pantry.items.length === 0) {
    return (
      <View style={styles.center} testID="pantry-error">
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title="Không tải được tủ lạnh"
          message={pantry.error}
          action={
            <Button title="Thử lại" icon="refresh" onPress={pantry.reload} />
          }
        />
      </View>
    );
  }

  return (
    <View style={styles.root} testID="pantry-tab">
      {pantry.actionError ? (
        <Banner tone="error" message={pantry.actionError} />
      ) : null}
      {catalogError ? <Banner tone="error" message={catalogError} /> : null}

      {pantry.items.length > 0 ? (
        <TextField
          label="Tìm trong tủ lạnh"
          leftIcon="search-outline"
          value={filterQuery}
          onChangeText={setFilterQuery}
          placeholder="Lọc nguyên liệu đang có..."
        />
      ) : null}

      {pantry.items.length === 0 ? (
        <EmptyState
          icon="snow-outline"
          title="Tủ lạnh của bạn đang trống"
          message="Thêm nguyên liệu đang có hoặc cất từ danh sách Đi chợ sau khi mua xong."
          action={
            <Button
              title="Thêm nguyên liệu vào tủ"
              icon="add"
              onPress={onOpenAddSheet}
            />
          }
          testID="pantry-empty"
        />
      ) : (
        PANTRY_GROUP_ORDER.map((group) => {
          const groupItems = grouped[group];
          if (groupItems.length === 0) return null;
          return (
            <View
              key={group}
              style={styles.groupCard}
              testID={`pantry-group-${group}`}
            >
              <View style={styles.groupHead}>
                <AppIcon name={GROUP_ICON[group]} size={18} tone="primary" />
                <AppText variant="heading">{`${PANTRY_GROUP_LABEL[group]} (${groupItems.length})`}</AppText>
              </View>
              {groupItems.map((item, idx) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, ${stockText(item)}`}
                  onPress={() => setEditing(item)}
                  style={({ pressed }) => [
                    styles.itemRow,
                    idx < groupItems.length - 1 ? styles.itemDivider : null,
                    pressed ? styles.itemPressed : null,
                  ]}
                  testID="pantry-item"
                >
                  <AppText style={styles.itemName}>{item.name}</AppText>
                  <View style={styles.qtyPill}>
                    <AppText variant="label" tone="primary" tabularNums>
                      {stockText(item)}
                    </AppText>
                  </View>
                </Pressable>
              ))}
            </View>
          );
        })
      )}

      <PantryAddModal
        visible={addSheetOpen}
        catalog={catalog}
        onClose={onCloseAddSheet}
        onAddItem={pantry.addItem}
      />

      {editing ? (
        <PantryEditModal
          item={editing}
          factors={
            editFactors?.ingredientId === editing.ingredientId
              ? editFactors.factors
              : undefined
          }
          onClose={() => setEditing(null)}
          onSave={async (qty, unit) => {
            const ok = await pantry.updateItem(editing.id, {
              quantity: qty,
              unit,
            });
            if (ok) setEditing(null);
          }}
          onDelete={async () => {
            const ok = await pantry.removeItem(editing.id);
            if (ok) setEditing(null);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  center: { paddingVertical: spacing.lg },
  groupCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  groupHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  itemRow: {
    minHeight: touchTarget,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
  },
  itemDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemPressed: { opacity: 0.75 },
  itemName: { flex: 1, paddingRight: spacing.md },
  qtyPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
});
