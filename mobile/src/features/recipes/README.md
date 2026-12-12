# recipes: món ăn (thẻ món, trang chi tiết)

Feature lớn nhất; trang chi tiết ghép thêm các feature khác (dinh dưỡng, cộng đồng, chợ, tủ, video).

| Thư mục | File | Vai trò |
|---|---|---|
| `types.ts` | | Kiểu dữ liệu món, bộ lọc tìm kiếm; giá trị chưa rõ là `null` |
| `api/` | `recipeApi.ts` | Tìm món (thường và nâng cao), gợi ý từ khóa, danh mục, chi tiết món |
| `hooks/` | `useRecipeDetail.ts` | Tải một món theo slug |
| `hooks/` | `useRecipeDetailScreen.ts` | Khẩu phần, đối chiếu tủ, thêm vào chợ, bắt đầu nấu |
| `hooks/` | `useRecipeSearch.ts` | Tìm món có phân trang |
| `components/card/` | `RecipeCard.tsx` | Chọn kiểu thẻ |
| `components/card/` | `RecipeCardDefault.tsx`, `RecipeCardCompact.tsx` | Thẻ lớn và thẻ gọn |
| `components/detail/` | `RecipeDetailView.tsx` | Trang chi tiết, ghép các khối dưới |
| `components/detail/` | `RecipeDetailHeader.tsx` | Ảnh bìa, nút quay lại, thẻ tổng quan |
| `components/detail/` | `RecipeIngredientsSection.tsx` | Chỉnh khẩu phần, danh sách nguyên liệu, nút chợ |
| `components/detail/` | `IngredientRows.tsx` | Từng dòng nguyên liệu, trạng thái trong tủ |
| `components/detail/` | `AddChip.tsx` | Nút nhỏ "thêm" trên dòng nguyên liệu |
| `components/detail/` | `RecipeStepsSection.tsx` | Video và các bước |
| `components/detail/` | `RecipeStickyCookBar.tsx` | Thanh "Bắt đầu nấu" dưới đáy |
| `components/detail/` | `RecipeDetailFooter.tsx` | Dinh dưỡng, cộng đồng, nguồn |
| `components/detail/` | `MissingIngredientsModal.tsx` | Cảnh báo thiếu nguyên liệu trước khi nấu |
| `utils/` | `servings.ts` | Nhân lượng theo khẩu phần |
| `utils/` | `format.ts` | Định dạng thời gian, chuỗi thông tin |

Điểm vào: `screens/RecipeDetailScreen.tsx`.
