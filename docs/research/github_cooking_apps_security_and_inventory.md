# Nghiên cứu GitHub: bảo mật, nguyên liệu và tủ lạnh ở các ứng dụng nấu ăn mã nguồn mở

Ngày: 2026-11-30 · Nhánh YoChef được đối chiếu: `fix+update` (`e75020e`).

## 1. Phương pháp

- **Chọn repo:** tìm bằng GitHub REST API (`/search/repositories`, các truy vấn `pantry supabase`, `recipe supabase rls`, `fridge supabase`, `meal planner supabase`) cộng với các dự án nấu ăn và quản lý kho mã nguồn mở đã biết. Chỉ giữ repo có mã backend hoặc database thật, có xác thực và dữ liệu người dùng, hoặc có mô hình đơn vị/kho. Không chọn repo chỉ vì tên có chữ "recipe".
- **Đọc mã nguồn thật:** lấy cây file bằng `/git/trees/<branch>?recursive=1`, rồi tải từng file qua `raw.githubusercontent.com` vào thư mục tạm của phiên. Mọi nhận định bên dưới dựa trên các file đã đọc, có dẫn số dòng khi cần. Không chạy mã của các repo này.
- **Ghim phiên bản:** commit SHA lấy bằng `git ls-remote` ngay sau khi tải. File được tải trước đó vài phút từ đầu nhánh, nên có khả năng nhỏ là nhánh đã đổi giữa hai thời điểm.
- **Giới hạn:** API không đăng nhập (60 lượt/giờ), không dùng code search của GitHub (cần đăng nhập). Mỗi repo chỉ đọc vài file cốt lõi, nên "không thấy X" chỉ có nghĩa là không thấy trong các file đã đọc. Ba repo dùng Supabase đều nhỏ (≤ 6 sao), là ví dụ mẫu thiết kế, không phải dự án đã kiểm chứng rộng rãi. Các điểm yếu ghi ở đây là **suy ra từ đọc mã tĩnh**, chưa khai thác thử.
- **Giấy phép:** không sao chép mã. GitHub báo Tandoor và RecipeSage là `NOASSERTION`, PantryPanic không có giấy phép: phải đọc `LICENSE` trước khi dùng lại bất kỳ đoạn nào.

## 2. Các repo đã nghiên cứu

| # | Repo | Commit | Ngôn ngữ / stack | Giấy phép (GitHub API) | ★ |
|---|---|---|---|---|---|
| 1 | [TandoorRecipes/recipes](https://github.com/TandoorRecipes/recipes) | `b6f8e583154f` | Django, DRF, Vue | NOASSERTION | 8 755 |
| 2 | [mealie-recipes/mealie](https://github.com/mealie-recipes/mealie) | `d06ec168b745` | FastAPI, SQLAlchemy, Nuxt | AGPL-3.0 | 14 049 |
| 3 | [grocy/grocy](https://github.com/grocy/grocy) | `5ad2039f89f8` | PHP (Slim), SQLite | MIT | 9 721 |
| 4 | [TomBursch/kitchenowl](https://github.com/TomBursch/kitchenowl) | `fce44b6e7200` | Flutter, Flask, SQLAlchemy | AGPL-3.0 | 3 901 |
| 5 | [julianpoy/RecipeSage](https://github.com/julianpoy/RecipeSage) | `fbfb5cbfaeff` | Angular/Ionic, Express, tRPC, Prisma | NOASSERTION | 1 019 |
| 6 | [karlomikus/bar-assistant](https://github.com/karlomikus/bar-assistant) | `845c4373582d` | Laravel (PHP) | MIT | 1 120 |
| 7 | [cooklang/cooklang-rs](https://github.com/cooklang/cooklang-rs) | `5ced4a9d552b` | Rust | MIT | 127 |
| 8 | [reaper47/recipya](https://github.com/reaper47/recipya) | `f8d13a0e9627` | Go, HTMX, SQLite | GPL-3.0 | 413 |
| 9 | [opivankristovi/open-fridge](https://github.com/opivankristovi/open-fridge) | `1fee29e9ac4e` | Expo/React Native, Supabase | GPL-3.0 | 1 |
| 10 | [ayahassaad/PantryPanic](https://github.com/ayahassaad/PantryPanic) | `a8bcf9d266bd` | Next.js, Expo, Supabase, Claude API | không có | 2 |
| 11 | [sakialabs/sNAKr](https://github.com/sakialabs/sNAKr) | `218c62bfb7fe` | FastAPI, Supabase | MIT | 1 |

## 3. Phát hiện theo repo

### 3.1 Tandoor Recipes
File: [`cookbook/helper/unit_conversion_helper.py`](https://github.com/TandoorRecipes/recipes/blob/b6f8e583154f/cookbook/helper/unit_conversion_helper.py), [`cookbook/models.py`](https://github.com/TandoorRecipes/recipes/blob/b6f8e583154f/cookbook/models.py) (`Unit` dòng 745, `UnitConversion` dòng 912), [`cookbook/helper/permission_helper.py`](https://github.com/TandoorRecipes/recipes/blob/b6f8e583154f/cookbook/helper/permission_helper.py), [`cookbook/helper/scope_middleware.py`](https://github.com/TandoorRecipes/recipes/blob/b6f8e583154f/cookbook/helper/scope_middleware.py).
- **Phân quyền:** đa tenant theo `Space`. `django_scopes` (`ScopedManager(space='space')`) lọc mọi truy vấn theo space đang hoạt động; lớp quyền DRF `CustomIsOwner`, `CustomIsSpaceOwner`, `CustomIsShared`, `CustomIsHousehold`, `CustomIsGuest/User/Admin`; vai trò là group trên `UserSpace`. Link chia sẻ có giới hạn số lần truy cập.
- **Đơn vị:** `Unit` có `base_unit` (chuỗi trỏ tới đơn vị chuẩn: g, ml, tbsp...). `UnitConversion` lưu `base_amount base_unit = converted_amount converted_unit`, có `food` tùy chọn (NULL = áp dụng chung), unique theo `(space, base_unit, converted_unit, food)`. Bộ chuyển đổi chỉ đổi trong cùng hệ (weight/volume), khác hệ thì ném `ConversionException`; quy đổi tùy chỉnh đi theo BFS nhiều bước (nhúm → tsp → g). Bảng chuẩn theo đơn vị Mỹ (tbsp = 1/67,628 l ≈ 14,79 ml).
- **Điểm yếu:** phân quyền nằm ở tầng ứng dụng; `scope_middleware` tắt scope cho link chia sẻ và `/admin`. Một view quên lớp quyền hoặc chạy trong `scopes_disabled()` là thành IDOR. Đơn vị nhân bản theo từng space.

### 3.2 Mealie
File: [`.semgrep/authz.yml`](https://github.com/mealie-recipes/mealie/blob/d06ec168b745/.semgrep/authz.yml), [`mealie/db/models/recipe/ingredient.py`](https://github.com/mealie-recipes/mealie/blob/d06ec168b745/mealie/db/models/recipe/ingredient.py), [`dev/code-generation/unit_systems.py`](https://github.com/mealie-recipes/mealie/blob/d06ec168b745/dev/code-generation/unit_systems.py), [migration chuẩn hóa đơn vị](https://github.com/mealie-recipes/mealie/blob/d06ec168b745/mealie/alembic/versions/2026-02-21-17.59.01_a39c7f1826e3_add_unit_standardization_fields.py).
- **Xác thực:** nhiều provider (mật khẩu, LDAP, OpenID, reverse proxy) trong `mealie/core/security/providers/`.
- **Phân quyền được lint ép buộc:** Semgrep cấm kiểm cờ `can_manage...` trong handler, bắt khai báo `dependencies=[require(Perm.X)]` trên route, và bắt dùng `forbidden()`/`not_found()`: "404 khi người gọi không thấy tài nguyên, 403 khi thấy nhưng không được sửa". Có test bảng quyền theo route.
- **Đơn vị:** `IngredientUnitModel` có tên, số nhiều, viết tắt, các cột `*_normalized` có index (khử trùng lặp, tìm kiếm), `standard_quantity` + `standard_unit` (migration điền bằng cách khớp tên với file seed các ngôn ngữ). Bảng hệ đơn vị sinh từ Pint lúc build rồi xuất sang TypeScript, để client **không nhân bản hệ số**; tài liệu trong file ghi rõ không đổi khác chiều đo.
- **Kho:** bảng `households_to_ingredient_foods` (thực phẩm hộ gia đình đang có), không có số lượng.

### 3.3 Grocy
File: [`services/StockService.php`](https://github.com/grocy/grocy/blob/5ad2039f89f8/services/StockService.php), [`middleware/Auth/BaseAuthMiddleware.php`](https://github.com/grocy/grocy/blob/5ad2039f89f8/middleware/Auth/BaseAuthMiddleware.php).
- **Xác thực:** middleware theo phiên, API key, LDAP, reverse proxy; quyền theo danh sách permission.
- **Kho:** mỗi sản phẩm có **một đơn vị tồn kho** (`qu_id_stock`) cùng đơn vị mua/dùng/giá, và bảng `quantity_unit_conversions` theo sản phẩm hoặc dùng chung (bảng cache đã giải sẵn `cache__quantity_unit_conversions_resolved`). `AddProduct` báo lỗi khi lượng ≤ 0 (dòng 120); `ConsumeProduct` báo lỗi khi lượng vượt tồn kho (dòng 420), không tự cắt hay xóa.
- **Điểm yếu:** `MergeProducts` ghép số id vào chuỗi SQL (dòng 1717); chỉ an toàn vì tham số có kiểu `int` (dòng 1685). Ứng dụng tự host cho một hộ, không có cách ly đa người dùng.

### 3.4 KitchenOwl
File: [`backend/app/helpers/authorize_household.py`](https://github.com/TomBursch/kitchenowl/blob/fce44b6e7200/backend/app/helpers/authorize_household.py), [`backend/app/helpers/db_model_authorize_mixin.py`](https://github.com/TomBursch/kitchenowl/blob/fce44b6e7200/backend/app/helpers/db_model_authorize_mixin.py), [`backend/app/models/item.py`](https://github.com/TomBursch/kitchenowl/blob/fce44b6e7200/backend/app/models/item.py).
- **Phân quyền:** decorator `@authorize_household(RequiredRights.MEMBER | ADMIN | ADMIN_OR_SELF)` kiểm `HouseholdMember`; dùng sai (thiếu `household_id`) thì ném lỗi, tức là fail-closed. Mixin `checkAuthorized()` cho model.
- **Số lượng:** chuỗi tự do `description`, gộp bằng `description_merger` (dòng 138, 153). Không có đơn vị có cấu trúc nên không quy đổi hay kiểm hợp lệ được.
- **Điểm yếu:** `current_user.admin` (admin máy chủ) bỏ qua mọi kiểm hộ gia đình.

### 3.5 RecipeSage
File: [`packages/util/shared/src/measurementConversion/conversions.ts`](https://github.com/julianpoy/RecipeSage/blob/fbfb5cbfaeff/packages/util/shared/src/measurementConversion/conversions.ts), [`ingredientDensities.ts`](https://github.com/julianpoy/RecipeSage/blob/fbfb5cbfaeff/packages/util/shared/src/measurementConversion/ingredientDensities.ts), [`measurement-converter.page.ts`](https://github.com/julianpoy/RecipeSage/blob/fbfb5cbfaeff/packages/frontend/src/app/pages/tools/measurement-converter/measurement-converter.page.ts), [`authenticationEnforcement.ts`](https://github.com/julianpoy/RecipeSage/blob/fbfb5cbfaeff/packages/express/src/authenticationEnforcement.ts).
- **Xác thực:** mỗi route khai `AuthenticationEnforcement` (`Required` / `Optional` / `None`).
- **Quy đổi:** đơn vị thể tích Mỹ (cup 236,588 ml, tbsp 14,787 ml, tsp 4,929 ml). Mật độ lưu theo nguyên liệu dưới dạng "gam trên một thể tích tham chiếu" (sữa 249 g/cup, nước 237 g/cup, dầu thực vật 198 g/cup). `volumeToWeight` bắt buộc có `gramsPerMl`; giao diện trả chuỗi rỗng khi không có mật độ.
- **Điểm yếu:** file mật độ không ghi nguồn cho từng giá trị; không truy vết được.

### 3.6 Bar Assistant
File: [`app/Policies/BarPolicy.php`](https://github.com/karlomikus/bar-assistant/blob/845c4373582d/app/Policies/BarPolicy.php), [`app/Http/Controllers/MemberInventoryController.php`](https://github.com/karlomikus/bar-assistant/blob/845c4373582d/app/Http/Controllers/MemberInventoryController.php), [`app/Infrastructure/EloquentShelfCocktailQueryRepository.php`](https://github.com/karlomikus/bar-assistant/blob/845c4373582d/app/Infrastructure/EloquentShelfCocktailQueryRepository.php).
- **Phân quyền:** Laravel Policy (`show` cần là thành viên, `edit`/`delete` cần là chủ); controller dùng `ownedBarMembership()` trả 403/404.
- **Kho ("shelf"):** danh sách id nguyên liệu, chỉ có/không, giống `match_recipes_from_pantry` của YoChef. Truy vấn "làm được món gì" tính cả **nguyên liệu thay thế** và **nguyên liệu con** (`parent_ingredient_id`, dòng 30–44), dùng mệnh đề `IN` có binding tham số.

### 3.7 cooklang-rs
File: [`units.toml`](https://github.com/cooklang/cooklang-rs/blob/5ced4a9d552b/units.toml), [`src/convert/mod.rs`](https://github.com/cooklang/cooklang-rs/blob/5ced4a9d552b/src/convert/mod.rs), [`src/pantry.rs`](https://github.com/cooklang/cooklang-rs/blob/5ced4a9d552b/src/pantry.rs).
- **Đơn vị theo dữ liệu:** `units.toml` liệt kê từng đại lượng (volume, mass, length, temperature, time) với tên, ký hiệu, tỉ lệ, tiền tố SI và "đơn vị đẹp nhất" theo hệ.
- **Lỗi có kiểu:** `ConvertError::{NoUnit, TextValue, MixedQuantities{from,to}, UnknownUnit, BestUnitNotFound}` (dòng 891), không bao giờ trả về một con số đoán.
- **Kho:** mục tủ có thể có ngày mua, hạn dùng, lượng và ngưỡng "sắp hết" (`low`).

### 3.8 recipya
File: [`internal/auth/tokens.go`](https://github.com/reaper47/recipya/blob/f8d13a0e9627/internal/auth/tokens.go), [`internal/server/middleware.go`](https://github.com/reaper47/recipya/blob/f8d13a0e9627/internal/server/middleware.go).
- **Xác thực:** cookie phiên và token "remember me"; middleware `mustBeLoggedIn`, `onlyAdmin`.
- **Điểm yếu:** admin là `userID == 1` cố định (dòng 123), không có bảng vai trò. Khóa ký JWT HS512 lấy từ `uuid.NewUUID()` của `github.com/google/uuid` (dòng 13–17): đó là UUID phiên bản 1 sinh từ thời gian và địa chỉ máy, không phải số ngẫu nhiên mật mã, và đổi mỗi lần khởi động lại.

### 3.9 open-fridge (Supabase)
File: [`supabase/migrations/0001_init.sql`](https://github.com/opivankristovi/open-fridge/blob/1fee29e9ac4e/supabase/migrations/0001_init.sql).
- **Mẫu tốt:** RLS theo thành viên hộ qua hàm `SECURITY DEFINER` có `search_path = ''` (dòng 87–100), grant UPDATE theo cột (dòng 224–227), `quantity integer check (quantity between 1 and 999)` (dòng 40), barcode kiểm bằng regex.
- **Điểm yếu:** các hàm trợ giúp nằm ở schema `public` nên gọi được như RPC (`is_member(uuid)` cho biết một id hộ có tồn tại và mình có trong đó không). Mã mời 6 ký tự từ bảng 32 ký tự (khoảng 1,07 tỉ khả năng) và không thấy giới hạn số lần thử của `join_household` trong file này. `removed_by` nằm trong danh sách cột client được UPDATE, nên trường ghi vết có thể bị giả.

### 3.10 PantryPanic (Supabase + Claude API)
File: [`20260904000001_profiles.sql`](https://github.com/ayahassaad/PantryPanic/blob/a8bcf9d266bd/supabase/migrations/20260904000001_profiles.sql), [`20260914113448_authenticated_table_grants.sql`](https://github.com/ayahassaad/PantryPanic/blob/a8bcf9d266bd/supabase/migrations/20260914113448_authenticated_table_grants.sql), [`20260930000000_admin_role.sql`](https://github.com/ayahassaad/PantryPanic/blob/a8bcf9d266bd/supabase/migrations/20260930000000_admin_role.sql), [`20261001000000_fix_admin_rls_recursion.sql`](https://github.com/ayahassaad/PantryPanic/blob/a8bcf9d266bd/supabase/migrations/20261001000000_fix_admin_rls_recursion.sql), [`apps/web/src/lib/ai-rate-limit.ts`](https://github.com/ayahassaad/PantryPanic/blob/a8bcf9d266bd/apps/web/src/lib/ai-rate-limit.ts).
- **Vai trò là một cột trên `profiles`:** `is_admin boolean`. Cùng lúc, `authenticated` có `update` trên **cả bảng** `profiles`, và policy "Users can update their own profile" chỉ có `USING (auth.uid() = id)`, không giới hạn cột. Trong các migration đã liệt kê không thấy lệnh nào thu hồi UPDATE trên `is_admin`. Đọc tĩnh thì người dùng có thể tự đặt `is_admin = true` cho chính mình (chưa thử). `is_admin()` là `SECURITY DEFINER` với `search_path = public` thay vì rỗng.
- **Giới hạn gọi AI:** đếm số dòng của chính người dùng trong 24 giờ; mã ghi rõ khi không đếm được thì **cho qua** (fail open). Nếu bạn muốn, có thể báo riêng cho tác giả repo; đó là quyết định của bạn.

### 3.11 sNAKr (Supabase + FastAPI)
File: [`api/app/middleware/auth.py`](https://github.com/sakialabs/sNAKr/blob/218c62bfb7fe/api/app/middleware/auth.py), [`api/app/middleware/rate_limit.py`](https://github.com/sakialabs/sNAKr/blob/218c62bfb7fe/api/app/middleware/rate_limit.py), [`create_inventory_table.sql`](https://github.com/sakialabs/sNAKr/blob/218c62bfb7fe/supabase/migrations/20260121135205_create_inventory_table.sql).
- **Xác thực:** JWT HS256 với `SUPABASE_JWT_SECRET` và kiểm audience; nhưng khi `ENVIRONMENT == "development"` thì giải mã **không kiểm chữ ký** (dòng 40–49). Đặt sai biến môi trường trên production là nhận token giả.
- **Rate limit:** `slowapi` lưu trong bộ nhớ của từng process (mất khi khởi động lại, không chia sẻ giữa các instance).
- **Kho:** trạng thái mờ (`plenty`, `ok`, `low`, `almost_out`, `out`) kèm độ tin cậy thay cho số lượng chính xác; RLS đủ 4 lệnh.

## 4. Ma trận so sánh

| Repo | Nơi thực thi phân quyền | Mô hình vai trò | Biểu diễn lượng | Quy đổi khác chiều đo | Kho / tủ |
|---|---|---|---|---|---|
| **YoChef v2** | **Database (RLS + grant theo cột + RPC DEFINER)** | bảng `user_roles` riêng, không client nào ghi | `numeric` + `unit` chuỗi; NULL = vừa ăn | trước: không có; nay: chỉ với hệ số đã xác minh | `user_pantry`, một dòng/nguyên liệu, có lượng |
| Tandoor | Ứng dụng (django_scopes + DRF) | group theo space | Decimal + FK `Unit` | `UnitConversion` theo food | Không (chỉ "on hand") |
| Mealie | Ứng dụng (route dependency, lint) | cờ quyền theo user | float + FK unit (đã chuẩn hóa) | Không (cố ý) | `households_to_ingredient_foods` |
| Grocy | Ứng dụng (middleware + permission) | permission theo user | float + đơn vị tồn kho theo sản phẩm | `quantity_unit_conversions` theo sản phẩm | Đầy đủ (stock, hạn dùng, vị trí) |
| KitchenOwl | Ứng dụng (decorator) | thành viên/admin hộ | chuỗi tự do | Không | Danh sách mua sắm |
| RecipeSage | Ứng dụng (khai báo theo route) | user | chuỗi trong công thức | bảng mật độ không nguồn | Không |
| Bar Assistant | Ứng dụng (Laravel Policy) | owner/admin/member của bar | lượng + đơn vị (thư viện riêng) | không đọc tới | Shelf có/không, nguyên liệu cha/con |
| cooklang-rs | (thư viện) | — | số + đơn vị theo `units.toml` | Không, lỗi `MixedQuantities` | File pantry có ngưỡng `low` |
| recipya | Ứng dụng (middleware) | `userID == 1` là admin | chuỗi | — | Không |
| open-fridge | Database (RLS) | thành viên hộ | `integer` 1–999 | — | Có, theo barcode và hạn dùng |
| PantryPanic | Database (RLS) | **`profiles.is_admin`** | — | `units.ts` riêng | Có |
| sNAKr | API + RLS | thành viên hộ | trạng thái mờ | — | Có |

## 5. Bài học áp dụng cho YoChef

| Bài học | Nguồn | YoChef hiện ra sao | Đã làm |
|---|---|---|---|
| Mỗi nguyên liệu trong kho có một đơn vị tồn kho; thao tác không làm được thì **từ chối**, không tự sửa | Grocy `AddProduct`/`ConsumeProduct` | Trước: gộp khác hệ thì **ghi đè** tồn kho | Đã sửa (`20261130031652`): báo `22023` |
| Quy đổi khác chiều đo chỉ khi có dữ liệu theo từng nguyên liệu | Tandoor `UnitConversion.food`, RecipeSage `gramsPerMl` | Bảng `nutrition_unit_conversions` đã có nguồn + cách đo + xác minh, nhưng chỉ editor đọc | Đã mở phần đã xác minh qua `get_verified_unit_conversions` (`20261130031704`) |
| Một nguồn hệ số duy nhất cho server và client | Mealie (sinh TS từ Pint) | Hệ số chép tay ở SQL, TS và fake test | Gom TS vào `units.ts`; test `pantry_units.test.mjs` bắt SQL và TS khớp nhau |
| Lỗi quy đổi có kiểu, không trả số đoán | cooklang `ConvertError` | `convertPantryQty` trả `null` không rõ lý do | `convertQuantity` trả `{ok:false, reason}` |
| Khớp món theo cây nguyên liệu (cha/con, thay thế) | Bar Assistant | Khớp theo đúng `ingredient_id`; catalog có nhiều biến thể ("Cà chua", "Cà chua chín", "Cà chua bi"...) | Chỉ đề xuất (cần schema + biên tập dữ liệu) |
| Cột tên đã chuẩn hóa để khử trùng | Mealie `*_normalized` | `ingredients.name` unique nhưng không chuẩn hóa | Chỉ đề xuất |
| Giới hạn lượng ngay ở database | open-fridge `between 1 and 999` | `quantity > 0` để lọt `NaN`/`Infinity` | Đã sửa: `<= 1 000 000` |
| Hàm trợ giúp phân quyền nằm ngoài API | (ngược với open-fridge) | YoChef đặt ở schema `private` | Giữ nguyên, có test quét |
| Quy ước phân quyền được máy kiểm | Mealie Semgrep | Có test "global security invariants" | Thêm `security_audit.test.mjs` quét mọi hàm DEFINER |

## 6. Những mẫu KHÔNG nên áp dụng

1. **Vai trò là cột trên bảng hồ sơ mà người dùng sửa được** (PantryPanic `profiles.is_admin` + UPDATE cả bảng). YoChef đã cấm điều này (AGENTS.md quy tắc 4); giữ nguyên.
2. **Hàm `SECURITY DEFINER` với `search_path = public`** (PantryPanic `is_admin()`): mở đường chiếm đối tượng cùng tên. YoChef đặt `search_path = ''` và có test kiểm.
3. **Tắt kiểm chữ ký JWT theo biến môi trường** (sNAKr). Edge Function của YoChef gọi `auth.getUser()` bằng JWT của người gọi; giữ nguyên.
4. **Bộ giới hạn fail open, hoặc chỉ lưu trong bộ nhớ** (PantryPanic, sNAKr).
5. **Khóa ký sinh từ UUID theo thời gian, admin là id cố định** (recipya).
6. **Bảng mật độ không ghi nguồn** (RecipeSage). Mọi hệ số của YoChef phải có `source` và `method` và được editor xác minh.
7. **Phân quyền chỉ ở tầng ứng dụng, có đường tắt tắt scope** (Tandoor, KitchenOwl). YoChef không có backend riêng; RLS là lớp bảo vệ duy nhất và phải giữ chặt.
8. **Số lượng dạng chuỗi tự do** (KitchenOwl) hoặc **trạng thái mờ** (sNAKr): đơn giản hơn nhưng mất khả năng trừ kho chính xác mà YoChef đã có.
9. **Ghép chuỗi vào SQL** dù tham số đang an toàn nhờ kiểu (Grocy `MergeProducts`).
10. **Áp kiến trúc đa tenant theo space/household** chỉ vì repo lớn dùng: YoChef chưa có yêu cầu chia sẻ tủ lạnh giữa nhiều người.
