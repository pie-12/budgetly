# Tài liệu Yêu cầu Hệ thống — Budgetly

**Dự án:** Budgetly — Nền tảng Quản lý Tài chính Cá nhân Thông minh tích hợp AI  
**Kiến trúc:** Monorepo (`client/` Next.js 16 + `server/` FastAPI + `ai_engine/` FastAPI Microservice + PostgreSQL)  
**Trạng thái tổng thể:** Đã hoàn thành phần lớn User Portal, AI NLP/OCR/Anomaly/Forecast và các module Admin RBAC cốt lõi; còn một số tính năng nâng cao & module Admin phụ trợ đang chờ hoàn thiện (được đánh dấu rõ bên dưới).

---

## 1. What it does

Budgetly là nền tảng web giúp cá nhân quản lý dòng tiền đa ví, phân loại giao dịch tự động bằng AI, theo dõi ngân sách và cảnh báo rủi ro chi tiêu, đi kèm cổng quản trị (Admin Portal) cho phép vận hành, kiểm duyệt giao dịch và phân quyền RBAC.

### 1.1. Phân hệ Người dùng (User Portal)
- **Xác thực & Hồ sơ `[Đã hoàn thành]`:** Đăng ký tài khoản (tự động khởi tạo ví Tiền mặt và 6 danh mục mặc định), đăng nhập bằng JWT Bearer Token, cập nhật họ tên, đổi mật khẩu, lưu tùy chọn AI/cảnh báo (`nlp_enabled`, `alerts_enabled`, `ocr_auto_tag`), chuyển đổi giao diện Sáng/Tối và ngôn ngữ Tiếng Việt/Tiếng Anh.
- **Quản lý Ví tài chính `[Đã hoàn thành]`:** Tạo, xem, chỉnh sửa (tên, số dư, đơn vị tiền tệ), xóa ví và chuyển tiền trực tiếp giữa các ví với kiểm tra số dư âm/trùng ví theo giao dịch nguyên tử (atomic).
- **Quản lý Danh mục `[Đã hoàn thành]`:** Xem bộ danh mục hệ thống (`is_default = true`), tạo, sửa và xóa danh mục cá nhân (chặn xóa bằng HTTP 409 nếu đang được giao dịch hoặc ngân sách tham chiếu).
- **Sổ giao dịch `[Đã hoàn thành]`:** Thêm, sửa (tự động hoàn tác số dư cũ và áp dụng số dư mới kể cả khi đổi ví), xóa, tìm kiếm theo từ khóa (`q`), lọc theo ví, danh mục, loại Thu/Chi, khoảng ngày (`from_date` – `to_date`) và phân trang từ server.
- **Nhập liệu thông minh bằng Ngôn ngữ Tự nhiên — AI NLP `[Đã hoàn thành]`:** Nhập câu tiếng Việt/tiếng Anh tự nhiên (ví dụ: *"Hôm qua đổ xăng 50k ví tiền mặt"*); AI tự trích xuất số tiền, danh mục, ngày giao dịch (`hôm qua`, `3 ngày trước`, `dd/mm/yyyy`) và gợi ý ví; hiển thị hộp xác nhận chỉnh sửa khi `confidence < 0.75`.
- **Quét hóa đơn bằng AI OCR `[Đã hoàn thành]`:** Tải ảnh hóa đơn (JPG/PNG <= 5MB); `ai_engine` dùng chuỗi fallback Google Gemini Vision OCR (hoặc demo fallback khi thiếu key) để trích xuất cửa hàng, ngày mua, tổng tiền và danh sách món hàng để điền sẵn vào form tạo giao dịch.
- **Ngân sách & Cảnh báo `[Đã hoàn thành]`:** Thiết lập/cập nhật hạn mức chi tiêu tháng theo danh mục, theo dõi tiến độ (`Trong tầm kiểm soát`, `Sắp chạm hạn mức >= 85%`, `Vượt mức >= 100%`) và xóa ngân sách.
- **Phân tích & Dự báo AI `[Đã hoàn thành]`:** Tổng hợp Thu/Chi tháng, phân bổ chi tiêu theo danh mục (Donut chart), xu hướng dòng tiền theo ngày/tháng (`/analytics/timeseries`), dự báo tổng chi cuối tháng theo số ngày thực của tháng (`/ai/forecast`) và phát hiện chi tiêu bất thường theo Z-score 6 tháng (`/ai/insights`).
- **Hộp thư Thông báo `[Đã hoàn thành]`:** Xem số lượng thông báo chưa đọc và chi tiết thông báo broadcast từ quản trị viên qua chuông thông báo, hỗ trợ đánh dấu đã đọc từng tin hoặc tất cả.
- **Tự động điều hướng Bảo trì `[Đã hoàn thành]`:** Tự động chuyển hướng người dùng thường sang màn hình `/maintenance` qua `UserShell` + `GET /api/v1/system/status` và chặn API người dùng bằng `HTTP 503` từ `MaintenanceMiddleware` khi bật `maintenance_mode`, trong khi tài khoản Admin vẫn truy cập và tắt chế độ bảo trì bình thường tại `/admin/settings`.
- **Quên mật khẩu & Email SMTP `[Đã hoàn thành]`:** Service gửi email SMTP đọc cấu hình động (`smtp_host`, `smtp_port`, `smtp_user`, kèm `SMTP_PASSWORD` từ `.env`), endpoints `POST /api/v1/auth/forgot-password` & `POST /api/v1/auth/reset-password` với JWT giới hạn thời gian dùng một lần, giao diện `/forgot-password` liên kết từ `/login`, và tùy chọn gửi email cảnh báo vượt ngân sách cho người dùng bật `alerts_enabled`.
- **Xác thực Hai Yếu Tố (2FA / TOTP) `[Đã hoàn thành]`:** Hỗ trợ RFC 6238 TOTP cho từng người dùng tại `/settings` (`/auth/2fa/status`, `/setup`, `/verify`, `/disable`) và bắt buộc Admin xác thực hoặc thiết lập 2FA khi đăng nhập tại `/login` nếu hệ thống bật `two_factor_required = true`.
- **Nhập liệu Giọng nói & CI Pipeline `[Đã hoàn thành]`:** Nút Micro sử dụng Web Speech API (`SpeechRecognition`, fallback thông báo rõ khi trình duyệt không hỗ trợ) trong `SmartAIInput` để chuyển giọng nói thành văn bản và tự động gọi `api.smartInput`; thiết lập GitHub Actions `.github/workflows/ci.yml` chạy `unittest`, `tsc --noEmit`, `eslint` và `next build`.

### 1.2. Phân hệ Quản trị (Admin Portal)
- **Tổng quan Quản trị `[Đã hoàn thành]`:** Hiển thị số liệu thực từ PostgreSQL (tổng người dùng, đang hoạt động, tổng giao dịch, giao dịch bị gắn cờ, lượt quét OCR, AI insights, dialect DB) và luồng Audit Log mới nhất.
- **Quản lý Người dùng & RBAC `[Đã hoàn thành]`:** Tạo, sửa thông tin/mật khẩu, xóa người dùng, khóa/mở khóa tài khoản (`is_active`), gán vai trò (`user` / `premium` / `admin`) và chỉnh sửa/lưu ma trận phân quyền RBAC 10 quyền hạn (`GET/PUT /api/v1/admin/roles`).
- **Giám sát Giao dịch Toàn hệ thống `[Đã hoàn thành]`:** Tra cứu, lọc theo cờ rủi ro/từ khóa, phân trang, gắn/gỡ cờ cảnh báo kèm lý do (`flag_reason`) và xuất tệp CSV trực tiếp từ backend.
- **Phát thông báo, Nhật ký Kiểm toán & Cấu hình Hệ thống `[Đã hoàn thành]`:** Gửi broadcast (`ALL` / `ADMIN`), xem/lọc/xuất CSV nhật ký kiểm toán (`audit_logs` middleware ghi nhận mọi request thay đổi dữ liệu), và chỉnh sửa cấu hình toàn cục (`maintenance_mode`, `ai_model`, `ocr_confidence_threshold`, `smtp_*`, `two_factor_required`).
- **Quản lý Danh mục Hệ thống `[Đã hoàn thành]`:** Xem danh mục mặc định tổng hợp từ PostgreSQL kèm số lượt giao dịch (`usage_count`) và số tài khoản (`users_count`), tạo mới (tự lan truyền tới các user hiện có), cập nhật hàng loạt và xóa danh mục mặc định chưa bị tham chiếu qua `/admin/categories`.
- **Giám sát Ngân sách Toàn hệ thống `[Đã hoàn thành]`:** Xem toàn bộ ngân sách của người dùng đồng bộ từ PostgreSQL (kèm số đã chi, phần trăm sử dụng và trạng thái `Normal` / `Warning` / `Exceeded`), lưu ngưỡng trần gói Free/Premium vào `system_settings` (`GET/PUT /api/v1/admin/budgets/tier-limits`) và gửi nhắc nhở trực tiếp tới `NotificationBell` của chủ ngân sách qua `/admin/budgets`.
- **Báo cáo Tổng hợp & Xuất PDF/Excel `[Đã hoàn thành]`:** Tổng hợp khối lượng luân chuyển tiền tệ, tỷ lệ user Premium/Free, lượt quét OCR, số dư bình quân/user và bảng tăng trưởng hàng tháng theo mốc `7/30/90/365` ngày trực tiếp từ PostgreSQL, hỗ trợ tải tệp `.pdf` và `.xlsx` tại `/admin/reports`.

---

## 2. Screen

### 2.1. Màn hình Xác thực & Hệ thống (Public)
- `/login`: Trang đăng nhập (email, mật khẩu, ẩn/hiện mật khẩu, liên kết **Quên mật khẩu?**, nhớ đăng nhập, nút đăng nhập nhanh Demo Account, nút đổi theme Sáng/Tối và ngôn ngữ VI/EN).
- `/register`: Trang đăng ký tài khoản mới (họ tên, email, mật khẩu, xác nhận mật khẩu, đồng ý điều khoản).
- `/forgot-password`: Trang khôi phục mật khẩu 2 bước (nhập email yêu cầu gửi liên kết/token đặt lại qua SMTP, hoặc nhập/nhận sẵn `?token=` cùng mật khẩu mới để kích hoạt lại tài khoản).
- `/maintenance`: Màn hình thông báo bảo trì hệ thống (`MaintenanceScreen`), hiển thị trạng thái kết nối kiểm tra qua `GET /api/v1/system/status` và liên kết quay lại ứng dụng.

### 2.2. Màn hình User Portal (`UserShell`: Sidebar Charcoal Desktop + Header Cream + Mobile Bottom Nav)
- `/` (Bảng điều khiển): Lời chào theo giờ, 4 KPI `StatCard` (số dư ròng, thu tháng, chi tháng, ngân sách còn lại với hero tile xanh rêu đậm), khối nhập liệu AI NLP (`SmartAIInput`), cảnh báo dự báo cuối tháng (`AIForecastAlert`), biểu đồ xu hướng Thu/Chi (`FinancialTrendCard`), mục tiêu ngân sách (`BudgetGoalsCard`), cơ cấu chi tiêu (`ExpenseBreakdownChart`), danh sách giao dịch gần đây (`RecentTransactions`) và góc nhìn AI (`SpendingInsights`).
- `/wallets`: Lưới thẻ ví tài chính (biến thể thẻ Dark/Sage/Cream), nút thêm ví, chuyển tiền giữa các ví, sửa ví, xóa ví và điều hướng sang sổ giao dịch theo ví.
- `/transactions`: Thanh bộ lọc đa điều kiện (từ khóa, ví, danh mục, loại, từ ngày/đến ngày), Mobile Filter Bottom Sheet, chip lọc đang kích hoạt, danh sách giao dịch dạng card kèm nút Sửa/Xóa và thanh phân trang server.
- `/categories`: Phân tách 2 khu vực **Danh mục cá nhân** (có Sửa/Xóa) và **Danh mục mặc định hệ thống** (có biểu tượng khóa chỉ đọc), thanh tìm kiếm & bộ lọc Thu/Chi.
- `/budgets`: Lưới thẻ ngân sách tháng hiện tại với thanh tiến trình, badge trạng thái (`Trong tầm kiểm soát`, `Sắp chạm hạn mức`, `Vượt mức`) và modal Thêm/Sửa/Xóa hạn mức.
- `/analytics`: 4 thẻ KPI tổng quan tháng, phân tích tỷ lệ thu/chi & tiết kiệm, xếp hạng chi tiêu theo danh mục, biểu đồ cột nhóm theo ngày/tháng (`/analytics/timeseries`) và khối phát hiện bất thường AI Z-Score (`/ai/insights`).
- `/settings`: Hồ sơ cá nhân, đổi mật khẩu hiện tại/mới, thiết lập & quét mã QR 2FA nội bộ (`QrCodeSvg`), bật/tắt tùy chọn AI (`nlp_enabled`, `alerts_enabled`, `ocr_auto_tag`), chọn Theme & Ngôn ngữ và đăng xuất (đồng bộ chuẩn Tr-Save UI Primitives).
- **Modal dùng chung trong `UserShell`:** `AddTransactionModal` (nhập giao dịch thủ công) và `OCRScanModal` (tải ảnh/kéo thả ảnh hóa đơn, xem preview, chạy OCR và lưu giao dịch), sử dụng `ResponsiveModal` (bottom-sheet trên mobile, dialog ở giữa trên desktop).

### 2.3. Màn hình Admin Portal (`AdminGuard` + `AdminSidebar` + `AdminHeader` + `AdminMobileBottomNav`)
- `/admin`: 4 thẻ tổng quan live từ DB, 9 ô điều hướng nhanh tới các phân hệ quản trị, luồng nhật ký kiểm toán gần nhất và khối Tác vụ nhanh (bao gồm xuất CSV giao dịch).
- `/admin/users`: Thống kê 4 chỉ số, tìm kiếm & lọc vai trò/trạng thái, bảng desktop & card mobile với thao tác Xem chi tiết, Sửa thông tin/vai trò, Khóa/Mở khóa, Xóa và Thêm mới user.
- `/admin/roles`: Ma trận phân quyền RBAC (`user`, `premium`, `admin` x 10 quyền) dạng Accordion trên mobile và Bảng ma trận trên desktop, kèm nút Hoàn tác và Lưu ma trận phân quyền.
- `/admin/transactions`: Bảng/Card giám sát giao dịch hệ thống, lọc theo cờ rủi ro/từ khóa, modal xem chi tiết, modal nhập lý do gắn cờ và nút Xuất CSV.
- `/admin/notifications`: Danh sách lịch sử thông báo đã phát và modal Tạo bản tin mới tới `ALL` hoặc `ADMIN`.
- `/admin/audit-logs`: Danh sách nhật ký kiểm toán có lọc đường dẫn (`path`), phân loại severity theo mã HTTP/method, modal chi tiết, phân trang và xuất CSV.
- `/admin/settings`: 4 tab cấu hình (**Bảo trì hệ thống**, **AI Engine & OCR**, **Máy chủ email SMTP**, **Bảo mật & 2FA**) đồng bộ với DB.
- `/admin/categories`: Quản lý danh mục mặc định toàn hệ thống đồng bộ với PostgreSQL (tìm kiếm, lọc `INCOME`/`EXPENSE`, xem số giao dịch & tài khoản sử dụng, Thêm/Sửa hàng loạt/Xóa kèm chặn `409` khi đang tham chiếu).
- `/admin/budgets`: Giám sát ngân sách toàn hệ thống đồng bộ với PostgreSQL (thẻ tổng hợp, lọc từ khóa/tháng/trạng thái, cấu hình ngưỡng trần gói Free & Premium, modal gửi nhắc nhở trực tiếp tới chuông thông báo người dùng).
- `/admin/reports`: Báo cáo phân tích tăng trưởng hệ thống đồng bộ với PostgreSQL theo mốc `7/30/90/365` ngày (5 thẻ KPI, biểu đồ cột Giao dịch & OCR, bảng/thẻ phân tích theo tháng, xuất tệp `.pdf` và `.xlsx`).

---

## 3. Interactions

- **Luồng xác thực & phiên làm việc `[Đã hoàn thành]`:** Người dùng gửi thông tin qua `/auth/login` hoặc `/auth/register`, nhận JWT token lưu trong `localStorage` (`budgetly_auth_token`). Mọi request qua `client/src/services/api.ts` tự đính kèm `Authorization: Bearer <token>`; khi API trả `401`, client xóa token và điều hướng về `/login`.
- **Luồng tạo/sửa giao dịch & cập nhật số dư `[Đã hoàn thành]`:** Khi tạo, sửa hoặc xóa giao dịch (`POST/PUT/DELETE /transactions`), backend hoàn tác biến động số dư ví cũ và cộng/trừ số dư ví mới trong cùng phiên DB; UI tự tải lại danh sách/KPI không cần tải lại toàn trang.
- **Luồng chuyển tiền giữa các ví `[Đã hoàn thành]`:** Người dùng chọn ví nguồn, ví đích và số tiền (> 0, khác ví nguồn, đủ số dư); `POST /wallets/transfer` cập nhật cả 2 ví và trả về số dư mới.
- **Luồng AI NLP & OCR `[Đã hoàn thành]`:**
  1. Gõ mô tả tự nhiên -> bấm Phân tích -> `POST /ai/smart-input` -> `server` gọi `ai_engine` `/ai/categorize` (timeout 2.5s, fallback parser nội bộ nếu lỗi) -> trả JSON gợi ý. Nếu `confidence_score < 0.75`, UI bắt buộc hiển thị form chỉnh sửa ví/danh mục/ngày trước khi cho lưu.
  2. Chọn ảnh hóa đơn -> `POST /ai/scan-receipt` (multipart/form-data <= 5MB) -> `server` chuyển sang `ai_engine` `/ai/ocr-receipt` (Gemini Vision OCR + fallback demo) -> điền vào form xác nhận để người dùng kiểm tra rồi gọi `POST /transactions`.
- **Luồng Admin RBAC & Khóa tài khoản `[Đã hoàn thành]`:** Admin thay đổi ma trận quyền tại `/admin/roles` -> `PUT /admin/roles` lưu DB và làm mới cache phân quyền. Khi admin khóa một user qua `PATCH /admin/users/{id}/status`, backend từ chối cấp token mới và chặn ngay mọi request cũ của user đó; hệ thống chặn tự khóa hoặc hạ quyền admin cuối cùng đang hoạt động (`HTTP 400`).
- **Luồng thông báo Admin → User `[Đã hoàn thành]`:** Admin gửi thông báo qua `POST /admin/notifications` -> người dùng thuộc nhóm `ALL` (hoặc `ADMIN`) thấy số đếm đỏ trên `NotificationBell` qua `GET /notifications/unread-count`, mở popover xem và bấm để gọi `POST /notifications/{id}/read`.
- **Luồng thực thi Chế độ Bảo trì (`Maintenance Enforcement`) `[Đã hoàn thành]`:** Khi Admin bật `maintenance_mode` ở `/admin/settings`, `MaintenanceMiddleware` trên backend trả `503 Service Unavailable` cho mọi API người dùng thường (giữ `/system/status`, `/health`, `/auth/login`, `/auth/me`, `/admin/*` và phiên Admin), đồng thời `UserShell` tự động điều hướng người dùng không phải Admin sang `/maintenance` và khôi phục truy cập ngay khi Admin tắt chế độ bảo trì.
- **Luồng Email SMTP & Quên mật khẩu `[Đã hoàn thành]`:** Người dùng gửi yêu cầu tại `/forgot-password` -> `POST /api/v1/auth/forgot-password` tạo JWT `purpose="password_reset"` giới hạn 15 phút gắn dấu vân tay `pwd_fp` (chỉ dùng một lần) và gửi email qua `server/services/email.py` đọc cấu hình `smtp_*` từ `system_settings` kết hợp `SMTP_PASSWORD` từ `.env` -> `POST /api/v1/auth/reset-password` xác thực token và cập nhật mật khẩu mới; ngoài ra `POST /api/v1/transactions` tự động gửi email cảnh báo nếu chi tiêu vượt hạn mức ngân sách tháng của user bật `alerts_enabled`.
- **Luồng Xác thực Hai Yếu Tố (2FA / TOTP) `[Đã hoàn thành]`:** Khi `two_factor_required = true` trong `system_settings` (hoặc tài khoản đã bật `totp_enabled`), `POST /api/v1/auth/login` trả `requires_2fa = true` kèm `challenge_token` ngắn hạn (bị chặn bởi `get_current_user` và `MaintenanceMiddleware` trên các route bảo vệ). Người dùng quét mã QR SVG tạo nội bộ (`QrCodeSvg` chuẩn ISO 18004 từ `otpauth_uri`) hoặc nhập khóa bí mật vào Google Authenticator/Authy và xác thực OTP 6 chữ số tại `POST /api/v1/auth/2fa/verify` để nhận JWT đầy đủ quyền; migration Alembic `0002_add_user_2fa.py` bổ sung `totp_secret` và `totp_enabled` trên `users`.

---

## 4. Non-Functional Requirements

- **Hiệu năng:** API CRUD mục tiêu `< 200ms`; loại bỏ truy vấn `N+1` trên `GET /budgets` bằng `GROUP BY`, tổng hợp trực tiếp trong SQL trên `GET /admin/reports`, cache TTL 5s kèm invalidation cho `maintenance_mode`; timeout gọi AI NLP `< 2.5s` (kèm local fallback tức thời); timeout Gemini Vision OCR riêng biệt (`AI_ENGINE_OCR_TIMEOUT_SECONDS = 60s`) để không bị hủy sớm khi xử lý ảnh hóa đơn.
- **Bảo mật:** Mã hóa mật khẩu bằng `bcrypt`; JWT HS256 có cấu hình `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_DAYS`; User-level Isolation; `require_admin` và RBAC permission guard trên toàn bộ route `/admin/*` và `/users/*`; tự động ghi `audit_logs` cho mọi request thay đổi trạng thái (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Cơ sở dữ liệu & Di trú:** PostgreSQL 16 làm CSDL chính (có SQLite fallback cho test/local), hỗ trợ Decimal chính xác cho tiền tệ VNĐ, chuỗi migration Alembic `0001_initial_schema.py` → `0002_add_user_2fa.py` → `0003_add_performance_indexes.py` (kèm index tổng hợp `ix_transactions_date_type` và `ix_notifications_created_audience`) cùng `ensure_added_columns()` cho DB dev cũ.
- **Giao diện, Trải nghiệm & Responsive:**
  - Bộ màu Tr-Save Olive & Cream (`#f5f3ec` Light / `#14140f` Dark), chữ Inter/sans-serif + monospace `tabular-nums` cho mọi con số tài chính.
  - Đáp ứng không tràn ngang trên mobile (`320px`, `360px`, `375px`, `390px`, `414px`), tablet (`768px`) và desktop (`1024px–1440px`), có bottom navigation và bottom sheet modal trên mobile.
- **Đa ngôn ngữ:** Hỗ trợ song ngữ Tiếng Việt & Tiếng Anh đồng bộ trên giao diện thông qua `LanguageContext`, chuẩn hóa chính tả tiếng Việt và thông điệp lỗi API tiếng Anh nhất quán.
- **Kiểm thử & Triển khai:**
  - Docker Compose 5 dịch vụ (`postgres`, `pgadmin`, `server`, `ai_engine`, `client`) với healthcheck DB-aware tại `/api/v1/health` và `ai_engine` OCR/NLP service ổn định (`python-multipart` đầy đủ).
  - Hệ thống unit test & smoke test backend (`221` test cases bằng `unittest` + Starlette `TestClient` trong `server`, cùng pipeline CI `.github/workflows/ci.yml`), TypeScript strict check (`tsc --noEmit`), ESLint và Next.js production build.

---

## 5. Out of scope

Các hạng mục sau nằm ngoài phạm vi của phiên bản hiện tại (hoặc ngoài phạm vi đồ án cốt lõi):
- Liên kết trực tiếp API ngân hàng (Open Banking / Napas / VietQR / đồng bộ biến động số dư tự động từ ngân hàng, ví MoMo, ZaloPay).
- Chuyển đổi tỷ giá ngoại tệ thời gian thực (Multi-currency live FX conversion) cho ví USD/ngoại tệ khi tổng hợp báo cáo VNĐ.
- Đăng nhập bên thứ ba (OAuth 2.0 / Google / GitHub / Apple Sign-In).
- Cổng thanh toán trực tuyến thật cho gói Premium (Stripe / VNPay / MoMo Checkout).
- Ứng dụng di động gốc (Native iOS / Android bằng React Native hoặc Flutter).
- Cảnh báo đẩy Real-time qua WebSocket / Firebase Cloud Messaging (FCM) khi đang mở app (hiện sử dụng cơ chế pull/open popover).
- Đồng bộ đa thành viên / Ví chi tiêu chung gia đình hoặc chia tiền nhóm.
