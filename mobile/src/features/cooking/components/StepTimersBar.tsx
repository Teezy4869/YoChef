import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Chip } from "@/components/Chip";
import { formatClock } from "@/features/recipes/utils/format";
import { remainingSeconds, type TimerState } from "@/features/cooking/utils/timer";
import type { RecipeStep } from "@/features/recipes/types";
import { spacing } from "@/theme/tokens";

type Props = {
  steps: RecipeStep[];
  customDurations: Record<number, number>;
  getTimerState: (stepNumber: number) => TimerState;
  clock: number;
  onSelectStep: (stepNumber: number) => void;
};

/** Displays chips for active timers running on other recipe steps. */
export function StepTimersBar({
  steps,
  customDurations,
  getTimerState,
  clock,
  onSelectStep,
}: Props) {
  if (steps.length === 0) return null;

  return (
    <View style={styles.running}>
      <AppText variant="label">Đang hẹn giờ ở bước khác</AppText>
      <View style={styles.chips}>
        {steps.map((s) => {
          const sDur = customDurations[s.stepNumber] ?? s.durationSeconds ?? 0;
          return (
            <Chip
              key={s.stepNumber}
              icon="timer-outline"
              label={`Bước ${s.stepNumber} · ${formatClock(remainingSeconds(getTimerState(s.stepNumber), sDur, clock))}`}
              selected={false}
              onPress={() => onSelectStep(s.stepNumber)}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  running: { gap: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
