import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Banner } from "@/components/Banner";
import { BottomSheetModal } from "@/components/BottomSheetModal";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { TextField } from "@/components/TextField";
import { spacing } from "@/theme/tokens";

import { availableUnitsFor, type PantryItem } from "@/features/pantry/api/pantryApi";
import {
  convertQuantity,
  standardChoicesFor,
  type IngredientFactors,
} from "@/features/pantry/utils/units";

const toInputText = (n: number) =>
  String(Number(n.toFixed(4))).replace(".", ",");

interface PantryEditModalProps {
  item: PantryItem;
  factors?: IngredientFactors;
  onClose: () => void;
  onSave: (quantity: number, unit: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

/** Bottom sheet modal for editing quantity/unit or removing an existing pantry item. */
export function PantryEditModal({
  item,
  factors,
  onClose,
  onSave,
  onDelete,
}: PantryEditModalProps) {
  const [qtyText, setQtyText] = useState(
    item.quantity === null ? "" : toInputText(item.quantity),
  );
  const units = useMemo(
    () =>
      Array.from(
        new Set([
          ...(item.unit ? [item.unit] : []),
          ...availableUnitsFor(item.commonUnits),
          ...standardChoicesFor(item.unit),
          // A verified grams-per-unit factor makes grams a meaningful choice.
          ...(factors && Object.keys(factors).length > 0 ? ["g"] : []),
        ]),
      ),
    [item.commonUnits, item.unit, factors],
  );
  const [unit, setUnit] = useState(item.unit ?? "");
  const [conversionNote, setConversionNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Changing the unit converts the amount; it never relabels it (500 g must not become 500 kg).
  const changeUnit = (next: string) => {
    if (next === unit) return;
    const typed = qtyText.trim();
    const current = typed ? Number(typed.replace(",", ".")) : null;
    const r = convertQuantity(current, unit, next, factors);
    setUnit(next);
    if (r.ok) {
      setQtyText(toInputText(r.value));
      setConversionNote(
        `${r.approximate ? "Đã quy đổi xấp xỉ" : "Đã quy đổi"}: ${typed} ${unit} ≈ ${toInputText(r.value)} ${next}.`,
      );
    } else if (r.reason === "incompatible") {
      setQtyText("");
      setConversionNote(
        `Không quy đổi được ${unit} sang ${next} cho nguyên liệu này. Hãy nhập lại số lượng theo ${next}.`,
      );
    } else {
      setConversionNote(null);
    }
  };

  const handleSave = async () => {
    const parsed = Number(qtyText.trim().replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Số lượng phải lớn hơn 0.");
      return;
    }
    setError(null);
    setBusy(true);
    await onSave(parsed, unit);
    setBusy(false);
  };

  const handleDelete = async () => {
    setBusy(true);
    await onDelete();
    setBusy(false);
  };

  return (
    <BottomSheetModal
      visible
      title={item.name}
      onClose={onClose}
      testID="pantry-edit-modal"
      footer={
        <View style={styles.modalActions}>
          {item.quantity !== null ? (
            <Button
              title="Lưu thay đổi"
              icon="checkmark"
              onPress={handleSave}
              loading={busy}
            />
          ) : null}
          <Button
            title="Xóa khỏi tủ lạnh"
            icon="trash-outline"
            variant="secondary"
            onPress={handleDelete}
            disabled={busy}
          />
          <Button
            title="Đóng"
            variant="ghost"
            onPress={onClose}
            disabled={busy}
          />
        </View>
      }
    >
      <View style={styles.modalBody}>
        {item.quantity === null ? (
          <AppText tone="muted">
            Có sẵn, không ghi số lượng. Khi dùng hết, hãy xóa khỏi tủ lạnh.
          </AppText>
        ) : (
          <>
            <TextField
              label="Số lượng hiện có"
              value={qtyText}
              onChangeText={setQtyText}
              keyboardType="decimal-pad"
            />
            <View style={styles.unitBlock}>
              <AppText variant="label">Đơn vị chuẩn</AppText>
              <View style={styles.chipWrap}>
                {units.map((u) => (
                  <Chip
                    key={u}
                    label={u}
                    selected={unit === u}
                    onPress={() => changeUnit(u)}
                  />
                ))}
              </View>
            </View>
          </>
        )}
        {conversionNote ? (
          <Banner
            tone="info"
            message={conversionNote}
            testID="pantry-conversion-note"
          />
        ) : null}
        {error ? <Banner tone="error" message={error} /> : null}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  unitBlock: { gap: spacing.xs },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  modalBody: { gap: spacing.md },
  modalActions: { gap: spacing.xs },
});
