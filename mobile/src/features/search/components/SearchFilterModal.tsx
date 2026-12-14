import type { CatalogIngredient } from "@/features/pantry/api/pantryApi";
import { type AdvancedSearchFilters, type Category } from "@/features/recipes/types";

import { SearchFilterSheet } from "./SearchFilterSheet";

export type SearchFilterModalProps = {
  visible: boolean;
  initialFilters: AdvancedSearchFilters;
  categories: Category[];
  ingredients: CatalogIngredient[];
  signedIn: boolean;
  onClose: () => void;
  onApply: (next: AdvancedSearchFilters) => void;
};

/**
 * Vỏ bọc cho modal bộ lọc nâng cao.
 * Khi `visible === false` thì return `null` để unmount hẳn `SearchFilterSheet`,
 * nhờ vậy mỗi lần mở lại modal, state nháp (`draft`) luôn được khởi tạo mới từ `initialFilters`.
 */
export function SearchFilterModal(props: SearchFilterModalProps) {
  if (!props.visible) return null;
  return <SearchFilterSheet {...props} />;
}
