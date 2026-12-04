import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { BottomSheetModal } from "@/components/BottomSheetModal";
import { Button } from "@/components/Button";
import type { checkRecipeAvailability } from "@/features/pantry/pantryApi";
import { spacing } from "@/theme/tokens";

type Props = {
  visible: boolean;
  availability: ReturnType<typeof checkRecipeAvailability> | null;
  addingMissing: boolean;
  onClose: () => void;
  onContinueCook: () => void;
  onAddAllMissing: () => void;
};

/** Modal warning the user about missing pantry ingredients before starting CookingMode. */
export function MissingIngredientsModal({
  visible,
  availability,
  addingMissing,
  onClose,
  onContinueCook,
  onAddAllMissing,
}: Props) {
  return (
    <BottomSheetModal
      visible={Boolean(visible && availability)}
      title="Tủ lạnh chưa đủ nguyên liệu"
      subtitle="Nguyên liệu trong tủ của bạn chưa đủ để nấu món này. Bạn cần mua thêm:"
      onClose={onClose}
      testID="missing-ingredients-modal"
      footer={
        <View style={styles.modalActions}>
          <Button
            title="Vẫn tiếp tục nấu"
            icon="flame-outline"
            onPress={onContinueCook}
            testID="continue-cook-btn"
          />
          <Button
            title="Thêm đồ thiếu vào Đi chợ"
            variant="secondary"
            icon="basket-outline"
            loading={addingMissing}
            onPress={onAddAllMissing}
            testID="add-missing-shopping-btn"
          />
          <Button title="Đóng" variant="ghost" onPress={onClose} />
        </View>
      }
    >
      <View style={styles.missingList}>
        {(availability?.missingOrInsufficient ?? []).map((m) => (
          <AppText key={m.line.sortOrder} variant="label">
            {`• ${m.line.name}${m.status === "insufficient" ? " (chưa đủ lượng)" : ""}`}
          </AppText>
        ))}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  missingList: { gap: spacing.sm },
  modalActions: { gap: spacing.xs },
});
