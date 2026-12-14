import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackScreenProps } from "@/app/navigation/types";
import { SearchActiveTagsBar } from "@/features/search/components/SearchActiveTagsBar";
import { SearchFilterModal } from "@/features/search/components/SearchFilterModal";
import { SearchIdleSection } from "@/features/search/components/SearchIdleSection";
import { SearchResultsList } from "@/features/search/components/SearchResultsList";
import { SearchSuggestionsBox } from "@/features/search/components/SearchSuggestionsBox";
import { SearchTopBar } from "@/features/search/components/SearchTopBar";
import { useSearchScreen } from "@/features/search/hooks/useSearchScreen";
import { colors } from "@/theme/tokens";

/**
 * Màn hình Tìm kiếm chính (`SearchScreen`).
 * Toàn bộ state và logic được gói trong hook `useSearchScreen`; component này chỉ lo ghép giao diện:
 * 1. SearchTopBar: thanh nhập từ khóa + nút mở bộ lọc nâng cao.
 * 2. SearchSuggestionsBox: hộp gợi ý từ khóa (chỉ hiện khi đang gõ và ô input đang focus).
 * 3. SearchResultsList: danh sách kết quả món ăn (kèm thanh chip bộ lọc đang bật & phần lịch sử/gợi ý khi rỗi).
 * 4. SearchFilterModal: modal chọn nhiều tiêu chí lọc nâng cao.
 */
export function SearchScreen({
  navigation,
  route,
}: RootStackScreenProps<"Search">) {
  // Lấy toàn bộ state + hàm xử lý từ hook điều phối `useSearchScreen`.
  const s = useSearchScreen(route.params);

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
      {/* Thanh tìm kiếm trên cùng: nút quay lại, ô nhập, nút xóa, nút mở bộ lọc */}
      <SearchTopBar
        query={s.filters.query}
        activeFilterCount={s.activeFilterCount}
        onBack={() => navigation.goBack()}
        onChangeQuery={(q) => s.setQuery(q, true)}
        onClearQuery={() => s.setQuery("", false)}
        onFocusInput={() => s.setInputFocused(true)}
        onSubmit={() => s.commitQuery(s.filters.query)}
        onOpenFilter={s.openFilterModal}
      />

      {/* Hộp gợi ý tên món / nguyên liệu: chỉ hiện khi đang gõ và có gợi ý */}
      {s.showSuggestions ? (
        <SearchSuggestionsBox
          suggestions={s.suggestions}
          onSelect={s.commitQuery}
        />
      ) : null}

      {/* Danh sách kết quả tìm kiếm (có phân trang, kéo làm mới, trạng thái loading/lỗi/rỗng) */}
      <SearchResultsList
        supabase={s.supabase}
        search={s.search}
        hasCriteria={s.hasCriteria}
        pantryMode={s.filters.pantryMode}
        refreshing={s.refreshing}
        onRefresh={s.handleRefresh}
        onResetAll={s.resetAll}
        onOpenFilter={() => s.setFilterModalOpen(true)}
        onSelectRecipe={(slug) => navigation.navigate("RecipeDetail", { slug })}
        topHeader={
          <>
            {/* Thanh chip hiển thị các bộ lọc đang bật để bấm X gỡ nhanh */}
            <SearchActiveTagsBar
              tags={s.activeTags}
              onClearAll={s.clearFiltersOnly}
            />
            {/* Khi chưa gõ từ khóa & chưa bật bộ lọc: hiện lịch sử tìm kiếm + gợi ý nhanh */}
            {!s.hasCriteria ? (
              <SearchIdleSection
                history={s.history}
                total={s.search.total}
                loading={s.search.loading}
                error={s.search.error}
                onSelectTerm={s.commitQuery}
                onRemoveHistory={s.removeHistoryTerm}
                onClearHistory={s.clearAllHistory}
                onApplyQuickFilter={s.patchFilters}
              />
            ) : null}
          </>
        }
      />

      {/* Modal bộ lọc nâng cao (danh mục, độ khó, thời gian, nguyên liệu, tủ lạnh...) */}
      <SearchFilterModal
        visible={s.filterModalOpen}
        initialFilters={s.filters}
        categories={s.categories}
        ingredients={s.ingredients}
        signedIn={s.signedIn}
        onClose={() => s.setFilterModalOpen(false)}
        onApply={s.applyFilters}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
