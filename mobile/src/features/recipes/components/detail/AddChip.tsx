import { Pressable, StyleSheet } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { colors, radius, spacing } from "@/theme/tokens";

export function AddChip({
  title,
  label,
  added = false,
  onPress,
}: {
  title: string;
  label: string;
  added?: boolean;
  onPress: () => void;
}) {
  const tone = added ? "success" : "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={added ? `${label}, đã thêm` : label}
      accessibilityState={{ disabled: added }}
      disabled={added}
      onPress={onPress}
      style={({ pressed }) => [
        styles.addBtn,
        added ? styles.addBtnDone : null,
        pressed ? styles.addBtnPressed : null,
      ]}
    >
      <AppIcon name={added ? "checkmark" : "add"} size={14} tone={tone} />
      <AppText variant="caption" tone={tone} style={styles.addBtnText}>
        {added ? "Đã thêm" : title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  addBtnDone: { borderColor: colors.success },
  addBtnPressed: { backgroundColor: colors.primarySoft },
  addBtnText: { fontWeight: "600" },
});
