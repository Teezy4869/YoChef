# auth: đăng nhập, đăng ký

Quản lý phiên đăng nhập Supabase Auth cho cả app.

| Thư mục | File | Vai trò |
|---|---|---|
| `stores/` | `AuthProvider.tsx` | Context giữ phiên (`status`, `session`); hook `useAuth()` |
| `components/` | `SignInScreen.tsx`, `SignUpScreen.tsx` | Màn hình đăng nhập và đăng ký (mở dạng modal) |
| `utils/` | `validation.ts` | Kiểm tra form; tên hiển thị trống là `NULL` |
| `utils/` | `authErrors.ts` | Đổi lỗi Supabase Auth thành câu tiếng Việt |

Điểm vào: `AuthProvider` bọc app trong `app/App.tsx`; `RootNavigator` đọc `useAuth()`.
