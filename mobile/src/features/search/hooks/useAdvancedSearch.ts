import { useCallback, useEffect, useRef, useState } from "react";

import { getErrorMessage } from "@/lib/errors";
import type { YoChefClient } from "@/lib/supabase";
import { PAGE_SIZE } from "@/features/recipes/api/recipeApi";
import { searchRecipesAdvanced } from "@/features/search/api/searchApi";
import type { AdvancedSearchFilters, RecipeSummary } from "@/features/recipes/types";

// Trạng thái kết quả gắn kèm `key` (chuỗi đại diện cho bộ lọc hiện tại)
// để biết kết quả đang giữ có khớp với bộ lọc mới nhất hay không.
type Result = {
  key: string;
  items: RecipeSummary[];
  total: number;
  error: string | null;
};

/** Đếm số lượng nhóm bộ lọc nâng cao đang được bật (dùng để hiện số badge trên nút lọc). */
export function countActiveAdvancedFilters(f: AdvancedSearchFilters): number {
  let count = 0;
  if (f.categorySlugs.length > 0) count++;
  if (f.difficulties.length > 0) count++;
  if (f.timeRange !== null) count++;
  if (f.servingsRange !== null) count++;
  if (f.includeIngredients.length > 0) count++;
  if (f.excludeIngredients.length > 0) count++;
  if (f.minRating !== null) count++;
  if (f.hasVideo) count++;
  if (f.pantryMode !== null) count++;
  if (f.sortBy !== "relevance") count++;
  return count;
}

/** Kiểm tra người dùng có đang tìm theo từ khóa hoặc bật bất kỳ bộ lọc nào không. */
export function hasAnyAdvancedCriteria(f: AdvancedSearchFilters): boolean {
  return f.query.trim().length > 0 || countActiveAdvancedFilters(f) > 0;
}

/**
 * Hook tìm kiếm nâng cao có phân trang (infinite scroll).
 * Lưu ý: `filters.query` truyền vào hook này phải được debounce sẵn để tránh gọi API liên tục mỗi lần gõ phím.
 */
export function useAdvancedSearch(
  client: YoChefClient,
  filters: AdvancedSearchFilters,
  userKey = "anon",
) {
  // Tăng `attempt` khi bấm "Thử lại" hoặc kéo refresh để ép useEffect chạy lại.
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  // Tạo chuỗi `key` duy nhất đại diện cho bộ lọc + user hiện tại + số lần thử lại.
  // Khi bất kỳ tiêu chí nào đổi, `key` đổi -> kích hoạt tải lại trang đầu tiên.
  const key = JSON.stringify([
    userKey,
    filters.query.trim(),
    filters.categorySlugs,
    filters.difficulties,
    filters.timeRange,
    filters.servingsRange,
    filters.includeIngredients.map((i) => i.id),
    filters.excludeIngredients.map((i) => i.id),
    filters.minRating,
    filters.hasVideo,
    filters.pantryMode,
    filters.sortBy,
    attempt,
  ]);

  // Dùng ref để hàm bất đồng bộ (`loadMore`, `useEffect`) luôn đọc được giá trị mới nhất
  // mà không bị closure cũ hay làm re-run effect không cần thiết.
  const keyRef = useRef(key);
  const filtersRef = useRef(filters);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    keyRef.current = key;
    filtersRef.current = filters;
  }, [key, filters]);

  // Tải trang đầu tiên (offset = 0) mỗi khi `client` hoặc `key` thay đổi.
  useEffect(() => {
    // Cờ `active` giúp hủy bỏ kết quả trả về muộn nếu người dùng đã đổi bộ lọc hoặc rời màn hình.
    let active = true;
    searchRecipesAdvanced(client, filtersRef.current, { offset: 0 }).then(
      (r) =>
        active &&
        setResult({ key, items: r.items, total: r.total, error: null }),
      (e: unknown) =>
        active &&
        setResult({
          key,
          items: [],
          total: 0,
          error: getErrorMessage(e, undefined, true),
        }),
    );
    return () => {
      active = false;
    };
  }, [client, key]);

  // Chỉ coi `result` là hợp lệ nếu `result.key` khớp với `key` hiện tại.
  // Nếu chưa khớp, `current` sẽ là `null` -> tự động suy ra trạng thái `loading = true`.
  const current = result && result.key === key ? result : null;

  // Tải thêm trang tiếp theo khi người dùng cuộn xuống cuối danh sách.
  const loadMore = useCallback(async () => {
    // Chặn gọi trùng hoặc gọi khi chưa có dữ liệu / đang lỗi / đã tải hết tất cả món.
    if (
      !current ||
      current.error ||
      loadingMoreRef.current ||
      current.items.length >= current.total
    )
      return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreError(null);
    const startKey = keyRef.current;

    try {
      const page = await searchRecipesAdvanced(client, filtersRef.current, {
        offset: current.items.length,
        limit: PAGE_SIZE,
      });
      // Nếu trong lúc chờ mạng mà bộ lọc đã đổi sang key khác thì bỏ qua kết quả cũ này.
      if (keyRef.current !== startKey) return;

      setResult((prev) => {
        if (!prev || prev.key !== startKey) return prev;
        // Lọc trùng theo `id` đề phòng dữ liệu DB thay đổi thứ tự giữa 2 trang.
        const seen = new Set(prev.items.map((i) => i.id));
        return {
          ...prev,
          items: [...prev.items, ...page.items.filter((i) => !seen.has(i.id))],
          total: page.total || prev.total,
        };
      });
    } catch (e) {
      if (keyRef.current === startKey) {
        setMoreError(getErrorMessage(e, undefined, true));
      }
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [client, current]);

  return {
    loading: current === null,
    error: current?.error ?? null,
    items: current?.items ?? [],
    total: current?.total ?? 0,
    loadingMore,
    moreError,
    loadMore,
    retry: () => setAttempt((n) => n + 1),
  };
}
