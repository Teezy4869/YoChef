# Cấu trúc mã nguồn

Mobile (`mobile/src`) và admin (`admin/src`) theo cách chia của [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md): code gom theo **tính năng** (feature), trong mỗi feature chia theo **vai trò** của file.

## Cấp trên cùng

| Thư mục | Mobile | Admin | Chứa gì |
|---|---|---|---|
| `app/` | có | | Khởi động app, điều hướng (`navigation/RootNavigator.tsx`, `MainTabs.tsx`) |
| `App.tsx`, `main.tsx` | | có | Khởi động web, khai báo route, chặn quyền |
| `screens/` (mobile), `pages/` (admin) | có | có | Màn hình gắn với một route; mỏng, chỉ ghép các feature |
| `features/` | có | có | Toàn bộ nghiệp vụ, mỗi feature một thư mục |
| `components/` | có | có | UI dùng chung, không thuộc feature nào (nút, ô nhập, modal, layout) |
| `lib/` | có | có | Hạ tầng dùng chung: Supabase client, biến môi trường, lỗi, haptics |
| `theme/` | có | | Màu, khoảng cách, font (`tokens.ts`) |

## Bên trong một feature

Chỉ tạo thư mục nào feature thật sự cần.

| Thư mục | Chứa gì | Ví dụ |
|---|---|---|
| `api/` | Hàm đọc/ghi Supabase của feature | `features/pantry/api/pantryApi.ts` |
| `components/` | Component React của feature; feature lớn chia nhóm con | `features/recipes/components/detail/` |
| `hooks/` | Hook giữ trạng thái và điều phối màn hình | `features/cooking/hooks/useCookingRun.ts` |
| `stores/` | Context Provider giữ trạng thái dùng chung toàn app | `features/auth/stores/AuthProvider.tsx` |
| `utils/` | Hàm thuần, lưu trong máy, chọn ảnh | `features/pantry/utils/units.ts` |
| `types.ts` | Kiểu dữ liệu của feature | `features/recipes/types.ts` |
| `README.md` | Bảng file và vai trò, điểm vào của feature | mỗi feature |

## Quy ước

- Mỗi file một component; tên file trùng tên component (PascalCase). Ngoại lệ có chủ đích: `components/Skeleton.tsx`, `search/components/SearchFilterChipSections.tsx`, admin `pages/StatusPages.tsx` và `App.tsx` giữ một họ component nhỏ dùng chung style.
- Import: thư viện, rồi `@/…`, rồi `./…` (cùng thư mục), mỗi nhóm cách một dòng trống. Không dùng file `index.ts` gom export trong feature (ngoài `components/index.ts` có sẵn).
- Tìm một chức năng: mở `features/<tên>/README.md`, hoặc đi từ màn hình trong `screens/` / `pages/`.

## Giới hạn đã biết

Một số feature import lẫn nhau (ví dụ `recipes` dùng `pantry`, `shopping`, `community`; `pantry` và `shopping` dùng nhau). Bulletproof khuyên ghép feature ở tầng màn hình thay vì import chéo. Gỡ việc này là đổi kiến trúc, không nằm trong lần chia file này.
