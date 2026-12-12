# community: bình luận, ảnh nấu, báo cáo vi phạm

Phần cộng đồng dưới trang chi tiết món.

| Thư mục | File | Vai trò |
|---|---|---|
| `api/` | `commentsApi.ts` | Đọc, thêm, sửa, xóa bình luận (20 bình luận mới nhất mỗi lần) |
| `api/` | `cookingPhotosApi.ts` | Đọc ảnh nấu (URL có chữ ký), tải lên, xóa |
| `api/` | `reportsApi.ts` | Gửi báo cáo vi phạm |
| `components/comments/` | `CommentSection.tsx` | Khối bình luận |
| `components/photos/` | `CookingPhotoSection.tsx` | Lưới ảnh nấu của món |
| `components/photos/` | `CookingPhotoTile.tsx` | Một ô ảnh: tác giả, trạng thái chờ duyệt, nút của chủ ảnh |
| `components/photos/` | `CookingPhotoComposer.tsx` | Chọn ảnh và viết chú thích |
| `components/photos/` | `CookingPhotoLightbox.tsx` | Xem ảnh toàn màn hình |
| `components/reports/` | `ReportButton.tsx` | Nút "Báo cáo" dưới nội dung của người khác |
| `utils/` | `pickCookingPhoto.ts` | Mở thư viện ảnh, nén lại thành JPEG |

Điểm vào: `recipes/components/detail/RecipeDetailFooter.tsx`.
