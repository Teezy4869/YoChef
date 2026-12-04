import { AppError } from "./errors";

export type Row = Record<string, unknown>;

const NETWORK_ERROR_MESSAGE =
  "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";

/** Throws a user-facing `AppError`, normalizing network failures. */
export function fail(
  error: { message?: string } | null | undefined,
  fallback: string,
): never {
  if (error?.message && /network|fetch/i.test(error.message)) {
    throw new AppError(NETWORK_ERROR_MESSAGE);
  }
  throw new AppError(fallback);
}

/** Postgres numbers can arrive as strings; anything non-finite becomes `null`. */
export function asNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Normalizes non-empty strings; blank or non-string values become `null`. */
export function asText(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v : null;
}

/** Narrows an unknown column value against a closed list of string enum values. */
export function asEnum<T extends string>(
  v: unknown,
  allowed: readonly T[],
): T | null {
  return typeof v === "string" && (allowed as readonly string[]).includes(v)
    ? (v as T)
    : null;
}

/** PostgREST returns a to-one embed as an object; tolerate a one-element array too. */
export function one(v: unknown): Row | null {
  const x = Array.isArray(v) ? v[0] : v;
  return x && typeof x === "object" ? (x as Row) : null;
}

/** Normalizes a PostgREST to-many embed into a row array. */
export function many(v: unknown): Row[] {
  return Array.isArray(v) ? (v as Row[]) : [];
}
