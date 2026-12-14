import { Pressable, ScrollView, StyleSheet } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { colors, radius, spacing } from "@/theme/tokens";
import type { ActiveTag } from "@/features/search/utils/searchTags";

interface SearchActiveTagsBarProps {
  tags: ActiveTag[];
  onClearAll: () => void;
}

/**
 * Thanh cuộn ngang hiển thị các chip bộ lọc đang bật (kèm nút X để gỡ từng bộ lọc)
 * và nút "Xóa bộ lọc" để tắt nhanh toàn bộ điều kiện lọc mà vẫn giữ nguyên từ khóa.
 */
export function SearchActiveTagsBar({
  tags,
  onClearAll,
}: SearchActiveTagsBarProps) {
  if (tags.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.activeTagsRow}
      keyboardShouldPersistTaps="handled"
    >
      {tags.map((tag) => (
        <Pressable
          key={tag.key}
          accessibilityRole="button"
          accessibilityLabel={`Bỏ lọc ${tag.label}`}
          onPress={tag.onRemove}
          style={styles.activeTag}
        >
          <AppText variant="caption" tone="primary" style={styles.tagText}>
            {tag.label}
          </AppText>
          <AppIcon name="close-circle" size={15} tone="primary" />
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={onClearAll}
        style={styles.clearAllBtn}
      >
        <AppText variant="caption" tone="muted">
          Xóa bộ lọc
        </AppText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  activeTagsRow: {
    gap: spacing.xs,
    paddingVertical: spacing.xxs,
    alignItems: "center",
  },
  activeTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  tagText: {
    fontWeight: "600",
  },
  clearAllBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
});
