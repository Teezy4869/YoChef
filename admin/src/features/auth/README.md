# auth: đăng nhập trang quản trị

| Thư mục | File | Vai trò |
|---|---|---|
| `stores/` | `AdminAuth.tsx` | `AdminAuthProvider` giữ phiên và vai trò nhân viên; hook `useAdminAuth()` |

Điểm vào: `App.tsx` (bọc toàn bộ route, chặn người không phải nhân viên).
