import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { BottomSheetModal } from "@/components/BottomSheetModal";
import { Button } from "@/components/Button";
import { EMPTY_ADVANCED_FILTERS, type AdvancedSearchFilters } from "@/features/recipes/types";
import { spacing } from "@/theme/tokens";

import { IngredientPickerSection } from "./IngredientPickerSection";
import { SearchPrimaryFilterSections, SearchSecondaryFilterSections } from "./SearchFilterChipSections";
import type { SearchFilterModalProps } from "./SearchFilterModal";

/**
 * Nội dung bên trong bottom-sheet bộ lọc nâng cao:
 * giữ một bản sao nháp (`draft`) để người dùng thoải mái bật/tắt nhiều tiêu chí
 * mà chưa gọi API ngay; chỉ khi bấm "Áp dụng" mới đẩy `draft` ra ngoài.
 */
export function SearchFilterSheet({
  initialFilters,
  categories,
  ingredients,
  signedIn,
  onClose,
  onApply,
}: SearchFilterModalProps) {
  // Bản nháp bộ lọc đang chỉnh trong modal (tách biệt với `filters` thật ở SearchScreen).
  const [draft, setDraft] = useState<AdvancedSearchFilters>(initialFilters);

  // Tập ID các nguyên liệu đã được chọn ở mục "Phải có" hoặc "Tránh",
  // dùng để ẩn đi khỏi gợi ý nhằm tránh 1 nguyên liệu vừa nằm ở "có" vừa nằm ở "tránh".
  const blockedIds = useMemo(() => {
    const s = new Set<string>();
    for (const i of draft.includeIngredients) s.add(i.id);
    for (const i of draft.excludeIngredients) s.add(i.id);
    return s;
  }, [draft.includeIngredients, draft.excludeIngredients]);

  // Nút "Đặt lại" xóa hết các bộ lọc nháp về mặc định nhưng giữ lại từ khóa đang tìm.
  const handleReset = () => {
    setDraft((prev) => ({
      ...EMPTY_ADVANCED_FILTERS,
      query: prev.query,
    }));
  };

  return (
    <BottomSheetModal
      visible
      title="Bộ lọc tìm kiếm"
      subtitle="Kết hợp nhiều tiêu chí để tìm đúng món bạn cần"
      onClose={onClose}
      testID="search-filter-modal"
      footer={
        <View style={styles.footerRow}>
          <View style={styles.footerBtn}>
            <Button
              title="Đặt lại"
              variant="secondary"
              onPress={handleReset}
              testID="filter-reset-btn"
            />
          </View>
          <View style={styles.footerBtn}>
            <Button
              title="Áp dụng"
              onPress={() => onApply(draft)}
              testID="filter-apply-btn"
            />
          </View>
        </View>
      }
    >
      <SearchPrimaryFilterSections
        draft={draft}
        categories={categories}
        setDraft={setDraft}
      />

      <IngredientPickerSection
        title="Phải có nguyên liệu (đủ tất cả)"
        placeholder="Nhập tên nguyên liệu muốn có..."
        selected={draft.includeIngredients}
        blockedIds={blockedIds}
        tone="primary"
        ingredients={ingredients}
        testIDPrefix="include-ing"
        onAdd={(chip) =>
          setDraft((d) => ({
            ...d,
            includeIngredients: [...d.includeIngredients, chip],
          }))
        }
        onRemove={(id) =>
          setDraft((d) => ({
            ...d,
            includeIngredients: d.includeIngredients.filter((x) => x.id !== id),
          }))
        }
      />

      <IngredientPickerSection
        title="Tránh nguyên liệu (dị ứng / không thích)"
        placeholder="Nhập tên nguyên liệu cần loại trừ..."
        selected={draft.excludeIngredients}
        blockedIds={blockedIds}
        tone="danger"
        ingredients={ingredients}
        testIDPrefix="exclude-ing"
        onAdd={(chip) =>
          setDraft((d) => ({
            ...d,
            excludeIngredients: [...d.excludeIngredients, chip],
          }))
        }
        onRemove={(id) =>
          setDraft((d) => ({
            ...d,
            excludeIngredients: d.excludeIngredients.filter((x) => x.id !== id),
          }))
        }
      />

      <SearchSecondaryFilterSections
        draft={draft}
        signedIn={signedIn}
        setDraft={setDraft}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  footerBtn: {
    flex: 1,
  },
});
