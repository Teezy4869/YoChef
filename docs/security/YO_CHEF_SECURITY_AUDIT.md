# YoChef: báo cáo audit bảo mật

Ngày: 2026-11-30 · Nhánh: `fix+update` (`e75020e`, 18 commit sau `main` `37e3aba`) · Người thực hiện: Claude Code theo yêu cầu chủ dự án.

## 1. Phạm vi và phương pháp

**Baseline đã ghi lại trước khi sửa:**
- Repo gốc `D:\PTIT\Ung_dung\YoChef`. Lúc bắt đầu đang ở `main`, cây làm việc sạch, chỉ có 2 mục chưa theo dõi của chủ dự án (`.claude/`, `RUN_FOR_AGENT.md`), không bị đụng tới. Nhánh `fix+update` chỉ có trên remote; đã tạo nhánh local theo dõi `origin/fix+update` rồi chuyển sang (không reset, không clean, không commit, không push).
- `fix+update` so với `main`: đổi `app/` → `mobile/`, thêm tủ lạnh (`20261124155148_user_pantry.sql`), tự duyệt bình luận (`20261125045500_comments_keyword_moderation.sql`), xóa `docs/evidence` và `docs/reports` cũ.
- Test trước khi sửa: `npm run test:db` 142/142, `npm run check` xanh (mobile 192/192, admin 39/39, typecheck, lint). Log: `docs/evidence/security_audit_2026-11-30/baseline_*.log`.

**Đã đọc:** cả 18 migration, 3 Edge Function và `_shared`, client Supabase, auth, env của mobile và admin, toàn bộ tính năng tủ lạnh, `config.toml`, script smoke, lịch sử git (quét secret).
**Đã chạy:** `test:db` (PostgreSQL 17 trong PGlite), một script dò lỗi trên database PGlite mới (`probe_before_fix.log`), `npm audit` cho root, mobile, admin, quét secret trên file đang theo dõi và lịch sử mọi nhánh.
**Không làm được (không có quyền hoặc không được phép):** đọc cấu hình Auth/Storage thật trên project v2, chạy smoke live (cần `.env`, chỉ chủ dự án), xem migration nào đã lên v2 (`db:list` cần đăng nhập CLI). Mọi kết luận về v2 vì vậy là **chưa kiểm**.

## 2. Mô hình mối đe dọa

| Tác nhân | Có trong tay | Mục tiêu |
|---|---|---|
| Khách vãng lai (anon) | URL project + publishable key (công khai trong bundle) | Đọc nội dung chưa duyệt, dữ liệu riêng, ghi bất kỳ thứ gì |
| Người dùng đã đăng nhập | JWT của chính mình, gọi thẳng PostgREST/Storage/RPC (bỏ qua app) | Leo thang vai trò, đọc/sửa dữ liệu người khác, tự duyệt nội dung, phá dữ liệu |
| Người đăng spam | Nhiều bình luận, tránh danh sách từ | Đưa nội dung xấu lên công khai |
| Staff bị chiếm tài khoản | JWT editor/moderator | Lạm quyền ngoài phạm vi vai trò |

**Bề mặt tấn công:** PostgREST (bảng và RPC ở schema `public`), Storage (3 bucket), Auth (GoTrue), 3 Edge Function (`nutrition-search`, `youtube-search`, `youtube-refresh`), mobile app và admin web (chỉ là client, không giữ bí mật). Không có backend riêng: **RLS, grant và RPC là ranh giới tin cậy duy nhất.**

## 3. Tổng hợp phát hiện

| ID | Mức | Đối tượng | Tóm tắt | Trạng thái |
|---|---|---|---|---|
| YC-SEC-01 | Trung bình | `private.auto_moderate_comment` | Bình luận sạch được tự duyệt; danh sách từ là chặn theo danh sách đen nên lọt là công khai ngay | Giảm nhẹ (02–04); quyết định giữ hay bỏ thuộc chủ dự án |
| YC-SEC-02 | Trung bình | cùng trigger | Tác giả sửa một ký tự là gỡ được lệnh giữ (`pending`) của moderator | **Đã sửa** |
| YC-SEC-03 | Trung bình | `private.comment_needs_review` | Lách danh sách từ bằng Unicode NFD hoặc ký tự vô hình | **Đã sửa** (phần Unicode) |
| YC-SEC-04 | Thấp–TB | cùng trigger | Không giới hạn tần suất: 30 bình luận liên tiếp đều công khai | **Đã sửa** (giữ lại từ bình luận thứ 6 trong 10 phút) |
| YC-SEC-05 | Thấp | `user_pantry`, `shopping_list_items`, RPC tủ lạnh | `numeric` nhận `NaN`, `Infinity` | **Đã sửa** |
| YC-SEC-06 | Thấp–TB (riêng tư) | `private.handle_new_user` | Không nhập tên thì phần trước `@` của email thành tên công khai, anon đọc được | **Đã sửa** cho đăng ký mới; hồ sơ cũ cần chủ dự án xử lý |
| YC-SEC-07 | Thấp | `mobile/src/lib/supabase.ts` | Phiên đăng nhập lưu ở AsyncStorage, không mã hóa | Chưa sửa (cần thêm dependency) |
| YC-SEC-08 | Thấp | bucket `recipe-images` (public) | Ảnh bìa công thức nháp đọc được nếu đoán đúng đường dẫn | Chấp nhận, ghi nhận |
| YC-SEC-09 | Thấp | dependency dev/build | 28 (mobile) + 7 (admin) cảnh báo `moderate` qua `glob`, `minimatch` | Chưa sửa (bản sửa npm gợi ý là hạ cấp Expo) |
| YC-SEC-10 | Chưa kiểm | Auth của v2 | Xác nhận email, độ dài mật khẩu, chặn mật khẩu lộ, rate limit trên Dashboard chưa kiểm được | Cần chủ dự án |
| YC-SEC-11 | Thông tin | `ratings`, `comments` | `user_id` công khai, ghép được ai chấm/viết gì | Thiết kế, ghi nhận |
| YC-SEC-12 | Thông tin | migration `2026112*` | Không biết hai migration của nhánh này đã lên v2 chưa | Cần chủ dự án (`npm run db:list`) |

Không tìm thấy lỗi mức Nghiêm trọng hay Cao. Các vấn đề lịch sử mà đề bài nêu được kiểm lại ở §5.

## 4. Chi tiết

### YC-SEC-01. Tự duyệt bình luận theo danh sách đen (Trung bình)
- **Đối tượng:** `supabase/migrations/20261125045500_comments_keyword_moderation.sql` (trigger `z_auto_moderate_comment`).
- **Mô tả:** Phase 3 quy định mọi bình luận mới chờ duyệt (`SCHEMA_V2.md` §5.4). Commit `65cdf3b` đổi thành: bình luận không khớp danh sách từ được `approved` ngay. Danh sách đen luôn lách được (viết cách `l o n`, ký tự đồng dạng, `shopxyz . com`, `0 9 1 2 ...`).
- **Tấn công:** đăng `mua tai shopxyz . com nhe` hoặc `goi 0 9 1 2 3 4 5 6 7 8` → công khai ngay với anon.
- **Bằng chứng:** `probe_before_fix.log` C5, C6: cả hai `approved`.
- **Ảnh hưởng:** spam, lừa đảo, nội dung xúc phạm hiện công khai cho tới khi có người báo cáo hoặc moderator gỡ.
- **Khắc phục:** đây là quyết định sản phẩm của nhóm, nên tôi **không** đảo lại. Đã vá ba điểm có thể sửa chắc chắn (02, 03, 04). Lựa chọn còn lại cho chủ dự án: (a) giữ tự duyệt và dựa vào báo cáo vi phạm; (b) chỉ tự duyệt cho tài khoản đã có bình luận được duyệt trước đó; (c) quay về chờ duyệt toàn bộ.
- **Kiểm chứng:** test trong `supabase/tests/comments_moderation.test.mjs`.

### YC-SEC-02. Sửa nội dung gỡ được lệnh giữ của moderator (Trung bình, đã sửa)
- **Đối tượng:** `private.auto_moderate_comment()` (nhánh UPDATE).
- **Mô tả:** khi nội dung đổi, trigger chỉ chạy lại danh sách từ; không khớp là `approved`. Trigger không biết moderator đã quyết định.
- **Tấn công:** bình luận bị báo cáo, moderator chuyển `pending` để xem xét; tác giả thêm một dấu `!` → `approved`, công khai lại.
- **Bằng chứng:** `probe_before_fix.log` C9, C9b.
- **Sửa:** `20261130031647_comment_moderation_hardening.sql`: nếu `moderated_at` đã có giá trị thì mọi lần sửa đều về `pending`.
- **Kiểm chứng:** test "an author's edit cannot undo a moderator's hold" (PASS).

### YC-SEC-03. Lách danh sách từ bằng Unicode (Trung bình, đã sửa)
- **Mô tả:** mẫu `raw_word` so với `lower(content)` không chuẩn hóa. Văn bản NFD (một số bàn phím, macOS, dán từ nơi khác) hoặc chèn U+200B/U+00AD không khớp.
- **Bằng chứng:** `probe_before_fix.log` C3 (NFD) và C4 (zero-width): `approved`.
- **Sửa:** chuẩn hóa NFC và xóa ký tự định dạng vô hình trước khi so khớp.
- **Kiểm chứng:** test "holds profanity typed in NFD or split by invisible characters" (PASS).
- **Còn lại:** ký tự đồng dạng (Cyrillic, leetspeak), viết cách chữ: không sửa được bằng danh sách đen.

### YC-SEC-04. Không giới hạn tần suất bình luận tự duyệt (Thấp–Trung bình, đã sửa)
- **Bằng chứng:** `probe_before_fix.log` C10: 30 bình luận liên tiếp, anon thấy cả 30.
- **Sửa:** từ bình luận thứ 6 của cùng tác giả trong 10 phút, bình luận mới chờ duyệt (không chặn, chỉ giữ lại).
- **Kiểm chứng:** test "holds a burst" (PASS). Ngưỡng 5/10 phút là lựa chọn của tôi, chỉnh được trong migration.
- **Còn lại:** PostgREST không có rate limit theo người dùng; insert vào các bảng khác (danh sách mua sắm, tủ lạnh) vẫn không giới hạn, nhưng chỉ ảnh hưởng dữ liệu của chính người đó.

### YC-SEC-05. `NaN`/`Infinity` lọt qua kiểm số lượng (Thấp, đã sửa)
- **Đối tượng:** `user_pantry.quantity`, `shopping_list_items.quantity`, `add_or_merge_pantry_items`.
- **Mô tả:** kiểu `numeric` nhận `'NaN'` và `'Infinity'`; trong PostgreSQL NaN lớn hơn mọi số nên `quantity > 0` vẫn đúng.
- **Bằng chứng:** `probe_before_fix.log` P2, P3.
- **Ảnh hưởng:** chỉ dữ liệu của chính người đó, nhưng phá phép cộng/trừ tồn kho và hiển thị.
- **Sửa:** CHECK `quantity <= 1000000` (`NOT VALID`: áp cho mọi dòng mới hoặc bị sửa), RPC từ chối lượng không hữu hạn hoặc quá lớn, hàm quy đổi trả NULL.
- **Kiểm chứng:** test "rejects NaN, Infinity and absurd amounts on the table and in the RPC" (PASS).

### YC-SEC-06. Email lộ qua tên hiển thị mặc định (Thấp–Trung bình, riêng tư, đã sửa cho đăng ký mới)
- **Đối tượng:** `private.handle_new_user()` (`20261108130100_identity_rbac.sql`), `profiles` (anon đọc `display_name`).
- **Mô tả:** tên hiển thị khi đăng ký là tùy chọn; để trống thì hàm lấy phần trước `@` của email. Với email trường dạng `<tên>.<mã sinh viên>@...`, tên công khai lộ cả tên và mã sinh viên, và gần như cả địa chỉ email.
- **Tấn công:** `GET /rest/v1/profiles?select=id,display_name` bằng publishable key, không cần đăng nhập, liệt kê được mọi người dùng.
- **Bằng chứng:** `probe_before_fix.log` P1 (email thử nghiệm giả).
- **Sửa:** `20261130031658_signup_name_without_email.sql`: tên chỉ lấy từ metadata, không có thì NULL (app đã hiện "Người dùng YoChef"). Cập nhật `SCHEMA_V2.md` §4.1 và 2 test cũ.
- **Còn lại:** hồ sơ đã tạo trước đó vẫn giữ tên lấy từ email. Migration không sửa dữ liệu (AGENTS.md cấm import dữ liệu qua migration). Lệnh đề xuất cho chủ dự án ở báo cáo khắc phục.

### YC-SEC-07. Phiên đăng nhập trong AsyncStorage (Thấp, chưa sửa)
- `createClient(..., { auth: { storage: AsyncStorage } })`. AsyncStorage không mã hóa; trên máy root hoặc qua bản sao lưu, refresh token đọc được. Đây là cấu hình Supabase khuyến nghị mặc định cho React Native; muốn mã hóa thì cần `expo-secure-store` (kèm mã hóa cho giá trị lớn hơn 2 KB). Không tự thêm dependency.

### YC-SEC-08. Ảnh bìa nháp trong bucket public (Thấp)
- `recipe-images` là bucket public: URL công khai bỏ qua RLS. Ảnh của công thức `draft`/`staged` đọc được nếu biết `<slug>/cover-<millis>.<ext>`. Slug của bản nháp không lộ cho anon, nên phải đoán. Ghi nhận; nếu muốn chặt thì dùng bucket private và signed URL.

### YC-SEC-09. Cảnh báo dependency (Thấp)
- `npm audit` (`docs/evidence/security_audit_2026-11-30/npm_audit_*.json`): root 0; mobile 28 moderate; admin 7 moderate. Gốc là [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) (`glob`) và [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) (`minimatch`), qua jest, jest-expo, `@expo/cli`, typescript-eslint: công cụ build/test, không vào bundle app. Bản sửa npm đề xuất cho mobile là `expo@52.0.49` (hạ từ SDK 58, đổi kiến trúc), nên không áp dụng. Admin có bản sửa `typescript-eslint@8.74.0` (dev); nâng khi chủ dự án đồng ý.

### YC-SEC-10. Cấu hình Auth của v2 chưa kiểm (chưa kiểm)
- `supabase/config.toml` chỉ là cấu hình local: `enable_confirmations = false`, `minimum_password_length = 6`, `secure_password_change = false`. App ép tối thiểu 8 ký tự **ở client**, ai gọi thẳng `/auth/v1/signup` thì không qua kiểm đó. Cần chủ dự án xem trên Dashboard (Auth → Providers → Email, Password strength, Rate limits).

### YC-SEC-11, YC-SEC-12
- `ratings` và `comments` công khai `user_id`: ghép được với `profiles` để biết một người đã chấm và bình luận gì. Đúng thiết kế (bình luận cần tên tác giả), nhưng nên biết khi nói về quyền riêng tư.
- Không biết hai migration `20261124155148`, `20261125045500` của nhánh này đã lên v2 chưa. Nếu đã lên, v2 đang có YC-SEC-02..05 cho tới khi đẩy migration sửa.

## 5. Kiểm lại các vấn đề lịch sử và các kiểm soát đang đúng

| Vấn đề lịch sử | Hiện trạng trên `fix+update` | Bằng chứng |
|---|---|---|
| Người dùng tự nâng vai trò | Không thể: `profiles` không có cột vai trò; `user_roles` không client nào ghi; `manage_user_role` chỉ super_admin; giữ super_admin cuối | test `0002 users cannot grant themselves a role`, `4.1 ...`, `security_audit: a user cannot grant themselves a role` |
| Bình luận: quyền sở hữu và duyệt | Client không có quyền trên `status`, `user_id` cố định; **riêng việc tự duyệt** là thiết kế mới (YC-SEC-01) | `3.4 a client can neither choose nor change the status`, `security_audit: protected columns cannot be written` |
| Ảnh nấu ăn: duyệt và thay ảnh | Không có policy UPDATE trên file → không ghi đè, không di chuyển; không xóa file khi còn dòng; đường dẫn cố định | `3.5 nobody overwrites a file...` |
| Truy cập nội dung bị từ chối/chưa duyệt | Anon chỉ thấy `approved` của công thức `published`; tác giả không thấy bài bị từ chối; file đi theo trạng thái dòng | `3.4`, `3.5`, `3.6` |
| RLS yếu | RLS bật trên mọi bảng `public`; anon không có quyền ghi nào; mọi hàm DEFINER có `search_path = ''`; không có `is_admin()` | `global security invariants` |
| Hàm đặc quyền | Mọi hàm DEFINER ở `public` từ chối anon; mọi RPC staff/service từ chối người dùng thường (trừ `get_my_profile`, `get_verified_unit_conversions`, chỉ trả dữ liệu của chính người gọi hoặc dữ liệu công khai) | `security_audit: privileged functions` (quét tự động) |
| Tủ lạnh: A đọc/sửa của B | RLS theo `user_id = auth.uid()`; RPC dùng `auth.uid()`, không nhận `user_id` | `pantry: isolates users via RLS`, `another user's RPC calls never touch the owner's stock` |
| Khóa đặc quyền trong client | Không có. Mobile và admin từ chối `sb_secret_` và JWT khác vai trò `anon` khi khởi động; `.env.example` chỉ có placeholder | `mobile/src/lib/env.ts`, `env.test.ts` |
| Secret trong git | Không có `.env` nào từng được commit; quét mẫu `sb_secret_`, JWT, `AIza`, `sbp_` trên mọi nhánh chỉ thấy giá trị giả trong test (`sb_secret_x`) | §1 |
| Edge Function | Kiểm vai trò bằng JWT của người gọi (`auth.getUser()` + `user_roles` dưới RLS), fail-closed; khóa nhà cung cấp chỉ ở secret của function; `youtube-refresh` dùng secret ≥ 32 ký tự so sánh thời gian hằng; lỗi lạ không trả nội dung | `_shared/auth.ts`, `_shared/http.ts`, test admin |

## 6. Tích hợp AI

YoChef **không tích hợp Claude, Gemini, OpenAI hay dịch vụ AI nào** (đã tìm trong mã và dependency). Chỉ có `openai_api_key = "env(OPENAI_API_KEY)"` trong `config.toml`, là tính năng của Supabase Studio chạy local, không phải của app. Không có bề mặt prompt injection để audit. Các thay đổi do Claude Code tạo trong lần này đã qua cùng bộ test; một lỗi của chính tôi (dùng phần đầu email thật làm ví dụ trong comment và log) đã được phát hiện và thay bằng ví dụ giả trước khi kết thúc.

## 7. Báo cáo test bảo mật

Lần chạy cuối: `npm run test:db` 163/163, `npm run check` exit 0 (mobile 234/234, admin 39/39). Log: `docs/evidence/security_audit_2026-11-30/test_db.log`, `npm_check.log`.

| Test (file) | Kỳ vọng | Thực tế | Kết quả |
|---|---|---|---|
| Anon không gọi được hàm DEFINER nào (`security_audit`) | mọi lời gọi `42501` | `42501` cho mọi hàm (≥ 20 hàm) | PASS |
| Người dùng thường bị mọi RPC staff/service từ chối (`security_audit`) | `42501` | `42501` | PASS |
| Không hàm `private` nào cho anon thực thi; hàm vai trò trả `false` cho người thường | rỗng / false | rỗng / false | PASS |
| Tự cấp vai trò qua bảng hoặc RPC (`security_audit`) | từ chối; `profiles` không có cột role/admin | từ chối | PASS |
| Ghi cột được bảo vệ: `status`, `moderated_by`, `user_id`, ảnh tự `approved`, dòng tủ lạnh cho người khác | `42501` | `42501` | PASS |
| A sửa/xóa tủ lạnh, danh sách, hồ sơ của B | 0 dòng; tồn kho B không đổi | 0 dòng; không đổi | PASS |
| Anon đọc hồ sơ: chỉ trường công khai, không email | `['Alice', null]`; `bio` và `user_pantry` bị từ chối | đúng | PASS |
| Lách từ cấm bằng NFD / zero-width / soft hyphen (`comments_moderation`) | `pending` | `pending` | PASS |
| Tác giả sửa bình luận đang bị moderator giữ | vẫn `pending`, anon không thấy | đúng | PASS |
| Đăng dồn 7 bình luận | 5 `approved`, 2 `pending`; người khác không bị ảnh hưởng | đúng | PASS |
| Quyết định từ chối của moderator được giữ | `rejected` | `rejected` | PASS |
| `NaN`, `Infinity`, 1 000 001 vào tủ lạnh / danh sách / RPC (`pantry`) | `23514` / `22023`; NULL vẫn được ở danh sách | đúng | PASS |
| Id nguyên liệu không tồn tại, không phải UUID, đơn vị rỗng | `23503`, `22P02`, `22023` | đúng | PASS |
| Gộp khác hệ đơn vị | `22023`, tồn kho và món đi chợ giữ nguyên | đúng | PASS |
| Trừ kho không đơn vị / khác hệ / NaN | tồn kho không đổi | không đổi | PASS |
| `get_verified_unit_conversions` | chỉ dòng đã xác minh của nguyên liệu, không có `verified_by`; anon bị từ chối | đúng | PASS |
| Đăng ký không có tên (`phase0`) | `display_name` NULL | NULL | PASS |
| Phiên hết hạn / token sai chữ ký / token rác | 401 | **chưa chạy**: PGlite không có GoTrue/PostgREST. Đã thêm 2 check chỉ-đọc vào `scripts/live_auth_smoke.mjs` | CHƯA CHẠY |
| Đăng xuất thu hồi refresh token | 4xx | đã có trong `smoke:auth`, **chưa chạy lại lần này** | CHƯA CHẠY |
| Storage: MIME/kích thước do server Storage kiểm | từ chối | không mô phỏng được ở PGlite (chỉ kiểm cấu hình bucket) | CHƯA CHẠY |

Các test cũ về leo thang vai trò, chéo người dùng, Storage và nội dung bị từ chối (phase0–4) vẫn chạy và đều PASS trong lần chạy cuối.

## 8. Rủi ro còn lại

1. Tự duyệt bình luận (YC-SEC-01) vẫn để lọt nội dung lách danh sách đen.
2. Trạng thái thật của v2 chưa kiểm: migration nào đã lên, cấu hình Auth, bucket, advisor.
3. Hồ sơ cũ còn tên lấy từ email (YC-SEC-06).
4. Phiên lưu không mã hóa trên thiết bị (YC-SEC-07).
5. Không có rate limit theo người dùng ở tầng API cho các bảng khác ngoài bình luận.
