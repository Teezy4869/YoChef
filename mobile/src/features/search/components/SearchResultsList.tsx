import type { ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import type { SupabaseClient } from "@supabase/supabase-js";

import { AppText } from "@/components/AppText";
import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { RecipeListSkeleton } from "@/components/Skeleton";
import { coverUrl } from "@/features/recipes/api/recipeApi";
import { RecipeCard } from "@/features/recipes/components/card/RecipeCard";
import type { PantryMode, RecipeSummary } from "@/features/recipes/types";
import { colors, spacing } from "@/theme/tokens";

export interface SearchState {
  items: RecipeSummary[];
  total: number;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  moreError: string | null;
  retry: () => void;
  loadMore: () => void;
}

interface SearchResultsListProps {
  supabase: SupabaseClient;
  search: SearchState;
  hasCriteria: boolean;
  pantryMode: PantryMode | null;
  refreshing: boolean;
  topHeader: ReactNode;
  onRefresh: () => void;
  onResetAll: () => void;
  onOpenFilter: () => void;
  onSelectRecipe: (slug: string) => void;
}

function formatPantryBadge(
  item: RecipeSummary,
  pantryMode: PantryMode | null,
): string | undefined {
  if (
    pantryMode === null ||
    item.matchedCount == null ||
    item.requiredCount == null ||
    item.missingCount == null
  ) {
    return undefined;
  }
  return item.missingCount === 0
    ? "Đủ nguyên liệu"
    : `Có ${item.matchedCount}/${item.requiredCount} · Thiếu ${item.missingCount} món`;
}

/** Renders search header status and handles loading, error, empty, and paginated recipe results. */
export function SearchResultsList({
  supabase,
  search,
  hasCriteria,
  pantryMode,
  refreshing,
  topHeader,
  onRefresh,
  onResetAll,
  onOpenFilter,
  onSelectRecipe,
}: SearchResultsListProps) {
  const listHeader = (
    <View style={styles.headerContent}>
      {topHeader}
      {hasCriteria ? (
        <View style={styles.statusRow}>
          {!search.loading && !search.error ? (
            <AppText
              variant="caption"
              tone="muted"
              accessibilityLiveRegion="polite"
              testID="search-result-count"
            >
              {`${search.total} công thức phù hợp`}
            </AppText>
          ) : (
            <View />
          )}
          <Pressable
            accessibilityRole="button"
            onPress={onResetAll}
            hitSlop={6}
            style={styles.resetLink}
          >
            <AppText variant="caption" tone="primary">
              Đặt lại
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  if (search.loading) {
    return (
      <ScrollView
        contentContainerStyle={styles.scrollFallback}
        keyboardShouldPersistTaps="handled"
      >
        {listHeader}
        <RecipeListSkeleton count={3} testID="search-loading" />
      </ScrollView>
    );
  }

  if (search.error) {
    return (
      <ScrollView
        contentContainerStyle={styles.scrollFallback}
        keyboardShouldPersistTaps="handled"
        testID="search-error"
      >
        {listHeader}
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title="Không tìm kiếm được công thức"
          message={search.error}
          action={
            <Button title="Thử lại" icon="refresh" onPress={search.retry} />
          }
        />
      </ScrollView>
    );
  }

  if (search.items.length === 0) {
    return (
      <ScrollView
        contentContainerStyle={styles.scrollFallback}
        keyboardShouldPersistTaps="handled"
        testID="search-empty"
      >
        {listHeader}
        <EmptyState
          icon="search-outline"
          tone="muted"
          title="Không tìm thấy công thức phù hợp"
          message="Hãy thử đổi từ khóa hoặc nới lỏng bớt điều kiện trong bộ lọc."
          action={
            <View style={styles.emptyActions}>
              <Button
                title="Mở bộ lọc"
                icon="options-outline"
                variant="secondary"
                onPress={onOpenFilter}
              />
              {hasCriteria ? (
                <Button title="Xóa tất cả" variant="ghost" onPress={onResetAll} />
              ) : null}
            </View>
          }
        />
      </ScrollView>
    );
  }

  return (
    <FlatList
      data={search.items}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={listHeader}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
        />
      }
      renderItem={({ item }) => (
        <RecipeCard
          recipe={item}
          imageUri={coverUrl(supabase, item.coverImagePath)}
          pantryBadge={formatPantryBadge(item, pantryMode)}
          pantryTone={item.missingCount === 0 ? "success" : "info"}
          onPress={() => onSelectRecipe(item.slug)}
        />
      )}
      onEndReached={search.loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        search.loadingMore ? (
          <ActivityIndicator
            color={colors.primary}
            style={styles.footer}
            accessibilityLabel="Đang tải thêm"
          />
        ) : search.moreError ? (
          <View style={styles.footer}>
            <Banner tone="error" message={search.moreError} />
            <Button
              title="Tải thêm"
              variant="secondary"
              onPress={search.loadMore}
            />
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  headerContent: {
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resetLink: {
    paddingVertical: spacing.xxs,
  },
  list: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  scrollFallback: {
    flexGrow: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  emptyActions: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  footer: {
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
});
