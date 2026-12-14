import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import type { SearchSuggestion } from "@/features/recipes/types";
import { colors, spacing } from "@/theme/tokens";

interface SearchSuggestionsBoxProps {
  suggestions: SearchSuggestion[];
  onSelect: (label: string) => void;
}

/**
 * Hộp thả xuống hiển thị danh sách gợi ý tự động (tên món ăn hoặc nguyên liệu)
 * khi người dùng đang gõ từ khóa. Bấm vào một dòng sẽ chốt từ khóa đó để tìm kiếm.
 */
export function SearchSuggestionsBox({
  suggestions,
  onSelect,
}: SearchSuggestionsBoxProps) {
  return (
    <View style={styles.suggestionsBox} testID="search-suggestions">
      {suggestions.map((item) => (
        <Pressable
          key={`${item.kind}:${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={`Chọn gợi ý ${item.label}`}
          onPress={() => onSelect(item.label)}
          style={styles.suggestionRow}
        >
          <AppIcon
            name={
              item.kind === "recipe" ? "restaurant-outline" : "leaf-outline"
            }
            size={16}
            tone="primary"
          />
          <AppText variant="body" style={styles.suggestionLabel}>
            {item.label}
          </AppText>
          <AppText variant="caption" tone="muted">
            {item.kind === "recipe" ? "Món ăn" : "Nguyên liệu"}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  suggestionsBox: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  suggestionLabel: {
    flex: 1,
    fontSize: 15,
  },
});
