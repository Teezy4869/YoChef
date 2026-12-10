export type Difficulty = "easy" | "medium" | "hard";

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "Dễ",
  medium: "Trung bình",
  hard: "Khó",
};

export const DIFFICULTY_TONE: Record<
  Difficulty,
  "success" | "star" | "danger"
> = {
  easy: "success",
  medium: "star",
  hard: "danger",
};

/** One row of the recipe list. Unknown values are null, never 0 or ''. */
export type RecipeSummary = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  difficulty: Difficulty | null;
  defaultServings: number | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  coverImagePath: string | null;
  avgScore?: number | null;
  ratingCount?: number | null;
  hasVideo?: boolean;
  matchedCount?: number | null;
  requiredCount?: number | null;
  missingCount?: number | null;
};

export type Category = { slug: string; name: string };

export type SearchFilters = {
  query: string;
  categorySlug: string | null;
  difficulty: Difficulty | null;
  maxTotalMinutes: number | null;
};

export const EMPTY_FILTERS: SearchFilters = {
  query: "",
  categorySlug: null,
  difficulty: null,
  maxTotalMinutes: null,
};

export type SortOption = "relevance" | "fastest" | "rating" | "newest";
export type TimeRangeOption =
  | "under_15"
  | "under_30"
  | "under_45"
  | "under_60"
  | "over_60";
export type ServingsRangeOption = "1_2" | "3_4" | "5_plus";
export type PantryMode = "boost" | "full_only";

export type IngredientChip = { id: string; name: string };

export type AdvancedSearchFilters = {
  query: string;
  categorySlugs: string[];
  difficulties: Difficulty[];
  timeRange: TimeRangeOption | null;
  servingsRange: ServingsRangeOption | null;
  includeIngredients: IngredientChip[];
  excludeIngredients: IngredientChip[];
  minRating: number | null;
  hasVideo: boolean;
  pantryMode: PantryMode | null;
  sortBy: SortOption;
};

export const EMPTY_ADVANCED_FILTERS: AdvancedSearchFilters = {
  query: "",
  categorySlugs: [],
  difficulties: [],
  timeRange: null,
  servingsRange: null,
  includeIngredients: [],
  excludeIngredients: [],
  minRating: null,
  hasVideo: false,
  pantryMode: null,
  sortBy: "relevance",
};

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "relevance", label: "Phù hợp nhất" },
  { value: "fastest", label: "Nấu nhanh nhất" },
  { value: "rating", label: "Đánh giá cao nhất" },
  { value: "newest", label: "Mới nhất" },
];

export const SORT_LABEL: Record<SortOption, string> = {
  relevance: "Phù hợp nhất",
  fastest: "Nấu nhanh nhất",
  rating: "Đánh giá cao nhất",
  newest: "Mới nhất",
};

export const TIME_RANGE_OPTIONS: { value: TimeRangeOption; label: string }[] = [
  { value: "under_15", label: "≤ 15 phút" },
  { value: "under_30", label: "≤ 30 phút" },
  { value: "under_45", label: "≤ 45 phút" },
  { value: "under_60", label: "≤ 60 phút" },
  { value: "over_60", label: "> 60 phút" },
];

export const TIME_RANGE_LABEL: Record<TimeRangeOption, string> = {
  under_15: "≤ 15 phút",
  under_30: "≤ 30 phút",
  under_45: "≤ 45 phút",
  under_60: "≤ 60 phút",
  over_60: "> 60 phút",
};

export const SERVINGS_RANGE_OPTIONS: {
  value: ServingsRangeOption;
  label: string;
}[] = [
  { value: "1_2", label: "1–2 người" },
  { value: "3_4", label: "3–4 người" },
  { value: "5_plus", label: "5+ người" },
];

export const SERVINGS_RANGE_LABEL: Record<ServingsRangeOption, string> = {
  "1_2": "1–2 người",
  "3_4": "3–4 người",
  "5_plus": "5+ người",
};

export const RATING_OPTIONS: number[] = [3.5, 4.0, 4.5];

export const PANTRY_MODE_LABEL: Record<PantryMode, string> = {
  boost: "Khớp tủ lạnh",
  full_only: "Đủ 100% từ tủ lạnh",
};

export type SearchSuggestion = {
  kind: "recipe" | "ingredient";
  id: string;
  label: string;
  slug: string;
};

export type QuantityBasis = "book" | "editor_estimate" | "to_taste";
export type ServingBasis = "book" | "editor_estimate" | "inferred_yield";

export type IngredientLine = {
  sortOrder: number;
  /** Catalog ingredient; null when the detail row came without it. */
  ingredientId: string | null;
  name: string;
  /** Kept in the pantry without an amount: there or out, whatever the recipe needs. */
  isSpice: boolean;
  /** Water, charcoal...: never missing, never added to a list. */
  isSelfPrepared: boolean;
  /** null for "to taste" (vừa ăn); never 0. */
  quantity: number | null;
  unit: string | null;
  basis: QuantityBasis;
  preparationNote: string | null;
  quantityNote: string | null;
  isOptional: boolean;
};

export type RecipeStep = {
  stepNumber: number;
  instruction: string;
  timerEnabled: boolean;
  /** null when the book gives no duration. */
  durationSeconds: number | null;
};

export type RecipeSource = {
  title: string;
  compiler: string | null;
  publicationYear: number | null;
  usageNote: string | null;
};

export type RecipeDetail = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  categoryName: string | null;
  difficulty: Difficulty | null;
  defaultServings: number | null;
  servingBasis: ServingBasis | null;
  servingNote: string | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  coverImagePath: string | null;
  source: RecipeSource | null;
  ingredients: IngredientLine[];
  steps: RecipeStep[];
};
