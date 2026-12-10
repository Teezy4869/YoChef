import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { BottomSheetModal } from "@/components/BottomSheetModal";
import { Button } from "@/components/Button";
import {
  pantryTopUp,
  type checkRecipeAvailability,
  type IngredientAvailability,
} from "@/features/pantry/pantryApi";
import { spacing } from "@/theme/tokens";

type Props = {
  visible: boolean;
  availability: ReturnType<typeof checkRecipeAvailability> | null;
  addingMissing: boolean;
  addingToPantry: boolean;
  onClose: () => void;
  onContinueCook: () => void;
  onAddAllMissing: () => void;
  onAddAllToPantry: () => void;
};

function missingNote(m: IngredientAvailability): string {
  if (m.status === "insufficient") return " (chưa đủ lượng)";
  return pantryTopUp(m) ? "" : " (vừa ăn, không thêm được vào tủ)";
}

/** Modal warning the user about missing pantry ingredients before starting CookingMode. */
export function MissingIngredientsModal({
  visible,
  availability,
  addingMissing,
  addingToPantry,
  onClose,
  onContinueCook,
  onAddAllMissing,
  onAddAllToPantry,
}: Props) {
  const missing = availability?.missingOrInsufficient ?? [];
  return (
    <BottomSheetModal
      visible={Boolean(visible && availability)}
      title="Tủ lạnh chưa đủ nguyên liệu"
      subtitle="Nguyên liệu trong tủ của bạn chưa đủ để nấu món này. Còn thiếu:"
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
          {missing.some((m) => pantryTopUp(m)) ? (
            <Button
              title="Thêm đồ thiếu vào Tủ lạnh"
              variant="secondary"
              icon="snow-outline"
              loading={addingToPantry}
              onPress={onAddAllToPantry}
              testID="add-missing-pantry-btn"
            />
          ) : null}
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
        {missing.map((m) => (
          <AppText key={m.line.sortOrder} variant="label">
            {`• ${m.line.name}${missingNote(m)}`}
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
