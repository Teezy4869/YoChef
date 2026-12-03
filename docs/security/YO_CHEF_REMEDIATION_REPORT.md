# YoChef: báo cáo khắc phục

Ngày: 2026-11-30 · Nhánh: `fix+update` · **Chưa commit, chưa push, chưa chạy gì trên v2.** Mọi thay đổi nằm trong cây làm việc local.

## 1. Lỗ hổng và lỗi đã sửa (trong repo)

| ID | Sửa ở | Kiểm chứng |
|---|---|---|
| YC-SEC-02 Tác giả gỡ được lệnh giữ của moderator | `20261130031647_comment_moderation_hardening.sql` | `comments_moderation.test.mjs` "an author's edit cannot undo a moderator's hold" |
| YC-SEC-03 Lách từ cấm bằng NFD / ký tự vô hình | cùng migration | "holds profanity typed in NFD or split by invisible characters" |
| YC-SEC-04 Spam dồn dập được tự duyệt | cùng migration | "holds a burst: from the 6th comment within 10 minutes" |
| YC-SEC-05 `NaN`/`Infinity` trong số lượng | `20261130031652_pantry_quantity_integrity.sql` | `pantry.test.mjs` "rejects NaN, Infinity and absurd amounts..." |
| YC-SEC-06 Email lộ qua tên mặc định (đăng ký mới) | `20261130031658_signup_name_without_email.sql` | `phase0.test.mjs`, `security_audit.test.mjs` "privacy" |
| YC-INV-01 Gộp khác hệ đơn vị ghi đè tồn kho | `20261130031652_...` + thông báo lỗi ở `pantryApi.ts` | "never overwrites stock with an amount in an incompatible unit..." |
| YC-INV-02 Trừ kho không đơn vị xóa sạch tồn kho | `20261130031652_...` | "a deduction without a unit, or in an incompatible unit, leaves the stock unchanged" |
| YC-INV-03 Đổi đơn vị trong form sửa = đổi nhãn (500 g → 500 kg) | `PantryTab.tsx` | `pantry.test.tsx` "pantry editor unit conversion" (4 test) |
| YC-INV-04 Báo "Đã có trong tủ" khi không so được đơn vị; trừ kho điền sẵn số đoán | `pantryApi.ts`, `IngredientRows.tsx`, `DeductPantryModal.tsx` | "says the stock cannot be compared instead of claiming it is enough" |
| YC-INV-05 Bảng quy đổi nhân bản, không chuẩn hóa NFC | `mobile/src/features/pantry/units.ts`, `20261130031652_...` | `units.test.ts`, `pantry_units.test.mjs` (SQL và TS cho cùng kết quả trên mọi cặp đơn vị) |
| YC-INV-06 Không có quy đổi theo từng nguyên liệu | `20261130031704_verified_unit_conversions.sql`, `units.ts`, `PantryTab.tsx` | `pantry.test.mjs` "get_verified_unit_conversions", `pantry.test.tsx` "uses a verified per-ingredient factor" |
| YC-INV-07 Phân nhóm tủ lạnh sai 180/542 nguyên liệu | `pantryApi.ts` (`classifyIngredientGroup`) | `units.test.ts` (25 tên thật), `docs/evidence/security_audit_2026-11-30/pantry_group_moves.json` |

Chi tiết từng lỗi: `YO_CHEF_SECURITY_AUDIT.md` và `docs/inventory/YO_CHEF_FRIDGE_DATA_AUDIT.md`.

## 2. File đã đổi

**Migration mới** (mỗi file độc lập, không phụ thuộc chéo, mỗi file một commit):
- `supabase/migrations/20261130031647_comment_moderation_hardening.sql`: thay 2 hàm `private.comment_needs_review`, `private.auto_moderate_comment`.
- `supabase/migrations/20261130031652_pantry_quantity_integrity.sql`: thêm 2 CHECK (`NOT VALID`), thay `convert_pantry_qty`, `add_or_merge_pantry_items`, `deduct_pantry_ingredients` (giữ chữ ký, grant, INVOKER).
- `supabase/migrations/20261130031658_signup_name_without_email.sql`: thay `private.handle_new_user`.
- `supabase/migrations/20261130031704_verified_unit_conversions.sql`: thêm `public.get_verified_unit_conversions(uuid[])` (DEFINER, `search_path = ''`, chỉ `authenticated`).

Không migration nào xóa bảng, cột hay dữ liệu, sửa dòng có sẵn, hay đổi RLS/grant của bảng có sẵn.

**Mã app:**
- `mobile/src/features/pantry/units.ts` (mới): bảng đơn vị chuẩn và `convertQuantity()`.
- `mobile/src/features/pantry/pantryApi.ts`: phân nhóm theo danh từ đầu, `convertPantryQty` dùng `units.ts`, trạng thái `unverified`, `fetchUnitConversions`, thông báo lỗi gộp khác hệ.
- `mobile/src/features/pantry/PantryTab.tsx`: form sửa quy đổi khi đổi đơn vị, lấy hệ số đã xác minh.
- `mobile/src/features/pantry/DeductPantryModal.tsx`: không điền sẵn số đoán khi đơn vị không so được.
- `mobile/src/features/recipes/IngredientRows.tsx`: nhãn "Tủ có …, chưa so được với …".

**Test:** `supabase/tests/security_audit.test.mjs` (mới), `supabase/tests/pantry_units.test.mjs` (mới), `supabase/tests/pantry.test.mjs`, `supabase/tests/comments_moderation.test.mjs`, `supabase/tests/phase0.test.mjs` (2 kỳ vọng cũ về tên lấy từ email), `mobile/__tests__/units.test.ts` (mới), `mobile/__tests__/pantry.test.tsx`, `mobile/__tests__/helpers/fakeSupabase.ts` (fake RPC theo hành vi server mới).

**Script:** `scripts/live_auth_smoke.mjs`: thêm 2 check chỉ-đọc (token sửa chữ ký, token rác phải nhận 401). Chưa chạy.

**Tài liệu:** `docs/database/SCHEMA_V2.md` (§4.1, §5.4, §5.8), 5 báo cáo, bằng chứng ở `docs/evidence/security_audit_2026-11-30/`.

## 3. Test đã chạy

| Lệnh | Trước khi sửa | Sau khi sửa |
|---|---|---|
| `npm run test:db` | 142/142 | **163/163** (21 test mới) |
| `npm run check` (typecheck + lint + test) | exit 0; mobile 192/192, admin 39/39 | **exit 0; mobile 234/234, admin 39/39** |
| `npm audit` (root / mobile / admin) | 0 / 28 moderate / 7 moderate | không đổi dependency |

Không chạy: mọi lệnh `smoke:*`, `db:*` (cần `.env` và quyền của chủ dự án).

Một lần chạy giữa chừng có 3 test hỏng, cả 3 là **kỳ vọng cũ** chứ không phải lỗi mới: 2 test giả định tên lấy từ email (đã cập nhật theo YC-SEC-06), 1 test cho một người đăng 13 bình luận liên tiếp nên bị luật chống dồn dập giữ lại đúng thiết kế (đổi sang người dùng riêng).

## 4. Hoàn tác (nếu cần)

Supabase không có migration "down". Muốn bỏ một bản sửa thì tạo migration mới với nội dung:
- **20261130031647:** chạy lại hai `create or replace function` của `private.comment_needs_review` và `private.auto_moderate_comment` từ `20261125045500_comments_keyword_moderation.sql`.
- **20261130031652:** `alter table public.user_pantry drop constraint user_pantry_quantity_finite;` `alter table public.shopping_list_items drop constraint shopping_list_items_quantity_finite;` rồi chạy lại 3 hàm từ `20261124155148_user_pantry.sql`. (Làm vậy là đưa lại lỗi ghi đè tồn kho.)
- **20261130031658:** chạy lại `private.handle_new_user` từ `20261108130100_identity_rbac.sql`.
- **20261130031704:** `drop function public.get_verified_unit_conversions(uuid[]);` App vẫn chạy: lỗi khi lấy hệ số được bỏ qua, chỉ còn quy đổi đơn vị chuẩn.

## 5. Việc chỉ chủ dự án làm được

Theo AGENTS.md, các bước dưới cần chủ dự án duyệt hoặc tự chạy. Thứ tự đề xuất:

1. **Xem lại và commit.** Đề xuất mỗi migration một commit, cộng một commit cho mã app + test, một cho tài liệu. Nhánh `fix+update` là nhánh của thành viên khác (`Mai Huu Son`): thống nhất với họ trước khi commit lên đó, hoặc tách nhánh `phase-5/<bước>` theo quy ước repo.
2. **Biết v2 đang có gì:** `npm run db:list`. Nếu `20261124155148` và `20261125045500` đã lên v2 thì v2 đang có YC-SEC-02..05 và YC-INV-01..02.
3. **Đẩy migration:** `npm run test:db` xanh, rồi `npm run db:push` (dry-run trước). Không có migration nào sửa dữ liệu sẵn có.
4. **Sau khi đẩy:**
   - Kiểm dữ liệu cũ (chỉ đọc):
     ```sql
     select count(*) from public.user_pantry where not (quantity <= 1000000);
     select count(*) from public.shopping_list_items where quantity is not null and not (quantity <= 1000000);
     ```
     Nếu cả hai bằng 0: `alter table public.user_pantry validate constraint user_pantry_quantity_finite;` và tương tự cho `shopping_list_items_quantity_finite`.
   - Hồ sơ cũ có tên lấy từ email (chỉ đọc trước):
     ```sql
     select count(*) from public.profiles p join auth.users u on u.id = p.id
     where p.display_name = left(btrim(split_part(coalesce(u.email, ''), '@', 1)), 50);
     ```
     Đặt các tên này về NULL là **ghi dữ liệu người dùng**: tự quyết, có thể báo trước cho người dùng. Một số người có thể đã cố ý đặt tên trùng phần đầu email.
   - `npm run smoke:auth`, `smoke:user`, `smoke:admin`, `db:advisors`. Advisor sẽ báo `get_verified_unit_conversions` là DEFINER cho `authenticated` thực thi: chấp nhận như `get_my_profile`, hàm chỉ trả dữ liệu đã xác minh, không trả `verified_by`.
5. **Dashboard Auth (YC-SEC-10):** bật xác nhận email, đặt độ dài mật khẩu tối thiểu ≥ 8 cho khớp app, bật chặn mật khẩu đã lộ nếu gói dịch vụ có, xem lại rate limit.
6. **Quyết định về tự duyệt bình luận (YC-SEC-01):** giữ, giới hạn cho tài khoản đã có bình luận được duyệt, hay quay về chờ duyệt toàn bộ.
7. **Môi trường local sau khi đổi tên thư mục:** nhánh này dùng `mobile/` thay cho `app/`. `app/.env` cũ vẫn ở máy, chưa có `mobile/.env`. Tự sao chép file (tôi không đọc hay chép file `.env`).
8. **Hệ số quy đổi:** muốn quy đổi "1 thìa canh sữa → g" thì editor phải nhập và **xác minh** quy đổi cho nguyên liệu đó ở trang Dinh dưỡng của admin (có nguồn và cách đo). Hiện chưa có dòng nào như vậy trong migration; v2 chưa kiểm.
