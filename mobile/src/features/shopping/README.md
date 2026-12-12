# shopping: danh sách đi chợ (màn Chợ & Tủ)

| Thư mục | File | Vai trò |
|---|---|---|
| `api/` | `shoppingApi.ts` | Đọc, thêm, đánh dấu, xóa món cần mua |
| `hooks/` | `useShoppingList.ts` | Danh sách của người dùng; đổi ngay, hoàn tác khi lỗi |
| `hooks/` | `useShoppingScreen.ts` | Ghép chợ với tủ, nạp lại khi quay về tab |
| `components/` | `ShoppingView.tsx` | Màn Chợ & Tủ của người đã đăng nhập |
| `components/` | `ShoppingHeader.tsx` | Tiêu đề, nút thêm, chuyển Chợ/Tủ |
| `components/` | `ShoppingListTab.tsx` | Tab Chợ: tiến độ, cần mua, đã mua |
| `components/` | `ShoppingItemRow.tsx` | Một dòng cần mua |
| `components/` | `ShoppingAddModal.tsx` | Thêm món cần mua bằng tay |
| `components/` | `AddToShoppingButton.tsx` | Nút thêm nguyên liệu của món vào chợ |

Điểm vào: `screens/ShoppingScreen.tsx`.
