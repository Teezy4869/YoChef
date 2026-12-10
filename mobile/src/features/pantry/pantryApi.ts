// Pantry (My Fridge) data access & domain logic.
// Strictly uses canonical catalog ingredients (ingredients table) and unit rules
// aligned with public.convert_pantry_qty in 20261124155148_user_pantry.sql.
import { asDifficulty } from "@/features/recipes/recipeApi";
import { shownQuantity } from "@/features/recipes/servings";
import { AppError as RecipeError } from "@/lib/errors";
import { asNumber, asText, fail, one } from "@/lib/supabaseMappers";
import type {
  IngredientLine,
  RecipeDetail,
  RecipeSummary,
} from "@/features/recipes/types";
import type { YoChefClient } from "@/lib/supabase";

import { convertQuantity, normalizeUnit, type IngredientFactors } from "./units";

export type PantryGroup =
  | "meat_seafood"
  | "vegetables"
  | "spices"
  | "dry_other";

export const PANTRY_GROUP_ORDER: PantryGroup[] = [
  "meat_seafood",
  "vegetables",
  "spices",
  "dry_other",
];

export const PANTRY_GROUP_LABEL: Record<PantryGroup, string> = {
  meat_seafood: "Thịt, cá & Trứng",
  vegetables: "Rau củ quả",
  spices: "Gia vị & Nước chấm",
  dry_other: "Đồ khô & Khác",
};

export const FALLBACK_COMMON_UNITS = [
  "g",
  "kg",
  "ml",
  "lít",
  "quả",
  "củ",
  "gói",
  "phần",
] as const;

export type CatalogIngredient = {
  id: string;
  name: string;
  slug: string;
  aliases: string[];
  commonUnits: string[];
  pantryGroup: PantryGroup;
};

export type PantryItem = {
  id: string;
  ingredientId: string;
  name: string;
  commonUnits: string[];
  quantity: number;
  unit: string;
  group: PantryGroup;
  updatedAt: string;
};

export type PantryMatchRecipe = {
  recipe: RecipeSummary;
  matchedCount: number;
  requiredCount: number;
  missingCount: number;
};

/** "unverified": in the pantry, but its unit cannot be compared with the recipe's. */
export type IngredientAvailabilityStatus =
  | "available"
  | "insufficient"
  | "unverified"
  | "missing"
  | "optional"
  | "spice";

export type IngredientAvailability = {
  line: IngredientLine;
  status: IngredientAvailabilityStatus;
  neededQty: number | null;
  pantryItem: PantryItem | null;
};

export function foldVi(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

const PANTRY_GROUP_SET = new Set<string>(PANTRY_GROUP_ORDER);

export function asPantryGroup(raw: unknown): PantryGroup {
  const s = asText(raw);
  return s && PANTRY_GROUP_SET.has(s) ? (s as PantryGroup) : "dry_other";
}

export function availableUnitsFor(commonUnits: string[]): string[] {
  const cleaned = commonUnits.map((u) => u.trim()).filter(Boolean);
  const unique = Array.from(new Set(cleaned));
  return unique.length > 0 ? unique : [...FALLBACK_COMMON_UNITS];
}

/** Standard-unit conversion only (no per-ingredient factor); same rules as the database. */
export function convertPantryQty(
  qty: number,
  fromUnit: string | null,
  toUnit: string | null,
): number | null {
  const r = convertQuantity(qty, fromUnit, toUnit);
  return r.ok ? r.value : null;
}

/** Verified grams-per-unit factors for these ingredients, keyed by ingredient id. */
export async function fetchUnitConversions(
  client: YoChefClient,
  ingredientIds: string[],
): Promise<Map<string, IngredientFactors>> {
  const out = new Map<string, IngredientFactors>();
  if (ingredientIds.length === 0) return out;
  const { data, error } = await client.rpc("get_verified_unit_conversions", {
    p_ingredient_ids: ingredientIds,
  });
  if (error) fail(error, "Không tải được quy đổi đơn vị.");
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const id = asText(row.ingredient_id);
    const unit = normalizeUnit(asText(row.unit));
    const grams = asNumber(row.grams_per_unit);
    if (!id || !unit || grams === null || grams <= 0) continue;
    out.set(id, { ...(out.get(id) ?? {}), [unit]: grams });
  }
  return out;
}

function toCatalogIngredient(r: Record<string, unknown>): CatalogIngredient {
  const aliases = Array.isArray(r.aliases) ? r.aliases.map(String) : [];
  const commonUnits = Array.isArray(r.common_units)
    ? r.common_units.map(String)
    : [];
  return {
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug ?? ""),
    aliases,
    commonUnits,
    pantryGroup: asPantryGroup(r.pantry_group),
  };
}

function toPantryItem(r: Record<string, unknown>): PantryItem | null {
  const ing = one(r.ingredient);
  const ingId = asText(r.ingredient_id) ?? asText(ing?.id);
  const name = asText(ing?.name);
  const qty = asNumber(r.quantity);
  const unit = asText(r.unit);
  if (!ingId || !name || qty === null || qty <= 0 || !unit) return null;
  const rawUnits = Array.isArray(ing?.common_units)
    ? (ing.common_units as unknown[]).map(String)
    : [];
  return {
    id: String(r.id),
    ingredientId: ingId,
    name,
    commonUnits: rawUnits,
    quantity: qty,
    unit,
    group: asPantryGroup(ing?.pantry_group),
    updatedAt: String(r.updated_at ?? r.created_at ?? ""),
  };
}

export async function fetchCatalogIngredients(
  client: YoChefClient,
): Promise<CatalogIngredient[]> {
  const { data, error } = await client
    .from("ingredients")
    .select("id,name,slug,aliases,common_units,pantry_group")
    .order("name", { ascending: true });
  if (error) fail(error, "Không tải được danh mục nguyên liệu.");
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(
    toCatalogIngredient,
  );
}

export async function fetchPantry(
  client: YoChefClient,
  userId: string,
): Promise<PantryItem[]> {
  const { data, error } = await client
    .from("user_pantry")
    .select(
      "id,ingredient_id,quantity,unit,updated_at,created_at,ingredient:ingredients(id,name,common_units,pantry_group)",
    )
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) fail(error, "Không tải được tủ lạnh.");
  return ((data ?? []) as unknown as Record<string, unknown>[])
    .map(toPantryItem)
    .filter((x): x is PantryItem => x !== null);
}

export type PantryEntryInput = {
  ingredientId: string;
  quantity: number;
  unit: string;
};

export async function addOrMergePantryItems(
  client: YoChefClient,
  items: PantryEntryInput[],
  shoppingItemIds?: string[],
): Promise<void> {
  if (items.length === 0) return;
  const payload = items.map((i) => ({
    ingredient_id: i.ingredientId,
    quantity: i.quantity,
    unit: i.unit.trim(),
  }));
  const { error } = await client.rpc("add_or_merge_pantry_items", {
    p_items: payload,
    p_shopping_item_ids:
      shoppingItemIds && shoppingItemIds.length > 0 ? shoppingItemIds : null,
  });
  if (error?.code === "22023" && /cannot be converted/.test(error.message ?? ""))
    throw new RecipeError(
      "Đơn vị này không quy đổi được sang đơn vị đang lưu trong tủ (ví dụ quả và g). Hãy chọn đúng đơn vị trong tủ, hoặc sửa nguyên liệu trong tủ trước.",
    );
  if (error) fail(error, "Không cập nhật được tủ lạnh.");
}

export async function updatePantryItem(
  client: YoChefClient,
  pantryId: string,
  patch: { quantity: number; unit: string },
): Promise<void> {
  const { data, error } = await client
    .from("user_pantry")
    .update({ quantity: patch.quantity, unit: patch.unit.trim() })
    .eq("id", pantryId)
    .select("id");
  if (error) fail(error, "Không cập nhật được nguyên liệu trong tủ.");
  if (!data || data.length !== 1)
    fail(null, "Không cập nhật được nguyên liệu trong tủ.");
}

export async function removePantryItem(
  client: YoChefClient,
  pantryId: string,
): Promise<void> {
  const { error } = await client
    .from("user_pantry")
    .delete()
    .eq("id", pantryId);
  if (error) fail(error, "Không xóa được nguyên liệu khỏi tủ.");
}

export type DeductPantryInput = {
  ingredientId: string;
  quantity: number;
  unit: string | null;
};

export async function deductPantryIngredients(
  client: YoChefClient,
  items: DeductPantryInput[],
): Promise<void> {
  if (items.length === 0) return;
  const payload = items
    .filter((i) => i.quantity > 0)
    .map((i) => ({
      ingredient_id: i.ingredientId,
      quantity: i.quantity,
      unit: i.unit,
    }));
  if (payload.length === 0) return;
  const { error } = await client.rpc("deduct_pantry_ingredients", {
    p_items: payload,
  });
  if (error) fail(error, "Không trừ được nguyên liệu trong tủ lạnh.");
}

export async function matchRecipesFromPantry(
  client: YoChefClient,
  page: { limit?: number; offset?: number } = {},
): Promise<{ items: PantryMatchRecipe[]; total: number }> {
  const { data, error } = await client.rpc("match_recipes_from_pantry", {
    p_limit: page.limit ?? 20,
    p_offset: page.offset ?? 0,
  });
  if (error) fail(error, "Không gợi ý được món ăn từ tủ lạnh.");
  const rows = (data ?? []) as Record<string, unknown>[];
  const total =
    rows.length > 0 ? (asNumber(rows[0].total_count) ?? rows.length) : 0;
  const items: PantryMatchRecipe[] = rows.map((row) => ({
    recipe: {
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      description: asText(row.description),
      categorySlug: asText(row.category_slug),
      categoryName: asText(row.category_name),
      difficulty: asDifficulty(row.difficulty),
      defaultServings: asNumber(row.default_servings),
      prepTimeMinutes: asNumber(row.prep_time_minutes),
      cookTimeMinutes: asNumber(row.cook_time_minutes),
      coverImagePath: asText(row.cover_image_path),
    },
    matchedCount: asNumber(row.matched_count) ?? 0,
    requiredCount: asNumber(row.required_count) ?? 0,
    missingCount: asNumber(row.missing_count) ?? 0,
  }));
  return { items, total };
}

/** Compares recipe ingredients (scaled to `servings`) against the user's pantry. */
/** What the pantry still needs to cover this line; null when there is no amount to add ("vừa ăn"). */
export function pantryTopUp({
  line,
  status,
  neededQty,
  pantryItem,
}: IngredientAvailability): PantryEntryInput | null {
  if (status !== "missing" && status !== "insufficient") return null;
  if (!line.ingredientId || !line.unit || neededQty === null) return null;
  const ingredientId = line.ingredientId;
  if (!pantryItem) return { ingredientId, quantity: neededQty, unit: line.unit };
  const needed = convertPantryQty(neededQty, line.unit, pantryItem.unit);
  if (needed === null) return null;
  return {
    ingredientId,
    quantity: needed - pantryItem.quantity,
    unit: pantryItem.unit,
  };
}

/**
 * Top-ups for several lines, one per ingredient: a recipe may list an ingredient
 * twice in units that do not convert, which would make the database refuse them all.
 */
export function pantryTopUps(
  lines: IngredientAvailability[],
): PantryEntryInput[] {
  const byIngredient = new Map<string, PantryEntryInput>();
  for (const line of lines) {
    const entry = pantryTopUp(line);
    if (entry && !byIngredient.has(entry.ingredientId))
      byIngredient.set(entry.ingredientId, entry);
  }
  return [...byIngredient.values()];
}

export function checkRecipeAvailability(
  recipe: RecipeDetail,
  servings: number,
  pantry: PantryItem[],
): {
  lines: IngredientAvailability[];
  missingOrInsufficient: IngredientAvailability[];
} {
  const byIng = new Map<string, PantryItem>();
  for (const item of pantry) byIng.set(item.ingredientId, item);

  const lines: IngredientAvailability[] = recipe.ingredients.map((line) => {
    const neededQty = shownQuantity(
      line.quantity,
      line.basis,
      recipe.defaultServings,
      servings,
    );
    const pantryItem = line.ingredientId
      ? (byIng.get(line.ingredientId) ?? null)
      : null;

    if (line.isSpice) return { line, status: "spice", neededQty, pantryItem };

    if (!pantryItem) {
      return {
        line,
        status: line.isOptional ? "optional" : "missing",
        neededQty,
        pantryItem: null,
      };
    }

    if (neededQty === null) {
      return { line, status: "available", neededQty: null, pantryItem };
    }

    const neededInPantry = convertPantryQty(
      neededQty,
      line.unit,
      pantryItem.unit,
    );
    if (neededInPantry === null) {
      return { line, status: "unverified", neededQty, pantryItem };
    }
    // The database keeps 4 decimals: ⅓ is stored as 0.3333.
    if (pantryItem.quantity + 1e-4 < neededInPantry) {
      return { line, status: "insufficient", neededQty, pantryItem };
    }

    return { line, status: "available", neededQty, pantryItem };
  });

  const missingOrInsufficient = lines.filter(
    (x) => x.status === "missing" || x.status === "insufficient",
  );
  return { lines, missingOrInsufficient };
}
