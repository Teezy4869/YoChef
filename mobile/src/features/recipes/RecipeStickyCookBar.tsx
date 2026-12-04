import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { colors, shadows, spacing } from "@/theme/tokens";

type Props = {
  stepCount: number;
  canScale: boolean;
  servings: number;
  time: string | null;
  bottomInset: number;
  onStartCook: () => void;
};

/** Sticky bottom bar showing step count, servings/time summary, and the Start Cooking CTA. */
export function RecipeStickyCookBar({
  stepCount,
  canScale,
  servings,
  time,
  bottomInset,
  onStartCook,
}: Props) {
  return (
    <View
      style={[
        styles.stickyBar,
        { paddingBottom: Math.max(spacing.md, bottomInset) },
      ]}
    >
      <View style={styles.stickyMeta}>
        <AppText variant="label">{`${stepCount} bước nấu`}</AppText>
        <AppText variant="caption" tone="muted">
          {canScale ? `Cho ${servings} người` : (time ?? "Sẵn sàng vào bếp")}
        </AppText>
      </View>
      <View style={styles.stickyAction}>
        <Button
          title="Bắt đầu nấu"
          icon="flame-outline"
          onPress={onStartCook}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stickyBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...shadows.floating,
  },
  stickyMeta: {
    gap: spacing.xxs,
  },
  stickyAction: {
    flex: 1,
  },
});
