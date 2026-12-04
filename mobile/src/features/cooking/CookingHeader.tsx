import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import type { RecipeStep } from "@/features/recipes/types";
import { colors, radius, spacing } from "@/theme/tokens";

type Props = {
  recipeName: string;
  steps: RecipeStep[];
  currentIndex: number;
  completedSteps: number[];
  onOpenIngredients: () => void;
};

/** Displays the step progress bar, recipe name, step counter pill, and ingredients button. */
export function CookingHeader({
  recipeName,
  steps,
  currentIndex,
  completedSteps,
  onOpenIngredients,
}: Props) {
  return (
    <>
      <View
        style={styles.segments}
        testID="cooking-progress"
        accessibilityRole="progressbar"
        accessibilityLabel="Số bước đã xong"
        accessibilityValue={{
          min: 0,
          max: steps.length,
          now: completedSteps.length,
        }}
      >
        {steps.map((s, idx) => {
          const done = completedSteps.includes(s.stepNumber);
          const current = idx === currentIndex;
          return (
            <View
              key={s.stepNumber}
              style={[
                styles.segment,
                done
                  ? styles.segmentDone
                  : current
                    ? styles.segmentCurrent
                    : null,
              ]}
            />
          );
        })}
      </View>

      <View style={styles.topRow}>
        <View style={styles.topCopy}>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {recipeName}
          </AppText>
          <View style={styles.stepPill}>
            <AppText variant="label" tone="primary" testID="step-counter">
              {`Bước ${currentIndex + 1}/${steps.length}`}
            </AppText>
          </View>
        </View>
        <Button
          title="Xem nguyên liệu"
          icon="list-outline"
          variant="soft"
          size="sm"
          fullWidth={false}
          onPress={onOpenIngredients}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  segments: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  segmentCurrent: {
    backgroundColor: colors.primary,
  },
  segmentDone: {
    backgroundColor: colors.success,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  topCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  stepPill: {
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    borderRadius: radius.pill,
  },
});
