import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "yochef:search-history:v1";
const MAX_HISTORY_ITEMS = 8;

function normalizeKey(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ");
}

export async function loadSearchHistory(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export async function addSearchHistory(term: string): Promise<string[]> {
  const cleaned = term.trim().replace(/\s+/g, " ");
  if (!cleaned) return loadSearchHistory();
  const key = normalizeKey(cleaned);
  const prev = await loadSearchHistory();
  const next = [cleaned, ...prev.filter((t) => normalizeKey(t) !== key)].slice(
    0,
    MAX_HISTORY_ITEMS,
  );
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write failure; history is a convenience.
  }
  return next;
}

export async function removeSearchHistory(term: string): Promise<string[]> {
  const key = normalizeKey(term);
  const prev = await loadSearchHistory();
  const next = prev.filter((t) => normalizeKey(t) !== key);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage write failure.
  }
  return next;
}

export async function clearSearchHistory(): Promise<string[]> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage write failure.
  }
  return [];
}
