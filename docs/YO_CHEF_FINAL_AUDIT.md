# YoChef: tổng kết audit (bảo mật, nghiên cứu, tủ lạnh)

Ngày: 2026-11-30 · Nhánh: `fix+update` (`e75020e`) · Trạng thái thay đổi: **local, chưa commit, chưa push, chưa chạm v2.**

## 1. Tóm tắt

- Mô hình bảo mật nền của YoChef v2 (RLS trên mọi bảng, grant theo cột, vai trò chỉ ở `user_roles`, RPC `SECURITY DEFINER` có `search_path = ''`, client chỉ dùng publishable key) **đứng vững**. Không tìm thấy lỗi mức Nghiêm trọng hay Cao. Các lỗi lịch sử (tự nâng vai trò, tự duyệt qua cột `status`, thay ảnh đã duyệt, đọc nội dung bị từ chối) **không còn** trên nhánh này; có test chứng minh.
- Rủi ro mới đến từ hai tính năng của nhánh `fix+update`: **tự duyệt bình luận** và **tủ lạnh**. Đã sửa 5 lỗi bảo mật (YC-SEC-02..06) và 7 lỗi đúng-sai dữ liệu tủ lạnh (YC-INV-01..07), trong đó nặng nhất là gộp khác hệ đơn vị **ghi đè tồn kho** và trừ kho không đơn vị **xóa sạch tồn kho**.
- Đơn vị và quy đổi giờ có một bộ quy tắc duy nhất, đúng chiều đo, có test đối chiếu giữa database và app; quy đổi khác chiều đo chỉ dùng hệ số đã được editor xác minh, luôn ghi là xấp xỉ, không bao giờ đoán.

## 2. Trạng thái dự án

| Hạng mục | Trạng thái |
|---|---|
| Repo, nhánh | Đã chuyển `main` → `fix+update` (theo dõi `origin/fix+update`); không mất thay đổi nào của chủ dự án |
| Dependency | Cài bằng `npm ci` từ lockfile, không đổi phiên bản |
| Test trước khi sửa | `test:db` 142/142; `check` xanh (mobile 192, admin 39) |
| Test sau khi sửa | `test:db` **163/163**; `check` **exit 0** (mobile 234, admin 39, typecheck, lint) |
| v2 | Chưa kiểm, chưa ghi. Không biết 2 migration của nhánh đã lên v2 chưa |

## 3. Bảo mật

| ID | Mức | Tóm tắt | Trạng thái |
|---|---|---|---|
| YC-SEC-01 | TB | Bình luận sạch tự công khai; danh sách đen lách được | Giảm nhẹ; chủ dự án quyết định giữ hay bỏ |
| YC-SEC-02 | TB | Sửa một ký tự là gỡ được lệnh giữ của moderator | Đã sửa |
| YC-SEC-03 | TB | Lách từ cấm bằng NFD / ký tự vô hình | Đã sửa |
| YC-SEC-04 | Thấp–TB | Spam dồn dập được tự duyệt | Đã sửa (giữ từ bình luận thứ 6 trong 10 phút) |
| YC-SEC-05 | Thấp | `NaN`/`Infinity` trong số lượng | Đã sửa |
| YC-SEC-06 | Thấp–TB | Phần trước `@` của email thành tên công khai | Đã sửa cho đăng ký mới |
| YC-SEC-07..12 | Thấp / thông tin | Phiên lưu không mã hóa, ảnh nháp trong bucket public, cảnh báo dependency dev, Auth v2 chưa kiểm, `user_id` công khai ở rating/bình luận, trạng thái migration trên v2 | Ghi nhận, việc cho chủ dự án |

AI: YoChef không tích hợp dịch vụ AI nào; không có bề mặt prompt injection. Chi tiết: `docs/security/YO_CHEF_SECURITY_AUDIT.md`.

## 4. Kết luận nghiên cứu

11 repo (Tandoor, Mealie, Grocy, KitchenOwl, RecipeSage, Bar Assistant, cooklang-rs, recipya, open-fridge, PantryPanic, sNAKr), đọc mã nguồn thật, ghim commit. Kết luận chính:
- Dự án lớn đặt phân quyền ở tầng ứng dụng; YoChef đặt ở database, chặt hơn **với điều kiện** RLS đúng. Hai repo Supabase nhỏ cho thấy đúng những lỗi YoChef đã tránh: vai trò là cột trên `profiles` mà người dùng sửa được, `search_path = public` trong hàm DEFINER.
- Kho tốt (Grocy) có **một đơn vị tồn kho** mỗi mặt hàng và **từ chối** thao tác bất khả; quy đổi khác chiều đo luôn cần dữ liệu theo từng nguyên liệu (Tandoor, RecipeSage); hệ số nên có một nguồn duy nhất cho server và client (Mealie). Ba điểm này đã áp dụng.
- Mẫu cho sau này: cây nguyên liệu để gợi ý món (Bar Assistant), cột tên đã chuẩn hóa (Mealie).

Chi tiết và link nguồn: `docs/research/github_cooking_apps_security_and_inventory.md`.

## 5. Cải thiện tủ lạnh

- Gộp khác hệ: báo lỗi rõ, không ghi đè. Trừ kho: chỉ trừ khi so được đơn vị.
- Sửa trong tủ: đổi đơn vị là quy đổi (500 g → ½ kg); không quy đổi được thì xóa số và báo.
- Trang công thức: "Tủ có 120 g, chưa so được với quả" thay vì "Đã có trong tủ".
- Quy đổi theo nguyên liệu qua hệ số đã xác minh (cơ chế có; dữ liệu cần editor nhập).
- Phân nhóm tủ lạnh theo cụm từ đầu tên, giữ dấu: sửa nhóm của 180/542 nguyên liệu.
- Catalog: 542 nguyên liệu nhất quán với công thức, nhưng phân mảnh biến thể, thiếu nhiều nguyên liệu phổ biến hiện nay, 55 cái không có đơn vị thường dùng. Chỉ đề xuất, không thêm dữ liệu.

Chi tiết: `docs/inventory/YO_CHEF_FRIDGE_DATA_AUDIT.md`.

## 6. Kết quả test

| Lệnh | Kết quả | Log |
|---|---|---|
| `npm run test:db` | 163/163 PASS | `docs/evidence/security_audit_2026-11-30/test_db.log` |
| `npm run check` | exit 0: mobile 234/234, admin 39/39, typecheck, lint | `docs/evidence/security_audit_2026-11-30/npm_check.log` |
| `npm audit` | root 0; mobile 28 moderate; admin 7 moderate (tooling) | `npm_audit_*.json` |
| Smoke live (`smoke:*`) | **Chưa chạy** (cần `.env`, chỉ chủ dự án) | — |

## 7. Rủi ro còn lại

1. v2 có thể đang chạy hai migration của nhánh này **không có** bản sửa, nếu chúng đã được đẩy.
2. Tự duyệt bình luận vẫn để lọt nội dung lách danh sách đen.
3. Hồ sơ cũ còn tên lấy từ email.
4. Cấu hình Auth trên Dashboard chưa kiểm.
5. Quy đổi theo nguyên liệu chưa có dữ liệu nên thực tế chưa dùng được cho tới khi editor xác minh hệ số.
6. Phân nhóm tủ lạnh vẫn là luật theo tên: nguyên liệu mới đặt tên lạ sẽ rơi vào "Đồ khô & Khác".

## 8. Bước tiếp theo đề xuất

1. Chủ dự án xem diff, thống nhất với tác giả nhánh `fix+update`, rồi commit theo `YO_CHEF_REMEDIATION_REPORT.md` §5.
2. `npm run db:list` → `test:db` → `db:push` (dry-run trước) → kiểm dữ liệu → `VALIDATE CONSTRAINT` → `smoke:auth`, `smoke:user`, `smoke:admin`, `db:advisors`.
3. Quyết định về tự duyệt bình luận; kiểm cấu hình Auth trên Dashboard.
4. Biên tập dữ liệu: thêm nguyên liệu còn thiếu, điền `common_units`, xác minh hệ số cho vài nguyên liệu dạng lỏng hay dùng (sữa, dầu ăn, nước mắm).
5. Sau đó mới cân nhắc schema: `ingredients.category`, `parent_ingredient_id`.
