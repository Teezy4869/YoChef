import type { ReactElement } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import type { SupabaseClient } from "@supabase/supabase-js";

import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { RecipeListSkeleton } from "@/components/Skeleton";
import type { PantryMatchRecipe } from "@/features/pantry/api/pantryApi";
import { coverUrl } from "@/features/recipes/api/recipeApi";
import { RecipeCard } from "@/features/recipes/components/card/RecipeCard";
import type { RecipeSummary } from "@/features/recipes/types";
import { colors, spacing } from "@/theme/tokens";

interface HomeFeedBodyProps {
  supabase: SupabaseClient;
  pantryOnly: boolean;
  pantryState: {
    loading: boolean;
    error: string | null;
    items: PantryMatchRecipe[];
  };
  search: {
    loading: boolean;
    loadingMore: boolean;
    error: string | null;
    moreError: string | null;
    items: RecipeSummary[];
    retry: () => void;
    loadMore: () => void;
  };
  hasFilters: boolean;
  refreshing: boolean;
  header: ReactElement;
  onRefresh: () => void;
  onRetryPantry: () => void;
  onExitPantry: () => void;
  onResetFilters: () => void;
  onSelectRecipe: (slug: string) => void;
}

/** Renders either pantry-match recipes or the general recipe feed with loading/error/empty states. */
export function HomeFeedBody({
  supabase,
  pantryOnly,
  pantryState,
  search,
  hasFilters,
  refreshing,
  header,
  onRefresh,
  onRetryPantry,
  onExitPantry,
  onResetFilters,
  onSelectRecipe,
}: HomeFeedBodyProps) {
  if (pantryOnly) {
    if (pantryState.loading) {
      return (
        <ScrollView contentContainerStyle={styles.scrollFallback}>
          {header}
          <RecipeListSkeleton count={3} testID="pantry-match-loading" />
        </ScrollView>
      );
    }
    if (pantryState.error) {
      return (
        <ScrollView
          contentContainerStyle={styles.scrollFallback}
          testID="pantry-match-error"
        >
          {header}
          <EmptyState
            icon="alert-circle-outline"
            tone="danger"
            title="Không gợi ý được món từ tủ lạnh"
            message={pantryState.error}
            action={
              <Button title="Thử lại" icon="refresh" onPress={onRetryPantry} />
            }
          />
        </ScrollView>
      );
    }
    if (pantryState.items.length === 0) {
      return (
        <ScrollView
          contentContainerStyle={styles.scrollFallback}
          testID="pantry-match-empty"
        >
          {header}
          <EmptyState
            icon="snow-outline"
            title="Chưa có món nào khớp với tủ lạnh"
            message="Hãy thêm nguyên liệu đang có vào mục Chợ & Tủ → Tủ lạnh để YoChef gợi ý món nấu ngay."
            action={
              <Button
                title="Xem tất cả công thức"
                variant="secondary"
                onPress={onExitPantry}
              />
            }
          />
        </ScrollView>
      );
    }
    return (
      <FlatList
        data={pantryState.items}
        keyExtractor={(m) => m.recipe.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        renderItem={({ item }) => (
          <RecipeCard
            recipe={item.recipe}
            imageUri={coverUrl(supabase, item.recipe.coverImagePath)}
            pantryBadge={
              item.missingCount === 0
                ? "Đủ nguyên liệu"
                : `Có ${item.matchedCount}/${item.requiredCount} · Thiếu ${item.missingCount} món`
            }
            pantryTone={item.missingCount === 0 ? "success" : "info"}
            onPress={() => onSelectRecipe(item.recipe.slug)}
          />
        )}
      />
    );
  }

  if (search.loading) {
    return (
      <ScrollView contentContainerStyle={styles.scrollFallback}>
        {header}
        <RecipeListSkeleton count={3} testID="recipes-loading" />
      </ScrollView>
    );
  }

  if (search.error) {
    return (
      <ScrollView
        contentContainerStyle={styles.scrollFallback}
        testID="recipes-error"
      >
        {header}
        <EmptyState
          icon="cloud-offline-outline"
          tone="danger"
          title="Không tải được công thức"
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
        testID="recipes-empty"
      >
        {header}
        <EmptyState
          icon="search-outline"
          tone="muted"
          title="Không tìm thấy công thức phù hợp"
          message="Thử bỏ dấu, đổi từ khóa hoặc bỏ bớt bộ lọc."
          action={
            hasFilters ? (
              <Button
                title="Xóa bộ lọc"
                variant="secondary"
                onPress={onResetFilters}
              />
            ) : undefined
          }
        />
      </ScrollView>
    );
  }

  return (
    <FlatList
      data={search.items}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={header}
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
  list: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  scrollFallback: {
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  footer: {
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
});
