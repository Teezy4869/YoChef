import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { formatClock, formatSeconds } from "@/features/recipes/utils/format";
import { remainingSeconds, type TimerState } from "@/features/cooking/utils/timer";
import type { RecipeStep } from "@/features/recipes/types";
import { triggerHaptic } from "@/lib/haptics";
import { colors, radius, shadows, spacing } from "@/theme/tokens";

type Props = {
  step: RecipeStep;
  stepDone: boolean;
  onUnmark: () => void;
  timerState: TimerState;
  clock: number;
  duration: number;
  defaultDuration: number | null;
  hasTimer: boolean;
  isModified: boolean;
  isCustomOnly: boolean;
  onEditTimer: () => void;
  onAdjustTime: (deltaSeconds: number) => void;
  onResetToDefault: () => void;
  onRemoveCustomTimer: () => void;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onResetTimer: () => void;
};

/** Displays the current cooking step instruction, completion status, and its timer panel. */
export function CookingStepView({
  step,
  stepDone,
  onUnmark,
  timerState,
  clock,
  duration,
  defaultDuration,
  hasTimer,
  isModified,
  isCustomOnly,
  onEditTimer,
  onAdjustTime,
  onResetToDefault,
  onRemoveCustomTimer,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onResetTimer,
}: Props) {
  const remaining = remainingSeconds(timerState, duration, clock);

  return (
    <>
      <View style={styles.stepCard}>
        <AppText style={styles.instruction} testID="step-instruction">
          {step.instruction}
        </AppText>

        {stepDone ? (
          <View style={styles.stepDone} testID="step-done">
            <View style={styles.doneTag}>
              <AppIcon name="checkmark-circle" size={16} tone="success" />
              <AppText variant="label" tone="success">
                Bước này đã xong
              </AppText>
            </View>
            <Button
              title="Đánh dấu chưa xong"
              variant="ghost"
              size="sm"
              fullWidth={false}
              onPress={onUnmark}
            />
          </View>
        ) : null}
      </View>

      {hasTimer ? (
        <View style={styles.timer} testID="timer-panel">
          <View style={styles.timerHeader}>
            <View style={styles.timerBadge}>
              <AppIcon name="timer-outline" size={16} tone="primary" />
              <AppText variant="caption" tone="muted">
                {`Hẹn giờ ${formatSeconds(duration)}`}
              </AppText>
            </View>
            {isModified && defaultDuration !== null ? (
              <Button
                title={`Về mặc định (${formatSeconds(defaultDuration)})`}
                variant="ghost"
                size="sm"
                fullWidth={false}
                onPress={onResetToDefault}
                testID="reset-default-duration-btn"
              />
            ) : null}
            {isCustomOnly ? (
              <Button
                title="Xóa hẹn giờ"
                variant="ghost"
                size="sm"
                fullWidth={false}
                onPress={onRemoveCustomTimer}
                testID="remove-custom-timer-btn"
              />
            ) : null}
          </View>

          <Pressable
            onPress={onEditTimer}
            accessibilityRole="button"
            accessibilityLabel={`Thời gian: ${formatClock(remaining)}. Chạm để sửa.`}
            testID="timer-clock-pressable"
            style={styles.clockTouchable}
          >
            <AppText
              variant="display"
              tabularNums
              style={styles.clockText}
              accessibilityRole="timer"
              testID="timer-clock"
            >
              {formatClock(remaining)}
            </AppText>
            <View style={styles.editHintRow}>
              <AppIcon name="create-outline" size={14} tone="primary" />
              <AppText variant="caption" tone="primary">
                Chạm để sửa thời gian
              </AppText>
            </View>
          </Pressable>

          <View style={styles.quickAdjustRow} testID="quick-adjust-row">
            <Button
              title="-1m"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={() => onAdjustTime(-60)}
              testID="adjust-minus-60"
            />
            <Button
              title="+30s"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={() => onAdjustTime(30)}
              testID="adjust-plus-30"
            />
            <Button
              title="+1m"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={() => onAdjustTime(60)}
              testID="adjust-plus-60"
            />
          </View>

          <View style={styles.timerButtons}>
            {timerState.status === "idle" ? (
              <Button
                title="Bắt đầu hẹn giờ"
                icon="play"
                onPress={() => {
                  triggerHaptic("medium");
                  onStartTimer();
                }}
              />
            ) : null}
            {timerState.status === "running" ? (
              <Button
                title="Tạm dừng"
                icon="pause"
                variant="secondary"
                onPress={onPauseTimer}
              />
            ) : null}
            {timerState.status === "paused" ? (
              <Button
                title="Tiếp tục"
                icon="play"
                onPress={onResumeTimer}
              />
            ) : null}
            {timerState.status !== "idle" ? (
              <Button
                title="Đặt lại"
                icon="refresh"
                variant="ghost"
                onPress={onResetTimer}
              />
            ) : null}
          </View>
        </View>
      ) : (
        <View style={styles.addTimerContainer}>
          <Button
            title="+ Thêm hẹn giờ cho bước này"
            icon="timer-outline"
            variant="secondary"
            onPress={onEditTimer}
            testID="add-timer-btn"
          />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  stepCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  instruction: { fontSize: 21, lineHeight: 31 },
  stepDone: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  doneTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  timer: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    ...shadows.card,
  },
  timerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  timerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  clockTouchable: {
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  clockText: {
    fontSize: 40,
    lineHeight: 48,
  },
  editHintRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  quickAdjustRow: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    paddingVertical: spacing.xs,
  },
  addTimerContainer: {
    paddingVertical: spacing.xs,
  },
  timerButtons: { alignSelf: "stretch", gap: spacing.sm },
});
