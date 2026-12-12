# nutrition: xác minh dinh dưỡng

Giá trị chỉ được công bố khi nguyên liệu, quy đổi và kết quả đều đã xác minh.

| Thư mục | File | Vai trò |
|---|---|---|
| `api/` | `nutrition.ts` | Gán nguyên liệu với USDA, quy đổi đơn vị, tính và xác minh kết quả món |
| `components/` | `IngredientsTab.tsx` | Tab nguyên liệu: tìm USDA, gán, xác minh, nhóm tủ |
| `components/` | `UnitsTab.tsx` | Tab quy đổi đơn vị |
| `components/` | `RecipesTab.tsx` | Tab công thức: tính và xác minh |
| `components/` | `NoticeLine.tsx` | Dòng thông báo thành công / lỗi |
| `utils/` | `form.ts` | Class Tailwind dùng chung, hàm lấy thông báo lỗi, kiểu `Notice` |

Điểm vào: `pages/NutritionPage.tsx`.
