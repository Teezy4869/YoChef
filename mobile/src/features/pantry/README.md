# pantry: tủ lạnh (nguyên liệu đang có)

| Thư mục | File | Vai trò |
|---|---|---|
| `api/` | `pantryApi.ts` | Đọc, thêm, sửa, trừ tủ; so nguyên liệu của món với tủ |
| `hooks/` | `usePantry.ts` | Trạng thái tủ của người dùng đang đăng nhập |
| `components/` | `PantryTab.tsx` | Tab "Tủ" trong màn Chợ & Tủ |
| `components/` | `PantryAddModal.tsx` | Thêm nguyên liệu vào tủ |
| `components/` | `PantryEditModal.tsx` | Sửa lượng, đơn vị hoặc xóa |
| `components/` | `MoveToPantryModal.tsx` | Chuyển đồ đã mua từ danh sách chợ vào tủ |
| `components/` | `DeductPantryModal.tsx` | Trừ nguyên liệu khỏi tủ khi nấu xong |
| `utils/` | `units.ts` | Bảng đơn vị chuẩn và quy đổi; `supabase/tests/pantry_units.test.mjs` kiểm tra khớp với server |

Điểm vào: `shopping/components/ShoppingView.tsx` (tab Tủ).
