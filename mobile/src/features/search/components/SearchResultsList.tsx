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

/**
 * Tạo chuỗi badge hiển thị mức độ khớp tủ lạnh trên từng thẻ món ăn
 * (chỉ hiện khi người dùng đang bật `pantryMode` và server trả về đủ số liệu).
 */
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

/**
 * Danh sách kết quả tìm kiếm:
 * - Luôn gắn `listHeader` (gồm thanh chip đang lọc, phần idle nếu chưa tìm, và dòng đếm số kết quả).
 * - Xử lý đủ 4 trạng thái: đang tải (Skeleton), lỗi mạng (nút Thử lại), rỗng (mở bộ lọc / xóa hết),
 *   và có kết quả (FlatList hỗ trợ kéo làm mới + tải thêm trang tiếp theo khi cuộn gần cuối).
 */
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
  // Phần đầu danh sách (dùng chung cho cả khi loading, lỗi, rỗng và khi có dữ liệu).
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

  // Trạng thái 1: Đang tải trang đầu tiên -> hiện khung xương (Skeleton).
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

  // Trạng thái 2: Lỗi gọi API trang đầu -> hiện thông báo lỗi + nút Thử lại.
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

  // Trạng thái 3: Không có món nào khớp -> gợi ý đổi từ khóa hoặc mở bộ lọc.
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

  // Trạng thái 4: Có dữ liệu -> render FlatList tối ưu hiệu năng + cuộn vô hạn (onEndReached).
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
