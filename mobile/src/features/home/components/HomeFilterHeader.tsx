import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "@/components/AppText";
import { Chip } from "@/components/Chip";
import type { Category } from "@/features/recipes/types";
import { spacing } from "@/theme/tokens";

interface HomeFilterHeaderProps {
  categories: Category[];
  signedIn: boolean;
  pantryOnly: boolean;
  selectedCategorySlug: string | null;
  hasFilters: boolean;
  loading: boolean;
  error: string | null;
  total: number;
  onSelectAll: () => void;
  onTogglePantry: () => void;
  onSelectCategory: (slug: string | null) => void;
  onResetFilters: () => void;
}

/** Category chips row and result count status bar for HomeScreen. */
export function HomeFilterHeader({
  categories,
  signedIn,
  pantryOnly,
  selectedCategorySlug,
  hasFilters,
  loading,
  error,
  total,
  onSelectAll,
  onTogglePantry,
  onSelectCategory,
  onResetFilters,
}: HomeFilterHeaderProps) {
  return (
    <View style={styles.filterBlock}>
      {categories.length > 0 || signedIn ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {categories.length > 0 ? (
            <Chip
              label="Tất cả"
              selected={!pantryOnly && selectedCategorySlug === null}
              onPress={onSelectAll}
            />
          ) : null}
          {signedIn ? (
            <Chip
              label="Nấu từ tủ lạnh"
              icon="snow-outline"
              selected={pantryOnly}
              onPress={onTogglePantry}
            />
          ) : null}
          {categories.map((c) => (
            <Chip
              key={c.slug}
              label={c.name}
              selected={!pantryOnly && selectedCategorySlug === c.slug}
              onPress={() =>
                onSelectCategory(
                  selectedCategorySlug === c.slug ? null : c.slug,
                )
              }
            />
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.statusRow}>
        {pantryOnly ? (
          !loading && !error ? (
            <AppText
              variant="caption"
              tone="muted"
              accessibilityLiveRegion="polite"
              testID="pantry-match-count"
            >
              {`${total} món gợi ý từ tủ lạnh của bạn`}
            </AppText>
          ) : (
            <View />
          )
        ) : !loading && !error ? (
          <AppText
            variant="caption"
            tone="muted"
            accessibilityLiveRegion="polite"
            testID="result-count"
          >
            {total} công thức
          </AppText>
        ) : (
          <View />
        )}

        {hasFilters && !pantryOnly ? (
          <Pressable
            accessibilityRole="button"
            onPress={onResetFilters}
            hitSlop={6}
            style={styles.resetLink}
          >
            <AppText variant="caption" tone="primary">
              Đặt lại bộ lọc
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  filterBlock: {
    gap: spacing.xs,
    paddingBottom: spacing.xs,
  },
  chips: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resetLink: {
    paddingVertical: spacing.xxs,
  },
});
