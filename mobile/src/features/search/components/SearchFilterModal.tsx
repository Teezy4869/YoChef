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

/** Bottom-sheet modal for configuring multi-criteria recipe search filters. */
export function SearchFilterModal(props: SearchFilterModalProps) {
  if (!props.visible) return null;
  return <SearchFilterSheet {...props} />;
}
