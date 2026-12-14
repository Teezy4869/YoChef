import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import {
  colors,
  radius,
  shadows,
  spacing,
  touchTarget,
  typography,
} from "@/theme/tokens";

interface SearchTopBarProps {
  query: string;
  activeFilterCount: number;
  onBack: () => void;
  onChangeQuery: (query: string) => void;
  onClearQuery: () => void;
  onFocusInput: () => void;
  onSubmit: () => void;
  onOpenFilter: () => void;
}

/**
 * Thanh tìm kiếm trên cùng của màn hình Search:
 * - Nút quay lại màn hình trước
 * - Ô nhập từ khóa (tự focus khi vào màn hình, có nút X xóa nhanh khi đã có chữ)
 * - Nút mở bộ lọc nâng cao (hiển thị badge đếm số bộ lọc đang bật)
 */
export function SearchTopBar({
  query,
  activeFilterCount,
  onBack,
  onChangeQuery,
  onClearQuery,
  onFocusInput,
  onSubmit,
  onOpenFilter,
}: SearchTopBarProps) {
  return (
    <View style={styles.topBar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        onPress={onBack}
        hitSlop={6}
        style={styles.backBtn}
      >
        <AppIcon name="arrow-back" size={22} />
      </Pressable>

      <View style={styles.searchBox}>
        <AppIcon name="search-outline" size={18} tone="muted" />
        <TextInput
          accessibilityLabel="Nhập từ khóa tìm kiếm"
          placeholder="Tìm món ăn, nguyên liệu..."
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={onChangeQuery}
          onFocus={onFocusInput}
          onSubmitEditing={onSubmit}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.searchInput}
          testID="search-screen-input"
        />
        {query.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xóa từ khóa"
            onPress={onClearQuery}
            hitSlop={6}
            style={styles.clearBtn}
          >
            <AppIcon name="close-circle" size={18} tone="muted" />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mở bộ lọc nâng cao"
          onPress={onOpenFilter}
          hitSlop={4}
          style={[
            styles.filterBtn,
            activeFilterCount > 0 ? styles.filterBtnActive : null,
          ]}
          testID="open-filter-btn"
        >
          <AppIcon
            name="options-outline"
            size={18}
            tone={activeFilterCount > 0 ? "onPrimary" : "primary"}
          />
          {activeFilterCount > 0 ? (
            <View style={styles.filterBadge} testID="filter-count-badge">
              <AppText variant="caption" style={styles.filterBadgeText}>
                {activeFilterCount}
              </AppText>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: touchTarget - 6,
    height: touchTarget - 6,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: touchTarget - 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    ...shadows.card,
  },
  searchInput: {
    ...typography.body,
    fontSize: 15,
    flex: 1,
    color: colors.text,
    paddingVertical: spacing.xs,
  },
  clearBtn: {
    padding: spacing.xxs,
  },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minWidth: 34,
    height: 34,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  filterBtnActive: {
    backgroundColor: colors.primary,
  },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700",
    color: colors.primary,
  },
});
