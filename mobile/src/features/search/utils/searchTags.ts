import type { Dispatch, SetStateAction } from "react";

import {
  DIFFICULTY_LABEL,
  PANTRY_MODE_LABEL,
  SERVINGS_RANGE_LABEL,
  SORT_LABEL,
  TIME_RANGE_LABEL,
  type AdvancedSearchFilters,
} from "@/features/recipes/types";

// Mô tả 1 chip bộ lọc đang bật hiển thị ở thanh SearchActiveTagsBar.
export type ActiveTag = {
  key: string;
  label: string;
  onRemove: () => void; // Hàm gỡ riêng bộ lọc này khi người dùng bấm nút X trên chip.
};

/**
 * Chuyển đổi đối tượng `filters` hiện tại thành mảng các `ActiveTag`
 * để UI hiển thị thành từng thẻ nhỏ và cho phép gỡ từng tiêu chí một.
 */
export function buildActiveTags(
  filters: AdvancedSearchFilters,
  categoryNameBySlug: Map<string, string>,
  setFilters: Dispatch<SetStateAction<AdvancedSearchFilters>>,
): ActiveTag[] {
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
}
