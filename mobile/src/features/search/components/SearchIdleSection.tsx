import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Chip } from "@/components/Chip";
import type { AdvancedSearchFilters } from "@/features/recipes/types";
import { colors, radius, spacing } from "@/theme/tokens";

// Các từ khóa mẫu gợi ý nhanh cho người dùng mới khi chưa gõ gì.
const QUICK_KEYWORDS = ["Thịt kho", "Canh chua", "Đậu hũ", "Tôm", "Trứng"];

interface SearchIdleSectionProps {
  history: string[];
  total: number;
  loading: boolean;
  error: string | null;
  onSelectTerm: (term: string) => void;
  onRemoveHistory: (term: string) => void;
  onClearHistory: () => void;
  onApplyQuickFilter: (patch: Partial<AdvancedSearchFilters>) => void;
}

/**
 * Phần hiển thị khi màn hình đang ở trạng thái rỗi (chưa gõ từ khóa và chưa bật bộ lọc nào):
 * 1. Lịch sử tìm kiếm gần đây (cho phép bấm tìm lại, xóa từng mục hoặc xóa hết).
 * 2. Hàng chip "Gợi ý nhanh" (lọc nhanh theo độ dễ, thời gian, đánh giá, video hoặc từ khóa mẫu).
 * 3. Tiêu đề "Món ăn gợi ý" kèm tổng số món bên dưới.
 */
export function SearchIdleSection({
  history,
  total,
  loading,
  error,
  onSelectTerm,
  onRemoveHistory,
  onClearHistory,
  onApplyQuickFilter,
}: SearchIdleSectionProps) {
  return (
    <View style={styles.idleSection}>
      {history.length > 0 ? (
        <View style={styles.groupBlock}>
          <View style={styles.groupHeader}>
            <AppText variant="label">Tìm kiếm gần đây</AppText>
            <Pressable
              accessibilityRole="button"
              onPress={onClearHistory}
              hitSlop={6}
            >
              <AppText variant="caption" tone="primary">
                Xóa tất cả
              </AppText>
            </Pressable>
          </View>
          <View style={styles.wrapRow}>
            {history.map((term) => (
              <View key={term} style={styles.historyPill}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Tìm lại ${term}`}
                  onPress={() => onSelectTerm(term)}
                  style={styles.historyMain}
                >
                  <AppIcon name="time-outline" size={14} tone="muted" />
                  <AppText variant="caption">{term}</AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa lịch sử ${term}`}
                  onPress={() => onRemoveHistory(term)}
                  hitSlop={6}
                  style={styles.historyRemove}
                >
                  <AppIcon name="close" size={14} tone="muted" />
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.groupBlock}>
        <AppText variant="label">Gợi ý nhanh</AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
          keyboardShouldPersistTaps="handled"
        >
          <Chip
            label="Dễ làm"
            icon="flame-outline"
            selected={false}
            onPress={() => onApplyQuickFilter({ difficulties: ["easy"] })}
          />
          <Chip
            label="Nấu nhanh ≤ 30 phút"
            icon="time-outline"
            selected={false}
            onPress={() => onApplyQuickFilter({ timeRange: "under_30" })}
          />
          <Chip
            label="Đánh giá ≥ 4★"
            icon="star"
            iconTone="star"
            selected={false}
            onPress={() => onApplyQuickFilter({ minRating: 4.0 })}
          />
          <Chip
            label="Có video"
            icon="play-circle-outline"
            selected={false}
            onPress={() => onApplyQuickFilter({ hasVideo: true })}
          />
          {QUICK_KEYWORDS.map((kw) => (
            <Chip
              key={kw}
              label={kw}
              selected={false}
              onPress={() => onSelectTerm(kw)}
            />
          ))}
        </ScrollView>
      </View>

      <View style={styles.sectionTitleRow}>
        <AppText variant="heading">Món ăn gợi ý</AppText>
        {!loading && !error ? (
          <AppText
            variant="caption"
            tone="muted"
            testID="search-result-count"
          >
            {total} công thức
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  idleSection: {
    gap: spacing.md,
  },
  groupBlock: {
    gap: spacing.xs,
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  wrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  historyPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  historyMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  historyRemove: {
    padding: 2,
  },
  chipsRow: {
    gap: spacing.xs,
    paddingVertical: spacing.xxs,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: spacing.xs,
  },
});
