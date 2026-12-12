import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { BottomSheetModal } from "@/components/BottomSheetModal";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { triggerHaptic } from "@/lib/haptics";
import { spacing } from "@/theme/tokens";

import type { ManualErrors, ManualInput } from "@/features/shopping/api/shoppingApi";

type ShoppingAddModalProps = {
  visible: boolean;
  onClose: () => void;
  onAdd: (input: ManualInput) => Promise<ManualErrors | null>;
};

/** Bottom-sheet form for manually adding an item to the shopping list. */
export function ShoppingAddModal({
  visible,
  onClose,
  onAdd,
}: ShoppingAddModalProps) {
  const [label, setLabel] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [errors, setErrors] = useState<ManualErrors>({});
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    const fieldErrors = await onAdd({ label, quantity, unit });
    setSaving(false);
    if (fieldErrors) {
      setErrors(fieldErrors);
      return;
    }
    triggerHaptic("success");
    setErrors({});
    setLabel("");
    setQuantity("");
    setUnit("");
  };

  return (
    <BottomSheetModal
      visible={visible}
      title="Thêm món cần mua"
      subtitle="Ghi nhanh món bạn cần mua ngoài chợ hoặc siêu thị."
      onClose={onClose}
      testID="shopping-add-modal"
    >
      <View style={styles.form}>
        <TextField
          label="Món cần mua"
          value={label}
          onChangeText={setLabel}
          error={errors.label}
          maxLength={100}
          placeholder="Ví dụ: Hành lá, Thịt ba chỉ..."
        />
        <View style={styles.row}>
          <View style={styles.cell}>
            <TextField
              label="Số lượng"
              value={quantity}
              onChangeText={setQuantity}
              error={errors.quantity}
              keyboardType="decimal-pad"
              hint="Để trống nếu không rõ"
            />
          </View>
          <View style={styles.cell}>
            <TextField
              label="Đơn vị"
              value={unit}
              onChangeText={setUnit}
              error={errors.unit}
              maxLength={50}
              placeholder="g, củ, bó..."
            />
          </View>
        </View>
        <Button
          title="Thêm vào danh sách"
          icon="add"
          onPress={submit}
          loading={saving}
        />
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm },
  row: { flexDirection: "row", gap: spacing.sm },
  cell: { flex: 1 },
});
