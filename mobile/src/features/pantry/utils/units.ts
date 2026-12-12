// Pantry units and quantity conversion (docs/inventory/YO_CHEF_FRIDGE_DATA_AUDIT.md §5).
//
// Rules:
// - Mass (base g) and volume (base ml) convert within their own dimension only.
// - Spoons are the metric convention (1 thìa cà phê = 5 ml, 1 thìa canh = 15 ml),
//   so a result through a spoon is approximate.
// - Every other unit (quả, củ, tép, bát, "thìa" without a size...) converts only
//   to itself, unless the ingredient has a VERIFIED factor (grams per unit, from
//   get_verified_unit_conversions). Factor results are always approximate.
// - Anything else is refused with a reason; a quantity is never guessed.
// The standard table must match public.convert_pantry_qty
// (supabase/migrations/20261130031652_pantry_quantity_integrity.sql);
// supabase/tests/pantry_units.test.mjs compares the two.
// No imports on purpose: that test loads this file directly with Node.

export type Dimension = "mass" | "volume";

type StandardUnit = {
  dimension: Dimension;
  toBase: number;
  approximate: boolean;
};

const mass = (toBase: number): StandardUnit => ({
  dimension: "mass",
  toBase,
  approximate: false,
});
const volume = (toBase: number, approximate = false): StandardUnit => ({
  dimension: "volume",
  toBase,
  approximate,
});

/** Keys are normalized unit names (see normalizeUnit). */
export const STANDARD_UNITS: Readonly<Record<string, StandardUnit>> = {
  g: mass(1),
  gam: mass(1),
  gram: mass(1),
  mg: mass(0.001),
  kg: mass(1000),
  // Modern market usage: 1 lạng = 100 g (the old "lạng ta" was about 37.8 g).
  lạng: mass(100),
  ml: volume(1),
  l: volume(1000),
  lít: volume(1000),
  lit: volume(1000),
  "thìa cà phê": volume(5, true),
  "muỗng cà phê": volume(5, true),
  "thìa canh": volume(15, true),
  "muỗng canh": volume(15, true),
};

/** Display units offered for each dimension in the pantry editor. */
const DIMENSION_CHOICES: Record<Dimension, string[]> = {
  mass: ["g", "kg"],
  volume: ["ml", "lít"],
};

/** Normalized unit -> grams per one unit, for one ingredient (verified data only). */
export type IngredientFactors = Readonly<Record<string, number>>;

export type ConversionFailure =
  | "missing_quantity"
  | "invalid_quantity"
  | "missing_unit"
  | "incompatible";

export type ConversionResult =
  | { ok: true; value: number; approximate: boolean }
  | { ok: false; reason: ConversionFailure };

export function normalizeUnit(unit: string | null | undefined): string {
  return (unit ?? "").trim().toLowerCase().normalize("NFC");
}

export function dimensionOf(unit: string | null | undefined): Dimension | null {
  return STANDARD_UNITS[normalizeUnit(unit)]?.dimension ?? null;
}

/** Standard units of the same dimension as `unit` (empty for count-like units). */
export function standardChoicesFor(unit: string | null | undefined): string[] {
  const d = dimensionOf(unit);
  return d ? DIMENSION_CHOICES[d] : [];
}

// 6 decimals, like the database: 1 mg is still 0.000001 kg, never 0.
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

function gramsPerUnit(
  unit: string,
  factors: IngredientFactors | undefined,
): { grams: number; approximate: boolean } | null {
  const std = STANDARD_UNITS[unit];
  if (std?.dimension === "mass") return { grams: std.toBase, approximate: false };
  const own = factors?.[unit];
  if (own !== undefined && Number.isFinite(own) && own > 0)
    return { grams: own, approximate: true };
  const perMl = factors?.ml;
  if (std?.dimension === "volume" && perMl !== undefined && Number.isFinite(perMl) && perMl > 0)
    return { grams: std.toBase * perMl, approximate: true };
  return null;
}

/**
 * Converts `qty` from one unit to another. `null` quantity ("to taste", unknown)
 * is reported as missing, never treated as 0.
 */
export function convertQuantity(
  qty: number | null | undefined,
  fromUnit: string | null | undefined,
  toUnit: string | null | undefined,
  factors?: IngredientFactors,
): ConversionResult {
  if (qty === null || qty === undefined) return { ok: false, reason: "missing_quantity" };
  if (!Number.isFinite(qty) || qty <= 0) return { ok: false, reason: "invalid_quantity" };
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);
  if (!from || !to) return { ok: false, reason: "missing_unit" };
  if (from === to) return { ok: true, value: qty, approximate: false };

  const sf = STANDARD_UNITS[from];
  const st = STANDARD_UNITS[to];
  if (sf && st && sf.dimension === st.dimension) {
    return {
      ok: true,
      value: round6((qty * sf.toBase) / st.toBase),
      approximate: sf.approximate || st.approximate,
    };
  }

  const gf = gramsPerUnit(from, factors);
  const gt = gramsPerUnit(to, factors);
  if (gf && gt) return { ok: true, value: round6((qty * gf.grams) / gt.grams), approximate: true };
  return { ok: false, reason: "incompatible" };
}
