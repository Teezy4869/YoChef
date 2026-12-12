# YoChef: audit dữ liệu tủ lạnh, nguyên liệu và đơn vị

Ngày: 2026-11-30 · Nhánh: `fix+update`. Dữ liệu catalog phân tích từ gói nguồn `recipes_001_250_release_candidate.zip` (sha256 khớp `supabase/seed/dataset.sha256`), tức dữ liệu seed của v2; **chưa đọc dữ liệu thật trên v2.**

## 1. Kiến trúc hiện có

```
PantryTab / MoveToPantryModal / DeductPantryModal / RecipeDetail (IngredientRows)
  → usePantry (state, tải lại sau mỗi thao tác)
  → pantryApi.ts  (classifyIngredientGroup, convertPantryQty, checkRecipeAvailability)
  → Supabase:
      bảng user_pantry (RLS chủ sở hữu)        ← thêm/sửa/xóa trực tiếp
      RPC add_or_merge_pantry_items             ← thêm thủ công, chuyển từ danh sách đi chợ
      RPC deduct_pantry_ingredients             ← trừ kho khi nấu xong
      RPC match_recipes_from_pantry             ← gợi ý món (chỉ xét có/không)
  → ingredients (catalog: name, slug, aliases[], common_units[]; KHÔNG có nhóm, đơn vị mặc định, chiều đo)
  → recipe_ingredients (quantity numeric NULL = "vừa ăn", unit text)
```

- `user_pantry`: một dòng cho mỗi `(user_id, ingredient_id)`, `quantity > 0`, `unit` chuỗi 1–50 ký tự. Không có hạn dùng, vị trí, ngày mua.
- Chỉ thêm được nguyên liệu có trong catalog (không có món tự gõ như ở danh sách đi chợ).
- Nhóm hiển thị (Thịt cá trứng / Rau củ quả / Gia vị / Đồ khô & khác) do client suy ra từ tên, không lưu trong database.

## 2. Chất lượng catalog nguyên liệu

| Chỉ số | Giá trị | Nhận xét |
|---|---|---|
| Số nguyên liệu | 542 | Mọi nguyên liệu đều được ít nhất một công thức dùng |
| Dòng nguyên liệu của công thức | 2 942 | |
| Dòng "vừa ăn" (`quantity` NULL) | 1 024 | Đều có `unit` NULL, đúng quy ước C5. **Giữ nguyên, không đổi thành 0** |
| Dòng có lượng mà thiếu đơn vị | 0 | |
| Đơn vị công thức không có trong `common_units` của nguyên liệu | 0 | Dữ liệu nhất quán |
| Nguyên liệu `common_units` rỗng | 55 | App dùng danh sách dự phòng 8 đơn vị chung (`g, kg, ml, lít, quả, củ, gói, phần`) |
| Tên trùng sau khi bỏ dấu | 0 | |
| Bí danh trùng với tên/bí danh của nguyên liệu khác | 170 | Nhiều bí danh là cả cụm ("Gia vị, mắm, muối, tiêu, đường, chanh, tỏi, ớt"), làm gợi ý tìm kiếm nhiễu |
| Cột nhóm, đơn vị mặc định, chiều đo, mật độ | không có | Schema chưa hỗ trợ |

**Phân bố đơn vị trong công thức** (số dòng): `g` 1 326, NULL 1 024, `thìa cà phê` 83, `quả` 78, `thìa` 72, `thìa canh` 71, `ml` 67, `kg` 47, `củ` 36, `lít` 19, `cây` 13, `tai` 9, `tép` 9, rồi 33 đơn vị đếm hoặc dân gian khác (`nhánh`, `cái`, `con`, `lá`, `bát con`, `bát`, `giọt`, `mớ`, `miếng`, `thìa to`, `muôi`, `tô`...).
- `thìa` (72 dòng) **không rõ cỡ** (thìa cà phê hay thìa canh): không được quy đổi.
- `bát`, `bát con`, `tô`, `muôi`, `giọt`, `thìa to`: thể tích dân gian không chuẩn: chỉ đổi sang chính nó.

**Phân mảnh biến thể:** cùng một thứ thành nhiều nguyên liệu riêng, ví dụ `Cà chua`, `Cà chua bi`, `Cà chua chín`, `Cà chua tươi`, `Cà chua băm nhỏ`, `Cà chua nghiền`; 12 loại `Tôm …`; 7 loại `Thịt lợn …`; `Hành củ tươi`, `Hành khô`, `Hành lá`, `Hành tây`... Vì gợi ý món khớp theo đúng `ingredient_id`, người có "Cà chua" trong tủ không khớp công thức dùng "Cà chua chín". Đây là hạn chế dữ liệu lớn nhất của tính năng "nấu từ tủ lạnh".

**Thiếu nguyên liệu phổ biến:** catalog lấy từ một sách nấu ăn in năm 2014, nên thiếu nhiều thứ thường có trong tủ lạnh hiện nay. Đã dò 30 tên; không có trong catalog: Sữa đặc, Sữa chua, Phô mai, Trứng cút, Cá hồi, Cải thảo, Bông cải xanh, Nấm kim châm, Bí ngòi, Dầu ô liu, Mì gói, Táo, Cam, Chanh leo, Đậu đen, Gạo lứt, Yến mạch, Xúc xích, Kem tươi, Bột ngô. Người dùng hiện **không thể** cho những thứ này vào tủ. `Hành tím` và `Khoai lang` chỉ xuất hiện trong bí danh của nguyên liệu khác.

## 3. Lỗi logic tìm thấy

| ID | Mức | Lỗi | Bằng chứng | Trạng thái |
|---|---|---|---|---|
| YC-INV-01 | Cao (mất dữ liệu) | Gộp đơn vị khác hệ **thay thế** tồn kho: có 500 ml, thêm "2 hộp" → tồn kho thành "2 hộp", mất 500 ml | `probe_before_fix.log` P5–P6 | Đã sửa |
| YC-INV-02 | Trung bình | Trừ kho không có đơn vị: lượng bị hiểu theo đơn vị của tủ; trừ "2" khỏi "1 lít" xóa sạch | P7 | Đã sửa |
| YC-INV-03 | Trung bình | Form sửa trong tủ: bấm chip đơn vị chỉ đổi nhãn, "500 g" lưu thành "500 kg" | đọc mã `PantryEditModal` (bản cũ) | Đã sửa |
| YC-INV-04 | Trung bình | Công thức cần "2 quả", tủ có "120 g": báo "Đã có trong tủ" dù không so được; màn trừ kho tự điền và tích sẵn "trừ 1 <đơn vị tủ>" | đọc mã `checkRecipeAvailability`, `DeductPantryModal` | Đã sửa |
| YC-INV-05 | Thấp | Bảng quy đổi chép tay 3 nơi (SQL, TS, fake test), không chuẩn hóa NFC: "lít" gõ dạng NFD không nhận | P8 | Đã sửa |
| YC-INV-06 | Trung bình | Không có quy đổi theo nguyên liệu: không đổi được thể tích hay số cái sang gram | — | Đã có cơ chế, chưa có dữ liệu |
| YC-INV-07 | Trung bình | Phân nhóm theo chuỗi con, bỏ dấu: "Nước", "Bơ", "Mộc nhĩ" thành thịt cá; mọi "Bột …" và "… tươi" (Tôm tươi, Sữa tươi) thành rau; cá/cà, dầu/đậu, bơ/bò lẫn nhau khi bỏ dấu | 180/542 tên đổi nhóm sau khi sửa, `pantry_group_moves.json` | Đã sửa |
| YC-INV-08 | Thấp | 55 nguyên liệu không có `common_units` | §2 | Chưa sửa (biên tập dữ liệu) |
| YC-INV-09 | Trung bình | Phân mảnh biến thể làm gợi ý món khớp thiếu | §2 | Chưa sửa (cần schema) |
| YC-INV-10 | Thấp | Bí danh dạng cụm, 170 va chạm | §2 | Chưa sửa |
| YC-INV-11 | Thấp | Chuyển từ danh sách đi chợ: món không có lượng được điền sẵn "1" | đọc mã `MoveToPantryModal` | Giữ nguyên: giá trị hiện rõ và sửa được trước khi xác nhận |

## 4. Đánh giá hệ đơn vị (trước khi sửa)

- **Đúng:** khối lượng và thể tích tách riêng, không bao giờ đổi lẫn; đơn vị lạ trả NULL; NULL "vừa ăn" được giữ.
- **Sai hoặc thiếu:** YC-INV-01..05 ở trên; không có `mg`, `gram`; không có cơ chế hệ số theo nguyên liệu; ba bảng hệ số có thể lệch nhau mà không test nào phát hiện.

## 5. Thiết kế quy đổi (đã cài)

Nguồn duy nhất phía app: `mobile/src/features/pantry/utils/units.ts`. Phía server: `public.convert_pantry_qty` (`20261130031652`). Test `supabase/tests/pantry_units.test.mjs` so cả hai trên mọi cặp đơn vị và nhiều lượng (kể cả NFD, chữ hoa, đơn vị đếm, chuỗi rỗng, 0, số âm, NaN, Infinity).

**Quy ước đo:**

| Đơn vị (đã chuẩn hóa: trim, chữ thường, NFC) | Chiều đo | Về đơn vị gốc | Xấp xỉ? |
|---|---|---|---|
| `g`, `gam`, `gram` | khối lượng | 1 g | không |
| `mg` | khối lượng | 0,001 g | không |
| `kg` | khối lượng | 1 000 g | không |
| `lạng` | khối lượng | 100 g (cách dùng ở chợ hiện nay; "lạng ta" xưa khoảng 37,8 g) | không |
| `ml` | thể tích | 1 ml | không |
| `l`, `lít`, `lit` | thể tích | 1 000 ml | không |
| `thìa cà phê`, `muỗng cà phê` | thể tích | 5 ml (quy ước hệ mét) | **có** |
| `thìa canh`, `muỗng canh` | thể tích | 15 ml (quy ước hệ mét; thìa canh Mỹ là 14,79 ml) | **có** |
| mọi đơn vị khác (`quả`, `củ`, `tép`, `thìa`, `bát`...) | đếm / không chuẩn | chỉ bằng chính nó | — |

**Quy tắc:**
1. Lượng NULL → `missing_quantity` ("vừa ăn" không bao giờ thành 0).
2. Lượng ≤ 0, NaN, Infinity → `invalid_quantity`. Đơn vị rỗng → `missing_unit`.
3. Cùng đơn vị → giữ nguyên lượng.
4. Cùng chiều đo → quy đổi qua đơn vị gốc; qua thìa thì đánh dấu xấp xỉ.
5. Khác chiều đo, hoặc đơn vị đếm → **chỉ** khi nguyên liệu có hệ số **đã xác minh**: gam trên một đơn vị (`quả`: 50 g), hoặc gam trên 1 ml (mật độ, áp cho mọi đơn vị thể tích). Hệ số của chính đơn vị được ưu tiên hơn mật độ. Kết quả luôn đánh dấu xấp xỉ.
6. Còn lại → `incompatible`: không tạo con số.
7. Làm tròn 6 chữ số (1 mg vẫn là 0,000001 kg, không thành 0).

**Nguồn hệ số:** bảng `nutrition_unit_conversions` có sẵn từ 4.3 (editor nhập `grams_per_unit`, bắt buộc `source` và `method` mới xác minh được). RPC `get_verified_unit_conversions` chỉ trả dòng đã xác minh gắn với một nguyên liệu, không trả `verified_by`. **Không có hệ số nào được tự đặt ra trong lần này.** Ví dụ "1 thìa canh sữa → g" sẽ chỉ chạy khi editor xác minh hệ số cho "Sữa tươi" với nguồn trích dẫn được (bảng khẩu phần đã công bố, hoặc tự cân và ghi cách cân).

**Server:** gộp và trừ kho chỉ dùng quy tắc 1–4. Đơn vị không quy đổi được sang đơn vị tồn kho → gộp báo lỗi `22023` (cả lệnh không làm gì, món đi chợ giữ nguyên), trừ kho bỏ qua món đó. Quy đổi bằng hệ số chỉ diễn ra ở client, khi người dùng nhìn thấy kết quả và tự bấm lưu.

## 6. Thay đổi đã cài trên giao diện

- **Sửa nguyên liệu trong tủ:** chip đơn vị gồm đơn vị hiện tại, `common_units`, các đơn vị chuẩn cùng chiều đo (`g`/`kg` hoặc `ml`/`lít`), và `g` nếu nguyên liệu có hệ số đã xác minh. Bấm chip thì **quy đổi** số lượng và hiện "Đã quy đổi: 500 g ≈ 0,5 kg" hoặc "Đã quy đổi xấp xỉ: …". Không quy đổi được thì xóa ô số lượng và báo "Không quy đổi được muỗng cà phê sang g cho nguyên liệu này. Hãy nhập lại số lượng theo g." Không còn trường hợp đổi nhãn mà giữ số.
- **Trang công thức:** nguyên liệu có trong tủ nhưng khác chiều đo hiện "Tủ có 120 g, chưa so được với quả", không còn báo "Đã có trong tủ".
- **Trừ kho khi nấu xong:** món không so được đơn vị để trống và không tích sẵn.
- **Gộp vào tủ bị từ chối:** báo rõ "Đơn vị này không quy đổi được sang đơn vị đang lưu trong tủ (ví dụ quả và g)…".
- **Nhóm trong tủ:** so khớp **cụm từ đầu tên, giữ dấu**, cụm dài nhất thắng ("Bột ngọt" → gia vị trước "Bột" → đồ khô; "Bắp bò" → thịt trước "Bắp cải" → rau). 180/542 nguyên liệu đổi nhóm; đã xem từng nhóm di chuyển. Phân bố mới: thịt cá trứng 165, rau củ quả 183, gia vị 88, đồ khô & khác 106.

Test: `mobile/__tests__/units.test.ts` (37), `mobile/__tests__/pantry.test.tsx` (thêm 5), `supabase/tests/pantry.test.mjs` (thêm 7), `supabase/tests/pantry_units.test.mjs` (3).

## 7. Chưa làm và đề xuất

1. **Không thêm nguyên liệu vào catalog.** AGENTS.md cấm import dữ liệu bằng migration, và mọi lần ghi lên v2 cần chủ dự án duyệt. Đề xuất editor thêm khoảng 20 nguyên liệu ở §2 qua CMS admin (`create_ingredient`, có ghi nhật ký), mỗi cái kèm `common_units` (ví dụ Sữa chua: `hộp`; Trứng cút: `quả`; Cá hồi: `g`, `kg`; Dầu ô liu: `ml`, `thìa canh`), **không** kèm mật độ. Trước khi thêm phải dò bí danh để không trùng (`Hành tím`, `Khoai lang` đang là bí danh). Hiện `create_ingredient` chỉ nhận tên, nên `common_units` phải bổ sung bằng một RPC hoặc màn hình mới.
2. **Nhóm nguyên liệu trong database** (`ingredients.category`), để bỏ phần đoán theo tên ở client. Cần migration thêm cột và biên tập 542 dòng.
3. **Cây nguyên liệu** (`parent_ingredient_id`, như Bar Assistant) để "Cà chua" khớp "Cà chua chín" khi gợi ý món.
4. **Dọn bí danh dạng cụm** và điền `common_units` cho 55 nguyên liệu còn trống.
5. **Hạn dùng, vị trí lưu:** không thêm (ngoài phạm vi; đề bài không cho thêm tính năng không liên quan).
6. Hai `CHECK` mới đang `NOT VALID`: chạy `VALIDATE CONSTRAINT` sau khi kiểm dữ liệu v2 (`YO_CHEF_REMEDIATION_REPORT.md` §5).
