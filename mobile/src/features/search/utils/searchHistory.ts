// Quản lý lịch sử tìm kiếm lưu cục bộ trên thiết bị bằng AsyncStorage.
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "yochef:search-history:v1";
const MAX_HISTORY_ITEMS = 8; // Giữ tối đa 8 từ khóa gần nhất.

/**
 * Chuẩn hóa từ khóa về dạng chữ thường, không dấu, gọn khoảng trắng
 * để so sánh trùng lặp (vd: "Thịt kho" và "thit kho" được coi là giống nhau).
 */
function normalizeKey(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ");
}

/** Đọc danh sách lịch sử tìm kiếm từ bộ nhớ máy; trả về [] nếu chưa có hoặc dữ liệu hỏng. */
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

/**
 * Thêm một từ khóa mới lên đầu lịch sử (xóa bản cũ nếu trùng để tránh lặp)
 * và cắt gọn tối đa MAX_HISTORY_ITEMS mục.
 */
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
    // Bỏ qua lỗi ghi bộ nhớ; lịch sử chỉ là tiện ích phụ.
  }
  return next;
}

/** Xóa một từ khóa cụ thể khỏi lịch sử. */
export async function removeSearchHistory(term: string): Promise<string[]> {
  const key = normalizeKey(term);
  const prev = await loadSearchHistory();
  const next = prev.filter((t) => normalizeKey(t) !== key);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Bỏ qua lỗi ghi bộ nhớ.
  }
  return next;
}

/** Xóa toàn bộ lịch sử tìm kiếm khỏi máy. */
export async function clearSearchHistory(): Promise<string[]> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Bỏ qua lỗi ghi bộ nhớ.
  }
  return [];
}
