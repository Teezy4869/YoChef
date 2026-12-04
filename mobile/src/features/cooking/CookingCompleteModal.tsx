import { Modal, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import type { RecipeStep } from "@/features/recipes/types";
import { colors, radius, shadows, spacing } from "@/theme/tokens";

type Props = {
  step: RecipeStep | undefined;
  onConfirm: () => void;
};

/** Modal shown when a step timer finishes, prompting the user to acknowledge the alarm. */
export function CookingCompleteModal({ step, onConfirm }: Props) {
  if (!step) return null;

  return (
    <Modal visible transparent animationType="fade" testID="timer-done-modal">
      <View style={styles.doneModalBackdrop}>
        <View style={styles.doneModalCard}>
          <View style={styles.doneModalIcon}>
            <AppIcon name="alarm" size={32} tone="primary" />
          </View>
          <AppText variant="title" style={styles.doneModalTitle}>
            {`Hết giờ bước ${step.stepNumber}!`}
          </AppText>
          <AppText tone="muted" style={styles.doneModalDesc}>
            {step.instruction}
          </AppText>
          <Button
            title="Xác nhận"
            icon="checkmark"
            onPress={onConfirm}
            testID="timer-done-confirm-btn"
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  doneModalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  doneModalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.floating,
  },
  doneModalIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  doneModalTitle: {
    textAlign: "center",
  },
  doneModalDesc: {
    textAlign: "center",
    lineHeight: 22,
  },
});
