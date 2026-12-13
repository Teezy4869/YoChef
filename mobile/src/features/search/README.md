# search: tìm kiếm và lọc nâng cao

| Thư mục | File | Vai trò |
|---|---|---|
| `api/` | `searchApi.ts` | Tìm kiếm nâng cao (`searchRecipesAdvanced`) và gợi ý từ khóa (`suggestSearchTerms`) |
| `hooks/` | `useSearchScreen.ts` | Điều phối bộ lọc, gợi ý, lịch sử, kết quả |
| `hooks/` | `useAdvancedSearch.ts` | Tìm nâng cao có phân trang; đếm bộ lọc đang bật |
| `components/` | `SearchTopBar.tsx` | Ô tìm kiếm, nút xóa, nút mở bộ lọc |
| `components/` | `SearchSuggestionsBox.tsx` | Gợi ý tên món, nguyên liệu |
| `components/` | `SearchIdleSection.tsx` | Lịch sử và gợi ý khi chưa gõ |
| `components/` | `SearchActiveTagsBar.tsx` | Các thẻ bộ lọc đang bật |
| `components/` | `SearchResultsList.tsx` | Kết quả có phân trang |
| `components/` | `SearchFilterModal.tsx`, `SearchFilterSheet.tsx` | Bộ lọc nâng cao (khung modal và nội dung) |
| `components/` | `SearchFilterChipSections.tsx` | Hai nhóm chip lọc dùng chung style |
| `components/` | `IngredientPickerSection.tsx` | Chọn nguyên liệu có / không có |
| `utils/` | `searchHistory.ts` | Lịch sử tìm kiếm lưu trong máy |
| `utils/` | `searchTags.ts` | Dựng thẻ cho bộ lọc đang bật |

Điểm vào: `screens/SearchScreen.tsx`.
