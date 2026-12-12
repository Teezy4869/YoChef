import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Banner } from "@/components/Banner";
import { BottomSheetModal } from "@/components/BottomSheetModal";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { TextField } from "@/components/TextField";
import { triggerHaptic } from "@/lib/haptics";
import { colors, radius, spacing, touchTarget } from "@/theme/tokens";

import {
  availableUnitsFor,
  foldVi,
  type CatalogIngredient,
  type PantryEntryInput,
} from "@/features/pantry/api/pantryApi";

interface PantryAddModalProps {
  visible: boolean;
  catalog: CatalogIngredient[];
  onClose: () => void;
  onAddItem: (input: PantryEntryInput) => Promise<boolean>;
}

/** Bottom sheet modal for adding a catalog ingredient to the pantry, with quantity and standard unit (spices need none). */
export function PantryAddModal({
  visible,
  catalog,
  onClose,
  onAddItem,
}: PantryAddModalProps) {
  const [ingQuery, setIngQuery] = useState("");
  const [selectedIng, setSelectedIng] = useState<CatalogIngredient | null>(
    null,
  );
  const [qtyText, setQtyText] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const suggestions = useMemo(() => {
    const q = foldVi(ingQuery);
    if (!q || selectedIng) return [];
    return catalog
      .filter((c) => {
        if (foldVi(c.name).includes(q)) return true;
        return c.aliases.some((a) => foldVi(a).includes(q));
      })
      .slice(0, 8);
  }, [catalog, ingQuery, selectedIng]);

  const unitChoices = useMemo(
    () => (selectedIng ? availableUnitsFor(selectedIng.commonUnits) : []),
    [selectedIng],
  );

  const isSpice = selectedIng?.pantryGroup === "spices";

  const pickIngredient = (ing: CatalogIngredient) => {
    setSelectedIng(ing);
    setIngQuery(ing.name);
    const units = availableUnitsFor(ing.commonUnits);
    setSelectedUnit(units[0] ?? "g");
    setFormError(null);
  };

  const clearPickedIngredient = () => {
    setSelectedIng(null);
    setIngQuery("");
    setSelectedUnit("");
  };

  const submitAdd = async () => {
    if (!selectedIng) {
      setFormError("Vui lòng chọn một nguyên liệu từ danh sách gợi ý.");
      return;
    }
    const parsedQty = Number(qtyText.trim().replace(",", "."));
    if (!isSpice && (!Number.isFinite(parsedQty) || parsedQty <= 0)) {
      setFormError("Số lượng phải là số lớn hơn 0.");
      return;
    }
    if (!isSpice && !selectedUnit) {
      setFormError("Vui lòng chọn đơn vị chuẩn.");
      return;
    }
    setFormError(null);
    setSaving(true);
    const ok = await onAddItem({
      ingredientId: selectedIng.id,
      quantity: isSpice ? null : parsedQty,
      unit: isSpice ? null : selectedUnit,
    });
    setSaving(false);
    if (ok) {
      triggerHaptic("success");
      setSelectedIng(null);
      setIngQuery("");
      setQtyText("");
      setSelectedUnit("");
      onClose();
    }
  };

  return (
    <BottomSheetModal
      visible={visible}
      title="Thêm vào tủ lạnh"
      subtitle="Chỉ chọn từ danh mục nguyên liệu của YoChef"
      onClose={onClose}
      testID="pantry-add-modal"
    >
      <View style={styles.sheetForm}>
        <TextField
          label="Chọn nguyên liệu chuẩn"
          leftIcon="search-outline"
          value={ingQuery}
          onChangeText={(text) => {
            setIngQuery(text);
            if (selectedIng && text !== selectedIng.name) setSelectedIng(null);
          }}
          placeholder="Gõ tên nguyên liệu (vd: Thịt bò, Trứng)..."
        />
        {selectedIng ? (
          <View style={styles.pickedRow}>
            <View style={styles.pickedBadge}>
              <AppIcon name="checkmark-circle" size={16} tone="success" />
              <AppText variant="caption" tone="success">
                {`Đã chọn: ${selectedIng.name}`}
              </AppText>
            </View>
            <Button
              title="Đổi món"
              variant="ghost"
              size="sm"
              fullWidth={false}
              onPress={clearPickedIngredient}
            />
          </View>
        ) : null}

        {suggestions.length > 0 ? (
          <View style={styles.suggestionBox} testID="pantry-suggestions">
            {suggestions.map((ing) => (
              <Pressable
                key={ing.id}
                accessibilityRole="button"
                accessibilityLabel={`Chọn ${ing.name}`}
                onPress={() => pickIngredient(ing)}
                style={styles.suggestionRow}
              >
                <AppText>{ing.name}</AppText>
                <AppIcon name="add-circle-outline" size={18} tone="primary" />
              </Pressable>
            ))}
          </View>
        ) : null}

        {isSpice ? (
          <AppText variant="caption" tone="muted">
            Gia vị chỉ cần có sẵn, không cần số lượng.
          </AppText>
        ) : selectedIng ? (
          <>
            <TextField
              label="Số lượng trong tủ"
              value={qtyText}
              onChangeText={setQtyText}
              keyboardType="decimal-pad"
              placeholder="Ví dụ: 500"
            />
            <View style={styles.unitBlock}>
              <AppText variant="label">Đơn vị chuẩn</AppText>
              <View style={styles.chipWrap}>
                {unitChoices.map((u) => (
                  <Chip
                    key={u}
                    label={u}
                    selected={selectedUnit === u}
                    onPress={() => setSelectedUnit(u)}
                  />
                ))}
              </View>
            </View>
          </>
        ) : null}

        {formError ? <Banner tone="error" message={formError} /> : null}
        <Button
          title="Thêm vào tủ lạnh"
          icon="add"
          onPress={submitAdd}
          loading={saving}
        />
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  sheetForm: { gap: spacing.md },
  pickedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pickedBadge: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  suggestionBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    overflow: "hidden",
  },
  suggestionRow: {
    minHeight: touchTarget,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  unitBlock: { gap: spacing.xs },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
});
