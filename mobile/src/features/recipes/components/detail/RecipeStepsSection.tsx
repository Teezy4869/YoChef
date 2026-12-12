import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { formatSeconds } from "@/features/recipes/utils/format";
import type { RecipeStep } from "@/features/recipes/types";
import { VideoButton } from "@/features/videos/components/VideoButton";
import { triggerHaptic } from "@/lib/haptics";
import { colors, radius, shadows, spacing, touchTarget } from "@/theme/tokens";

const COLLAPSED_STEPS_LIMIT = 3;

type Props = {
  recipeId: string;
  steps: RecipeStep[];
};

/** Cooking video link and numbered step timeline with collapse toggle for RecipeDetailScreen. */
export function RecipeStepsSection({ recipeId, steps }: Props) {
  const [expanded, setExpanded] = useState(false);

  const hasMore = steps.length > COLLAPSED_STEPS_LIMIT;
  const visibleSteps =
    hasMore && !expanded ? steps.slice(0, COLLAPSED_STEPS_LIMIT) : steps;
  const hiddenCount = steps.length - COLLAPSED_STEPS_LIMIT;

  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <AppIcon name="flame-outline" size={20} tone="primary" />
        <AppText variant="title">Cách làm</AppText>
      </View>
      <VideoButton recipeId={recipeId} />
      {steps.length === 0 ? (
        <AppText tone="muted">Chưa có các bước thực hiện.</AppText>
      ) : (
        <>
          <View style={styles.timeline}>
            {visibleSteps.map((s, idx) => {
              const isLast = idx === visibleSteps.length - 1;
              return (
                <View key={s.stepNumber} style={styles.step} testID="step-row">
                  <View style={styles.stepRail}>
                    <View style={styles.badge}>
                      <AppText variant="label" tone="onPrimary" tabularNums>
                        {s.stepNumber}
                      </AppText>
                    </View>
                    {!isLast ? <View style={styles.railLine} /> : null}
                  </View>
                  <View style={styles.stepBody}>
                    <AppText>{s.instruction}</AppText>
                    {s.timerEnabled && s.durationSeconds !== null ? (
                      <View style={styles.timerChip}>
                        <AppIcon
                          name="timer-outline"
                          size={14}
                          tone="primary"
                        />
                        <AppText
                          variant="caption"
                          tone="primary"
                          style={styles.timerChipText}
                        >
                          {`Hẹn giờ ${formatSeconds(s.durationSeconds)}`}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
          {hasMore ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                expanded
                  ? "Ẩn bớt các bước"
                  : `Hiện thêm ${hiddenCount} bước`
              }
              onPress={() => {
                triggerHaptic("light");
                setExpanded((v) => !v);
              }}
              style={({ pressed }) => [
                styles.expandBtn,
                pressed ? styles.expandBtnPressed : null,
              ]}
              testID="toggle-steps-btn"
            >
              <AppText variant="label" tone="primary">
                {expanded ? "Ẩn bớt" : `Hiện thêm ${hiddenCount} bước`}
              </AppText>
              <AppIcon
                name={expanded ? "chevron-up" : "chevron-down"}
                size={16}
                tone="primary"
              />
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  timeline: { gap: spacing.xs },
  step: { flexDirection: "row", gap: spacing.md },
  stepRail: { alignItems: "center", width: 28 },
  badge: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  railLine: {
    flex: 1,
    width: 2,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  stepBody: { flex: 1, gap: spacing.xs, paddingBottom: spacing.md },
  timerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  timerChipText: { fontWeight: "600" },
  expandBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    minHeight: touchTarget - 4,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  expandBtnPressed: { opacity: 0.75 },
});
