import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackScreenProps } from "@/app/navigation/types";
import { AppIcon } from "@/components/AppIcon";
import { AppText } from "@/components/AppText";
import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { RecipeListSkeleton } from "@/components/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  fetchCatalogIngredients,
  foldVi,
  type CatalogIngredient,
} from "@/features/pantry/pantryApi";
import {
  coverUrl,
  fetchCategories,
  suggestSearchTerms,
} from "@/features/recipes/recipeApi";
import { RecipeCard } from "@/features/recipes/RecipeCard";
import { SearchFilterModal } from "@/features/recipes/SearchFilterModal";
import {
  addSearchHistory,
  clearSearchHistory,
  loadSearchHistory,
  removeSearchHistory,
} from "@/features/recipes/searchHistory";
import {
  DIFFICULTY_LABEL,
  EMPTY_ADVANCED_FILTERS,
  PANTRY_MODE_LABEL,
  SERVINGS_RANGE_LABEL,
  SORT_LABEL,
  TIME_RANGE_LABEL,
  type AdvancedSearchFilters,
  type Category,
  type SearchSuggestion,
} from "@/features/recipes/types";
import {
  countActiveAdvancedFilters,
  hasAnyAdvancedCriteria,
  useAdvancedSearch,
} from "@/features/recipes/useAdvancedSearch";
import { useSupabase } from "@/lib/supabase";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import {
  colors,
  radius,
  shadows,
  spacing,
  touchTarget,
  typography,
} from "@/theme/tokens";

const SEARCH_DEBOUNCE_MS = 300;
const SUGGEST_DEBOUNCE_MS = 180;

const QUICK_KEYWORDS = ["Thịt kho", "Canh chua", "Đậu hũ", "Tôm", "Trứng"];

type ActiveTag = {
  key: string;
  label: string;
  onRemove: () => void;
};

export function SearchScreen({
  navigation,
  route,
}: RootStackScreenProps<"Search">) {
  const supabase = useSupabase();
  const { status, session } = useAuth();
  const signedIn = status === "signedIn";
  const userKey = signedIn && session ? session.user.id : "anon";

  const [filters, setFilters] = useState<AdvancedSearchFilters>(() => ({
    ...EMPTY_ADVANCED_FILTERS,
    query: route.params?.initialQuery ?? "",
    categorySlugs: route.params?.initialCategorySlug
      ? [route.params.initialCategorySlug]
      : [],
  }));
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [ingredients, setIngredients] = useState<CatalogIngredient[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [remoteSuggestions, setRemoteSuggestions] = useState<{
    query: string;
    items: SearchSuggestion[];
  }>({ query: "", items: [] });
  const [refreshing, setRefreshing] = useState(false);

  const debouncedQuery = useDebouncedValue(filters.query, SEARCH_DEBOUNCE_MS);
  const debouncedSuggest = useDebouncedValue(
    filters.query,
    SUGGEST_DEBOUNCE_MS,
  );

  const hasCriteria = useMemo(
    () =>
      hasAnyAdvancedCriteria({
        ...filters,
        query: debouncedQuery,
      }),
    [filters, debouncedQuery],
  );

  // When idle (no query and no active filter), show top-rated recipes as suggestions.
  const effectiveFilters = useMemo<AdvancedSearchFilters>(
    () => ({
      ...filters,
      query: debouncedQuery,
      sortBy:
        !hasCriteria && filters.sortBy === "relevance"
          ? "rating"
          : filters.sortBy,
    }),
    [filters, debouncedQuery, hasCriteria],
  );

  const search = useAdvancedSearch(supabase, effectiveFilters, userKey);

  useEffect(() => {
    let active = true;
    fetchCategories(supabase).then(
      (c) => active && setCategories(c),
      () => undefined,
    );
    fetchCatalogIngredients(supabase).then(
      (list) => active && setIngredients(list),
      () => undefined,
    );
    loadSearchHistory().then((h) => active && setHistory(h));
    return () => {
      active = false;
    };
  }, [supabase]);

  useEffect(() => {
    const q = debouncedSuggest.trim();
    if (!q) return;
    let active = true;
    suggestSearchTerms(supabase, q, 8).then(
      (items) => active && setRemoteSuggestions({ query: q, items }),
      () => active && setRemoteSuggestions({ query: q, items: [] }),
    );
    return () => {
      active = false;
    };
  }, [supabase, debouncedSuggest]);

  const activeRemoteSuggestions = useMemo(
    () =>
      debouncedSuggest.trim() &&
      remoteSuggestions.query === debouncedSuggest.trim()
        ? remoteSuggestions.items
        : [],
    [debouncedSuggest, remoteSuggestions],
  );

  const localIngredientSuggestions = useMemo<SearchSuggestion[]>(() => {
    const q = foldVi(filters.query);
    if (!q || activeRemoteSuggestions.length > 0) return [];
    return ingredients
      .filter(
        (ing) =>
          foldVi(ing.name).includes(q) ||
          ing.aliases.some((a) => foldVi(a).includes(q)),
      )
      .slice(0, 5)
      .map((ing) => ({
        kind: "ingredient",
        id: ing.id,
        label: ing.name,
        slug: ing.slug,
      }));
  }, [filters.query, ingredients, activeRemoteSuggestions.length]);

  const suggestions =
    activeRemoteSuggestions.length > 0
      ? activeRemoteSuggestions
      : localIngredientSuggestions;
  const showSuggestions =
    inputFocused && filters.query.trim().length > 0 && suggestions.length > 0;

  const activeFilterCount = useMemo(
    () => countActiveAdvancedFilters(filters),
    [filters],
  );

  const categoryNameBySlug = useMemo(
    () => new Map(categories.map((c) => [c.slug, c.name])),
    [categories],
  );

  const activeTags = useMemo<ActiveTag[]>(() => {
    const tags: ActiveTag[] = [];
    if (filters.sortBy !== "relevance") {
      tags.push({
        key: `sort:${filters.sortBy}`,
        label: `Sắp xếp: ${SORT_LABEL[filters.sortBy]}`,
        onRemove: () => setFilters((f) => ({ ...f, sortBy: "relevance" })),
      });
    }
    for (const slug of filters.categorySlugs) {
      tags.push({
        key: `cat:${slug}`,
        label: categoryNameBySlug.get(slug) ?? slug,
        onRemove: () =>
          setFilters((f) => ({
            ...f,
            categorySlugs: f.categorySlugs.filter((s) => s !== slug),
          })),
      });
    }
    for (const diff of filters.difficulties) {
      tags.push({
        key: `diff:${diff}`,
        label: `Độ khó: ${DIFFICULTY_LABEL[diff]}`,
        onRemove: () =>
          setFilters((f) => ({
            ...f,
            difficulties: f.difficulties.filter((d) => d !== diff),
          })),
      });
    }
    if (filters.timeRange) {
      tags.push({
        key: `time:${filters.timeRange}`,
        label: TIME_RANGE_LABEL[filters.timeRange],
        onRemove: () => setFilters((f) => ({ ...f, timeRange: null })),
      });
    }
    if (filters.servingsRange) {
      tags.push({
        key: `serv:${filters.servingsRange}`,
        label: SERVINGS_RANGE_LABEL[filters.servingsRange],
        onRemove: () => setFilters((f) => ({ ...f, servingsRange: null })),
      });
    }
    for (const ing of filters.includeIngredients) {
      tags.push({
        key: `inc:${ing.id}`,
        label: `Có: ${ing.name}`,
        onRemove: () =>
          setFilters((f) => ({
            ...f,
            includeIngredients: f.includeIngredients.filter(
              (x) => x.id !== ing.id,
            ),
          })),
      });
    }
    for (const ing of filters.excludeIngredients) {
      tags.push({
        key: `exc:${ing.id}`,
        label: `Tránh: ${ing.name}`,
        onRemove: () =>
          setFilters((f) => ({
            ...f,
            excludeIngredients: f.excludeIngredients.filter(
              (x) => x.id !== ing.id,
            ),
          })),
      });
    }
    if (filters.minRating !== null) {
      tags.push({
        key: `rating:${filters.minRating}`,
        label: `Từ ${filters.minRating.toFixed(1)}★`,
        onRemove: () => setFilters((f) => ({ ...f, minRating: null })),
      });
    }
    if (filters.hasVideo) {
      tags.push({
        key: "video",
        label: "Có video",
        onRemove: () => setFilters((f) => ({ ...f, hasVideo: false })),
      });
    }
    if (filters.pantryMode) {
      tags.push({
        key: `pantry:${filters.pantryMode}`,
        label: PANTRY_MODE_LABEL[filters.pantryMode],
        onRemove: () => setFilters((f) => ({ ...f, pantryMode: null })),
      });
    }
    return tags;
  }, [filters, categoryNameBySlug]);

  const commitQuery = useCallback((term: string) => {
    const cleaned = term.trim();
    setFilters((f) => ({ ...f, query: cleaned }));
    setInputFocused(false);
    Keyboard.dismiss();
    if (cleaned) {
      addSearchHistory(cleaned).then(setHistory);
    }
  }, []);

  const resetAll = useCallback(() => {
    setFilters(EMPTY_ADVANCED_FILTERS);
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    search.retry();
    setTimeout(() => setRefreshing(false), 300);
  };

  const listHeader = (
    <View style={styles.headerContent}>
      {activeTags.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.activeTagsRow}
          keyboardShouldPersistTaps="handled"
        >
          {activeTags.map((tag) => (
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
            onPress={() =>
              setFilters((f) => ({ ...EMPTY_ADVANCED_FILTERS, query: f.query }))
            }
            style={styles.clearAllBtn}
          >
            <AppText variant="caption" tone="muted">
              Xóa bộ lọc
            </AppText>
          </Pressable>
        </ScrollView>
      ) : null}

      {!hasCriteria ? (
        <View style={styles.idleSection}>
          {history.length > 0 ? (
            <View style={styles.groupBlock}>
              <View style={styles.groupHeader}>
                <AppText variant="label">Tìm kiếm gần đây</AppText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => clearSearchHistory().then(setHistory)}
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
                      onPress={() => commitQuery(term)}
                      style={styles.historyMain}
                    >
                      <AppIcon name="time-outline" size={14} tone="muted" />
                      <AppText variant="caption">{term}</AppText>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Xóa lịch sử ${term}`}
                      onPress={() =>
                        removeSearchHistory(term).then(setHistory)
                      }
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
                onPress={() =>
                  setFilters((f) => ({ ...f, difficulties: ["easy"] }))
                }
              />
              <Chip
                label="Nấu nhanh ≤ 30 phút"
                icon="time-outline"
                selected={false}
                onPress={() =>
                  setFilters((f) => ({ ...f, timeRange: "under_30" }))
                }
              />
              <Chip
                label="Đánh giá ≥ 4★"
                icon="star"
                iconTone="star"
                selected={false}
                onPress={() => setFilters((f) => ({ ...f, minRating: 4.0 }))}
              />
              <Chip
                label="Có video"
                icon="play-circle-outline"
                selected={false}
                onPress={() => setFilters((f) => ({ ...f, hasVideo: true }))}
              />
              {QUICK_KEYWORDS.map((kw) => (
                <Chip
                  key={kw}
                  label={kw}
                  selected={false}
                  onPress={() => commitQuery(kw)}
                />
              ))}
            </ScrollView>
          </View>

          <View style={styles.sectionTitleRow}>
            <AppText variant="heading">Món ăn gợi ý</AppText>
            {!search.loading && !search.error ? (
              <AppText
                variant="caption"
                tone="muted"
                testID="search-result-count"
              >
                {search.total} công thức
              </AppText>
            ) : null}
          </View>
        </View>
      ) : (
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
            onPress={resetAll}
            hitSlop={6}
            style={styles.resetLink}
          >
            <AppText variant="caption" tone="primary">
              Đặt lại
            </AppText>
          </Pressable>
        </View>
      )}
    </View>
  );

  let body;
  if (search.loading) {
    body = (
      <ScrollView
        contentContainerStyle={styles.scrollFallback}
        keyboardShouldPersistTaps="handled"
      >
        {listHeader}
        <RecipeListSkeleton count={3} testID="search-loading" />
      </ScrollView>
    );
  } else if (search.error) {
    body = (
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
  } else if (search.items.length === 0) {
    body = (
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
                onPress={() => setFilterModalOpen(true)}
              />
              {hasCriteria ? (
                <Button
                  title="Xóa tất cả"
                  variant="ghost"
                  onPress={resetAll}
                />
              ) : null}
            </View>
          }
        />
      </ScrollView>
    );
  } else {
    body = (
      <FlatList
        data={search.items}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        renderItem={({ item }) => {
          const hasPantryStats =
            filters.pantryMode !== null &&
            item.matchedCount != null &&
            item.requiredCount != null &&
            item.missingCount != null;
          const pantryBadge = hasPantryStats
            ? item.missingCount === 0
              ? "Đủ nguyên liệu"
              : `Có ${item.matchedCount}/${item.requiredCount} · Thiếu ${item.missingCount} món`
            : undefined;
          return (
            <RecipeCard
              recipe={item}
              imageUri={coverUrl(supabase, item.coverImagePath)}
              pantryBadge={pantryBadge}
              pantryTone={item.missingCount === 0 ? "success" : "info"}
              onPress={() =>
                navigation.navigate("RecipeDetail", { slug: item.slug })
              }
            />
          );
        }}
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

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={() => navigation.goBack()}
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
            value={filters.query}
            onChangeText={(query) => {
              setFilters((f) => ({ ...f, query }));
              setInputFocused(true);
            }}
            onFocus={() => setInputFocused(true)}
            onSubmitEditing={() => commitQuery(filters.query)}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            style={styles.searchInput}
            testID="search-screen-input"
          />
          {filters.query.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa"
              onPress={() => setFilters((f) => ({ ...f, query: "" }))}
              hitSlop={6}
              style={styles.clearBtn}
            >
              <AppIcon name="close-circle" size={18} tone="muted" />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mở bộ lọc nâng cao"
            onPress={() => {
              Keyboard.dismiss();
              setInputFocused(false);
              setFilterModalOpen(true);
            }}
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

      {showSuggestions ? (
        <View style={styles.suggestionsBox} testID="search-suggestions">
          {suggestions.map((item) => (
            <Pressable
              key={`${item.kind}:${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Chọn gợi ý ${item.label}`}
              onPress={() => commitQuery(item.label)}
              style={styles.suggestionRow}
            >
              <AppIcon
                name={
                  item.kind === "recipe"
                    ? "restaurant-outline"
                    : "leaf-outline"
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
      ) : null}

      {body}

      <SearchFilterModal
        visible={filterModalOpen}
        initialFilters={filters}
        categories={categories}
        ingredients={ingredients}
        signedIn={signedIn}
        onClose={() => setFilterModalOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setFilterModalOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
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
  headerContent: {
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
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
