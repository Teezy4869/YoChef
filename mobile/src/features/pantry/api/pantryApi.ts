// Pantry (My Fridge) data access & domain logic.
// Strictly uses canonical catalog ingredients (ingredients table) and unit rules
// aligned with public.convert_pantry_qty in 20261124155148_user_pantry.sql.
import { asDifficulty } from "@/features/recipes/api/recipeApi";
import { formatQuantity, shownQuantity } from "@/features/recipes/utils/servings";
import { asNumber, asText, fail, one } from "@/lib/supabaseMappers";
import type {
  IngredientLine,
  RecipeDetail,
  RecipeSummary,
} from "@/features/recipes/types";
import type { YoChefClient } from "@/lib/supabase";

import { convertQuantity, normalizeUnit, type IngredientFactors } from "@/features/pantry/utils/units";

export type PantryGroup =
  | "meat_seafood"
  | "vegetables"
  | "spices"
  | "dry_other"
  | "self_prepared";

export const PANTRY_GROUP_ORDER: PantryGroup[] = [
  "meat_seafood",
  "vegetables",
  "spices",
  "dry_other",
  "self_prepared",
];

export const PANTRY_GROUP_LABEL: Record<PantryGroup, string> = {
  meat_seafood: "Thịt, cá & Trứng",
  vegetables: "Rau củ quả",
  spices: "Gia vị & Nước chấm",
  dry_other: "Đồ khô & Khác",
  self_prepared: "Tự chuẩn bị",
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
  /** Both null: the user has it, whatever the amount. Always so for spices. */
  quantity: number | null;
  unit: string | null;
  group: PantryGroup;
  updatedAt: string;
};

export type MeasuredPantryItem = PantryItem & { quantity: number; unit: string };

const isMeasured = (p: PantryItem): p is MeasuredPantryItem =>
  p.quantity !== null && p.unit !== null;

/** "500 g", or "Có sẵn" for stock without an amount. */
export const stockText = (p: PantryItem): string =>
  isMeasured(p) ? `${formatQuantity(p.quantity, true)} ${p.unit}` : "Có sẵn";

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
  | "self_prepared";

export type IngredientAvailability = {
  line: IngredientLine;
  status: IngredientAvailabilityStatus;
  neededQty: number | null;
  /** Null when the stock has no amount, even if "available". */
  pantryItem: MeasuredPantryItem | null;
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
  if (!ingId || !name) return null;
  const group = asPantryGroup(ing?.pantry_group);
  const qty = group === "spices" ? null : asNumber(r.quantity);
  const unit = qty === null ? null : asText(r.unit);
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
    group,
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
  /** Null together with unit: the user has it, whatever the amount. */
  quantity: number | null;
  unit: string | null;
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
    unit: i.unit?.trim() ?? null,
  }));
  const { error } = await client.rpc("add_or_merge_pantry_items", {
    p_items: payload,
    p_shopping_item_ids:
      shoppingItemIds && shoppingItemIds.length > 0 ? shoppingItemIds : null,
  });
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

/**
 * Shopping for something kept without an amount means it ran out: takes it out of
 * the pantry. Measured stock stays. Returns how many rows went.
 */
export async function removeRanOut(
  client: YoChefClient,
  userId: string,
  lines: IngredientLine[],
): Promise<number> {
  const shopped = new Set(
    lines.filter((l) => !l.isSelfPrepared).map((l) => l.ingredientId),
  );
  const ids = (await fetchPantry(client, userId))
    .filter((p) => p.quantity === null && shopped.has(p.ingredientId))
    .map((p) => p.id);
  if (ids.length === 0) return 0;
  const { error } = await client.from("user_pantry").delete().in("id", ids);
  if (error) fail(error, "Không xóa được nguyên liệu khỏi tủ.");
  return ids.length;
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

/** What the pantry still needs to cover this line; null when it needs nothing. */
export function pantryTopUp({
  line,
  status,
  neededQty,
  pantryItem,
}: IngredientAvailability): PantryEntryInput | null {
  if (status === "available" || status === "self_prepared") return null;
  if (!line.ingredientId) return null;
  const ingredientId = line.ingredientId;
  if (line.isSpice || neededQty === null)
    return { ingredientId, quantity: null, unit: null };
  if (!line.unit) return null;
  const needed = pantryItem
    ? convertPantryQty(neededQty, line.unit, pantryItem.unit)
    : null;
  // Nothing to compare with: the whole amount, in the recipe's unit.
  if (!pantryItem || needed === null)
    return { ingredientId, quantity: neededQty, unit: line.unit };
  return {
    ingredientId,
    quantity: needed - pantryItem.quantity,
    unit: pantryItem.unit,
  };
}

/**
 * The measured stock a recipe line draws from. An ingredient has one row per unit
 * ("2 củ" and "100 g"): the row that converts to the line's unit, else any of them.
 */
export function stockForLine(
  pantry: PantryItem[],
  line: IngredientLine,
): MeasuredPantryItem | null {
  const rows = pantry
    .filter((p) => p.ingredientId === line.ingredientId)
    .filter(isMeasured);
  return (
    rows.find((p) => convertPantryQty(1, line.unit, p.unit) !== null) ??
    rows[0] ??
    null
  );
}

/** Compares recipe ingredients (scaled to `servings`) against the user's pantry. */
export function checkRecipeAvailability(
  recipe: RecipeDetail,
  servings: number,
  pantry: PantryItem[],
): {
  lines: IngredientAvailability[];
  missingOrInsufficient: IngredientAvailability[];
} {
  const lines: IngredientAvailability[] = recipe.ingredients.map((line) => {
    const neededQty = shownQuantity(
      line.quantity,
      line.basis,
      recipe.defaultServings,
      servings,
    );
    const pantryItem = stockForLine(pantry, line);

    if (line.isSelfPrepared)
      return { line, status: "self_prepared", neededQty, pantryItem: null };

    // Spices and "vừa ăn" have no amount to compare: having some is enough.
    if (line.isSpice || neededQty === null) {
      const has = pantry.some((p) => p.ingredientId === line.ingredientId);
      const status = has ? "available" : line.isOptional ? "optional" : "missing";
      return { line, status, neededQty, pantryItem };
    }

    if (!pantryItem) {
      const status = line.isOptional ? "optional" : "missing";
      return { line, status, neededQty, pantryItem: null };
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
