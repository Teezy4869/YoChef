import { StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { colors, radius, shadows, spacing } from "@/theme/tokens";

type Props = {
  stepIndex: number;
  totalSteps: number;
  completedCount: number;
  onResume: () => void;
  onStartOver: () => void;
};

/** Prompts the user to resume an unfinished cooking session or start over. */
export function ResumeSessionPrompt({
  stepIndex,
  totalSteps,
  completedCount,
  onResume,
  onStartOver,
}: Props) {
  return (
    <Screen centered testID="cooking-resume">
      <View style={styles.resumeCard}>
        <View style={styles.resumeEmblem}>
          <AppIcon name="flame" size={32} tone="primary" />
        </View>
        <AppText variant="title" align="center">
          Bạn đang nấu dở món này
        </AppText>
        <AppText tone="muted" align="center">
          {`Đang ở bước ${stepIndex + 1}/${totalSteps}, đã xong ${completedCount} bước.`}
        </AppText>
        <View style={styles.resumeActions}>
          <Button title="Tiếp tục nấu" icon="play" onPress={onResume} />
          <Button
            title="Nấu lại từ đầu"
            variant="secondary"
            icon="refresh"
            onPress={onStartOver}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  resumeCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    padding: spacing.xl,
    gap: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  resumeEmblem: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  resumeActions: {
    alignSelf: "stretch",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
