# Nhật ký Thay đổi (Changelog) - Budgetly

Tất cả các thay đổi đáng chú ý của dự án được ghi nhận đầy đủ trong tài liệu này.

## [0.1.0] - 2026-09-22
### Đã thêm
- Vòng đời kết nối cơ sở dữ liệu PostgreSQL và quản lý session nền tảng.
- Các model cơ sở dữ liệu cốt lõi cho `users`, `wallets`, `transactions` và `categories`.

## [0.2.0] - 2026-09-25
### Đã thêm
- Bộ tài liệu đặc tả kiến trúc và căn chỉnh chuẩn tài liệu kỹ thuật dự án.

## [0.3.0] - 2026-09-26
### Đã thêm
- Đa ngôn ngữ cho toàn bộ thành phần UI và modal điều hướng.
- Bố cục responsive dùng chung và style nền tảng cho giao diện người dùng.

## [0.4.0] - 2026-09-28
### Đã thêm
- Các Pydantic schema validate cho phân tích giao dịch.
- Bộ router RESTful CRUD và phân tích tài chính.

## [0.5.0] - 2026-09-30
### Đã thêm
- Tầng kết nối API typed service connector kết nối end-to-end giữa Client và Backend.
- Hoàn thiện danh sách kiểm tra tích hợp hệ thống sẵn sàng phát hành.

## [0.6.0] - 2026-10-17
### Đã thêm
- Xác thực JWT xuyên suốt toàn bộ API kèm phân tách dữ liệu theo từng người dùng cho `wallets`, `transactions`, `budgets` và `analytics`.
- Endpoint `/api/v1/health` kiểm tra trực tiếp DB (báo dialect đang phục vụ `postgresql` hoặc `sqlite` fallback và trả `503` khi mất kết nối DB).
- Cấu hình healthcheck Docker Compose cho Core Backend.

### Thay đổi
- Cho phép cấu hình `SECRET_KEY` từ `.env` gốc cho Docker Compose.
- Tầng bảo mật hỗ trợ `ALGORITHM` và `ACCESS_TOKEN_EXPIRE_DAYS` (vẫn giữ tương thích ngược với `ACCESS_TOKEN_EXPIRE_MINUTES`).

## [0.6.1] - 2026-10-22
### Sửa lỗi
- Khắc phục lỗi phân tích số tiền VNĐ trong Smart Input: `50000`, `50.000`, `1.500.000`, `2tr` và số thập phân (`$5.50`) được xử lý chính xác.
- Sửa lỗi khớp nhầm từ khóa `ăn` bên trong từ `xăng` khi phân loại danh mục.
- Chỉ nhận diện hậu tố quy mô đứng độc lập (tránh đọc nhầm `15m2` thành 15 triệu VNĐ).

### Đã thêm
- Unit test backend cho bộ tách số tiền và phân loại ý định Smart Input (`server/tests`), chạy qua `scripts/check.ps1`.

## [0.7.0] - 2026-11-10
### Đã thêm
- Core API ủy quyền 2 luồng AI sang microservice `ai_engine` qua `AI_ENGINE_URL` (`server/services/ai_engine.py`): Smart Input gọi `POST /api/v1/ai/categorize` và quét hóa đơn gọi `POST /api/v1/ai/ocr-receipt`.
- Bổ sung trường `source` (`ai_engine` hoặc `local`) trong phản hồi `/ai/smart-input` và `/ai/scan-receipt`.
- Unit test cho AI engine client (fallback, payload lỗi, multipart upload) và hàm dự báo chi tiêu.

### Thay đổi & Sửa lỗi
- Kiểm tra tệp ảnh hóa đơn trước khi chuyển tiếp: chỉ nhận ảnh (`415` nếu sai) và tối đa `5 MB` (`413`).
- `/ai/forecast` tính đúng số ngày thực của tháng hiện tại bằng `calendar.monthrange` thay vì chia cứng cho 30 ngày.

## [0.7.1] - 2026-11-12
### Thay đổi & Đã thêm
- Chuẩn hóa thông điệp trả về từ `/api/v1/users`, `/api/v1/auth/profile` và `/api/v1/auth/change-password` sang tiếng Anh đồng nhất để UI tự dịch qua `LanguageContext`.
- Thêm unit test cho `require_admin` và ánh xạ vai trò (`server/tests/test_admin_access.py`).

## [0.8.0] - 2026-12-01
### Đã thêm
- `GET /api/v1/auth/preferences` và `PUT /api/v1/auth/preferences`: lưu bền vững các tùy chọn `nlp_enabled`, `alerts_enabled`, `ocr_auto_tag` theo từng user.
- `GET /api/v1/analytics/timeseries`: trả chuỗi thu/chi theo ngày (`day`) hoặc tháng (`month`) có lấp đầy các mốc trống bằng `0`.
- 26 unit test mới cho preferences và timeseries (tổng cộng 75 tests).
- Mở rộng `client/src/services/api.ts` với `getTimeseries`, `getPreferences`, `updatePreferences`.

### Sửa lỗi
- Khắc phục tràn ngang header và thanh công cụ sổ giao dịch trên màn hình điện thoại `320px–412px`.
- Sửa dự báo Dashboard tính theo ngày thực tế của tháng thay vì chia cứng 30 ngày.

## [0.8.1] - 2026-12-01
### Đã thêm & Thay đổi
- `PUT /api/v1/transactions/{id}`: cho phép sửa số tiền, loại, ví, danh mục, ngày hoặc mô tả; tự động hoàn tác biến động số dư cũ trước khi áp dụng mới (`server/services/ledger.py`, kèm 16 unit test).
- `GET /api/v1/transactions` hỗ trợ lọc `from_date`, `to_date`, `q`, `page`, `page_size` và trả bộ đếm phân trang trong trường `meta`.
- `POST /api/v1/transactions` từ chối số tiền `<= 0` bằng `HTTP 400`.

## [0.8.2] - 2026-12-01
### Đã thêm & Thay đổi
- `PUT /api/v1/categories/{id}`, `DELETE /api/v1/categories/{id}` và `DELETE /api/v1/budgets/{id}`; chuẩn hóa tên danh mục và chặn trùng lặp (`409`) hoặc xóa danh mục đang có giao dịch/ngân sách tham chiếu (`409`).
- Bổ sung 13 unit test cho quy tắc danh mục (tổng cộng 114 tests).

## [0.9.0] - 2026-12-01
### Đã thêm & Thay đổi
- Tích hợp Google Gemini Vision OCR thực tế trong `ai_engine/src/ocr.py` với chuỗi fallback model (`gemini-3.8-flash` → `gemini-3.1-flash-lite` → ...), chuẩn hóa số tiền VNĐ, ngày `DD/MM/YYYY`, danh sách món hàng và fallback `engine: "demo"` khi thiếu key.
- Tăng timeout OCR (`AI_ENGINE_OCR_TIMEOUT_SECONDS = 60`).
- Thêm 28 test OCR kèm mẫu `ai_engine/tests/sample_receipt.png` (tổng cộng 142 tests).

## [0.9.1] - 2026-12-01
### Đã thêm & Thay đổi
- `PUT /api/v1/wallets/{id}` và `POST /api/v1/wallets/transfer` (từ chối trùng ví, số tiền âm hoặc vượt số dư bằng `400`).
- Smart Input nhận diện ngày tiếng Việt (*"hôm nay"*, *"hôm qua"*, *"3 ngày trước"*, `dd/mm[/yyyy]`) và tên ví được nhắc trong câu.
- `GET /api/v1/ai/insights`: phát hiện chi tiêu bất thường bằng Z-score qua dữ liệu 6 tháng và lưu vào `ai_insights_log`.
- Thêm 41 unit test (tổng cộng 183 tests).

## [0.10.0] - 2026-12-01
### Đã thêm
- **Alembic baseline** (`server/alembic/versions/0001_initial_schema.py`) cho 12 bảng trong CSDL.
- **RBAC:** `users.role` (`user`/`premium`/`admin`), `users.is_active`, bảng `role_permissions` cùng `GET/PUT /api/v1/admin/roles`.
- **Admin APIs:** `/admin/overview`, `/admin/transactions`, `/admin/transactions/export` (CSV), `/admin/transactions/{id}/flag`, `/admin/users/{id}/status`, `/admin/users/{id}/role`.
- **Thông báo & Audit & Cấu hình:** Bảng `notifications`, `notification_reads`, `audit_logs` (`AuditMiddleware`), `system_settings` kèm các endpoint tương ứng và 21 unit test mới (tổng cộng 204 tests).

## [0.11.0] - 2026-12-01
### Đã thêm & Sửa lỗi
- Kết nối đầy đủ các trang User Portal & Admin Portal với API thực; bổ sung thanh điều hướng mobile cho cả 2 portal và màn hình bảo trì `/maintenance`.
- Thêm `GET /api/v1/system/status` công khai trả cờ `maintenance_mode` và phiên bản dịch vụ, kèm 9 smoke tests trong `server/tests/test_api_smoke.py` (tổng cộng 213 tests).
- Đảm bảo mọi trang không tràn ngang trên màn hình `390px`.

## [0.12.0] - 2026-12-01
### Thay đổi & Sửa lỗi
- Làm mới bảng màu theo chuẩn Tr-Save (nền cream `#f5f3ec`, thanh điều hướng charcoal `#1f1f1a`, màu chủ đạo sage/olive `#7c8e64`, xanh rêu đậm `#2f3a29`).
- Đặt Light Mode (cream) làm mặc định với script khởi tạo tránh chớp tối, và sửa Tailwind v4 `dark` variant sang `:is()` để chuyển Light/Dark mượt mà (`#f5f3ec` ↔ `#14140f`).

## [0.13.0] - 2026-12-01
### Đã thêm & Thay đổi
- Xây dựng bộ UI primitives dùng chung trong `client/src/components/ui/`: `Card`, `SectionHeader`, `StatCard`, `Pill`, `StatusBadge`, `ProgressBar`, `EmptyState`, `Skeleton`, `Button`.
- Tái cấu trúc Dashboard (`BudgetGoalsCard`, `FinancialTrendCard`, `SpendingInsights`) và đồng bộ phong cách Tr-Save lên toàn bộ các trang User Portal và Auth screens.
- Đạt `npx tsc --noEmit` PASS, `npx eslint .` 0 lỗi, `npm run build` PASS, 26/26 case hồi quy API và kiểm tra tràn ngang từ `360px` đến `1440px`.
