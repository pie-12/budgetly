# Danh sách Tác vụ Dự án — Budgetly (`task.md`)

Danh sách này tổng hợp **theo trình tự thời gian thực tế** toàn bộ công việc đã hoàn thành (đối chiếu theo lịch sử commit trên `origin/main`) và **các tác vụ còn lại cần làm tiếp** để hoàn thiện 100% hệ thống Budgetly.

**Quy ước trạng thái:**
- `[x]` **Đã hoàn thành** (kèm mã commit đối chiếu trên GitHub)
- `[ ]` **Chưa hoàn thành** (công việc cần triển khai tiếp theo)

## 1. [x] Khởi tạo tài liệu định hướng, PRD, User Stories và kiến trúc ban đầu
- What to do: Xây dựng lộ trình phát triển cho AI Agent, tài liệu yêu cầu sản phẩm (PRD), User Stories, lược đồ CSDL, luồng người dùng AI, đặc tả API/AI/Sequence Diagram, kế hoạch kiểm thử, hướng dẫn triển khai và chuẩn hóa sang tiếng Anh.
- Done when: Toàn bộ bộ tài liệu nền tảng có mặt trong thư mục gốc và `docs/`, đồng bộ thuật ngữ tiếng Anh xuyên suốt.
- Files touched: `AI_DEVELOPMENT_ROADMAP.md`, `README.md`, `docs/requirements/PRD.md`, `docs/requirements/USER_STORIES.md`, `docs/architecture/DATABASE_SCHEMA.md`, `docs/architecture/USER_FLOW.md`, `docs/architecture/API_SPECIFICATION.md`, `docs/architecture/SEQUENCE_DIAGRAMS.md`, `docs/architecture/SYSTEM_ARCHITECTURE.md`, `docs/ai/AI_SPECIFICATIONS.md`, `docs/testing/TEST_PLAN.md`, `docs/deployment/DEPLOYMENT_GUIDE.md`, `docs/user_guide/USER_GUIDE.md` *(commits `675948f`, `4344915`, `97158b8`, `5205114`, `8c2a0c3`, `98694ec`, `ce8434c`)*.

## 2. [x] Khởi tạo cấu trúc Monorepo, Docker Compose và PostgreSQL
- What to do: Dựng khung 3 dịch vụ `client/` (Next.js App Router + Tailwind), `server/` (FastAPI), `ai_engine/` (FastAPI), tạo `Dockerfile` cho từng service, cấu hình biến môi trường `.env.example`, `.gitignore`, và `docker-compose.yml` tích hợp PostgreSQL + pgAdmin.
- Done when: Cấu trúc monorepo sẵn sàng khởi chạy đồng thời `postgres`, `pgadmin`, `server`, `ai_engine`, `client` qua Docker Compose.
- Files touched: `docker-compose.yml`, `.env.example`, `.gitignore`, `pgadmin/servers.json`, `client/package.json`, `client/next.config.ts`, `client/Dockerfile`, `server/Dockerfile`, `server/main.py`, `server/requirements.txt`, `ai_engine/Dockerfile`, `ai_engine/src/main.py`, `ai_engine/requirements.txt` *(commits `6d8a155`, `41b968b`, `760ee29`, `f1e2374`)*.

## 3. [x] Định nghĩa SQLAlchemy Models và vòng đời kết nối CSDL
- What to do: Xây dựng các model dữ liệu cốt lõi (`User`, `Wallet`, `Category`, `Transaction`, `Budget`, `AIInsightLog`), cấu hình `SessionLocal`/`get_db`, hàm khởi tạo `init_db`, nạp dữ liệu mẫu và sửa driver `psycopg2` cho PostgreSQL (kèm SQLite fallback).
- Done when: Backend kết nối được PostgreSQL khi khởi động và tự động tạo/seed các bảng cốt lõi khi chạy `lifespan`.
- Files touched: `server/db/base.py`, `server/db/session.py`, `server/db/init_db.py`, `server/models/__init__.py`, `server/models/user.py`, `server/models/wallet.py`, `server/models/category.py`, `server/models/transaction.py`, `server/models/budget.py`, `server/models/ai_insight.py`, `docs/CHANGELOG.md` *(commits `e9f9641`, `5a16b07`, `9d2b21d`, `e034a86`, `04250bc`)*.

## 4. [x] Xây dựng Pydantic Validation Schemas và Core CRUD API Routers
- What to do: Triển khai các router RESTful và Pydantic schema cho `wallets`, `categories`, `transactions`, `budgets`, `analytics`, `ai` theo chuẩn `APIResponse` envelope và bổ sung `python-multipart` phục vụ upload ảnh.
- Done when: Các endpoint CRUD cốt lõi hiển thị đầy đủ trên Swagger `/docs` và xử lý validate request/response đúng kiểu dữ liệu `Decimal`.
- Files touched: `server/schemas/common.py`, `server/schemas/wallet.py`, `server/schemas/category.py`, `server/schemas/transaction.py`, `server/schemas/budget.py`, `server/schemas/analytics.py`, `server/schemas/ai.py`, `server/routers/wallets.py`, `server/routers/categories.py`, `server/routers/transactions.py`, `server/routers/budgets.py`, `server/routers/analytics.py`, `server/routers/ai.py`, `server/requirements.txt` *(commits `b3ef7a1`, `74b6041`)*.

## 5. [x] Triển khai AI Engine Service cho NLP Smart Input và kết nối Core API
- What to do: Xây dựng logic trích xuất số tiền tiếng Việt (xử lý đúng `50000`, `50.000`, `1.500.000`, `k`, `tr`/`triệu`) và phân loại ý định trong `ai_engine`, sau đó kết nối `server` ủy quyền `/ai/smart-input` và `/ai/scan-receipt` sang `ai_engine` qua `AI_ENGINE_URL` kèm cơ chế fallback và trường `source`.
- Done when: `POST /api/v1/ai/smart-input` gọi qua `ai_engine` trả về số tiền/danh mục chính xác và có fallback an toàn cùng unit test đi kèm.
- Files touched: `ai_engine/src/main.py`, `server/services/ai_engine.py`, `server/services/nlp.py`, `server/routers/ai.py`, `server/tests/test_nlp.py`, `server/tests/test_ai_engine.py`, `server/tests/test_ai_parsing.py` *(commits `438556c`, `c0712bd`, `ce37330`, `addc1dc`)*.

## 6. [x] Xây dựng hệ thống xác thực JWT, Profile, Đổi mật khẩu và Cô lập dữ liệu User
- What to do: Tạo router `/auth` (`/register`, `/login`, `/me`, `/profile`, `/change-password`), mã hóa mật khẩu bằng `bcrypt`, cấp/kiểm tra JWT Bearer Token, viết `get_current_user` và lọc mọi dữ liệu ví/giao dịch/ngân sách/phân tích theo từng user, đồng thời tạo giao diện `/login`, `/register` và gửi JWT tự động trên frontend.
- Done when: User có thể đăng ký, đăng nhập, đổi mật khẩu và chỉ thấy dữ liệu của chính mình; request thiếu/hết hạn token trả về `401` và frontend tự điều hướng về `/login`.
- Files touched: `server/core/security.py`, `server/core/deps.py`, `server/routers/auth.py`, `server/schemas/auth.py`, `server/routers/wallets.py`, `server/routers/categories.py`, `server/routers/transactions.py`, `server/routers/budgets.py`, `server/routers/analytics.py`, `client/src/app/login/page.tsx`, `client/src/app/register/page.tsx`, `client/src/context/AuthContext.tsx`, `client/src/services/api.ts` *(commits `6fdc1fb`, `709a611`, `ec9e426`, `ef17544`, `275bfc5`, `3cdf6d3`, `9293d59`)*.

## 7. [x] Chuẩn hóa Health Check theo DB, Config môi trường và Script kiểm tra tự động
- What to do: Nâng cấp `GET /api/v1/health` kiểm tra kết nối PostgreSQL/SQLite thực tế (trả `503` nếu lỗi), hỗ trợ `SECRET_KEY`/`ALGORITHM`/`ACCESS_TOKEN_EXPIRE_DAYS` từ `.env`, thêm `scripts/check.ps1`, chuẩn hóa thông báo API tiếng Anh và viết test cho `require_admin`.
- Done when: Chạy `pwsh -File scripts/check.ps1` kiểm tra import FastAPI, unit test backend và `tsc --noEmit` đều pass; non-admin gọi route admin nhận `403`.
- Files touched: `server/main.py`, `server/db/session.py`, `server/core/security.py`, `scripts/check.ps1`, `server/tests/test_admin_access.py`, `client/src/components/admin/AdminGuard.tsx` *(commits `754d095`, `1a05e47`, `c592a30`, `85a8492`)*.

## 8. [x] Dựng giao diện User Portal ban đầu, API Client và Đa ngôn ngữ VI/EN
- What to do: Xây dựng khung Dashboard (`Sidebar`, `Header`, `SummaryCards`, `ExpenseBreakdownChart`, `RecentTransactions`, `SmartAIInput`, `AIForecastAlert`, `AddTransactionModal`, `OCRScanModal`), các trang `/wallets`, `/transactions`, `/budgets`, `/analytics`, `/settings`, `LanguageContext`, `ThemeContext` và `client/src/services/api.ts`.
- Done when: Toàn bộ trang User Portal hiển thị dữ liệu thực từ backend, hỗ trợ đổi Light/Dark theme và ngôn ngữ Tiếng Việt/Tiếng Anh.
- Files touched: `client/src/services/api.ts`, `client/src/app/page.tsx`, `client/src/app/wallets/page.tsx`, `client/src/app/transactions/page.tsx`, `client/src/app/budgets/page.tsx`, `client/src/app/analytics/page.tsx`, `client/src/app/settings/page.tsx`, `client/src/context/LanguageContext.tsx`, `client/src/context/ThemeContext.tsx`, `client/src/components/layout/Sidebar.tsx`, `client/src/components/layout/Header.tsx`, `client/src/components/dashboard/*`, `client/src/components/modals/*` *(commits `0267c4b`, `5ed41fd`, `d9ed249`, `d2e4249`, `95c4d0c`, `c622ed5`, `89f7a7a`, `9e649a5`, `c065426`, `7b25255`, `91febf0`, `6cce93c`, `c617836`, `ea9bb3c`)*.

## 9. [x] Lưu Preferences User, Analytics Timeseries và Trang Quản lý Danh mục User
- What to do: Thêm endpoint `GET/PUT /api/v1/auth/preferences` (lưu `nlp_enabled`, `alerts_enabled`, `ocr_auto_tag`), `GET /api/v1/analytics/timeseries` (granularity `day`/`month`), sửa tính toán dự báo theo `calendar.monthrange` đúng tháng thực, nối trang `/settings` và tạo trang `/categories`.
- Done when: Các toggle AI/cảnh báo lưu bền vững vào DB, biểu đồ xu hướng Thu/Chi trên `/analytics` vẽ dữ liệu thực theo ngày/tháng và user xem/tạo được danh mục tại `/categories`.
- Files touched: `server/services/preferences.py`, `server/services/timeseries.py`, `server/services/periods.py`, `server/services/forecast.py`, `server/routers/auth.py`, `server/routers/analytics.py`, `client/src/app/settings/page.tsx`, `client/src/app/analytics/page.tsx`, `client/src/app/categories/page.tsx`, `server/tests/test_preferences.py`, `server/tests/test_timeseries.py`, `server/tests/test_periods.py`, `server/tests/test_forecast.py` *(commits `b1faaae`, `6dbb877`, `bc5dada`, `f185f05`)*.

## 10. [x] Tích hợp Gemini Vision OCR cho quét hóa đơn thực tế
- What to do: Implement adapter gọi Google Gemini Vision API trong `ai_engine/src/ocr.py` kèm chuỗi fallback model, parse số tiền/ngày tiếng Việt, validate loại file ảnh & dung lượng <= 5MB ở Core API, tăng timeout OCR (`AI_ENGINE_OCR_TIMEOUT_SECONDS=60`) và viết test bộ phân tích OCR.
- Done when: Gửi ảnh hóa đơn thật (`sample_receipt.png`) qua `/ai/scan-receipt` trả JSON đúng schema khi có `GEMINI_API_KEY` và trả demo fallback khi thiếu key; 28 test OCR pass.
- Files touched: `ai_engine/src/ocr.py`, `ai_engine/src/main.py`, `ai_engine/.env.example`, `ai_engine/tests/sample_receipt.png`, `server/services/ai_engine.py`, `server/tests/test_receipt_ocr.py` *(commit `3e1427c`)*.

## 11. [x] Hoàn thiện CRUD Ví, Sổ giao dịch (Sửa/Lọc/Phân trang), Danh mục & Xóa Ngân sách
- What to do: Bổ sung backend & frontend cho Sửa ví (`PUT /wallets/{id}`), Chuyển tiền giữa các ví (`POST /wallets/transfer`), Sửa giao dịch hoàn tác số dư cũ (`PUT /transactions/{tx_id}`), lọc/tìm kiếm/phân trang server `GET /transactions`, Sửa/Xóa danh mục cá nhân (`PUT/DELETE /categories/{id}`), Xóa ngân sách (`DELETE /budgets/{id}`), NLP parse ngày & ví tiếng Việt, và phát hiện chi tiêu bất thường Z-score (`GET /ai/insights`).
- Done when: Toàn bộ thao tác CRUD & query trên `/wallets`, `/transactions`, `/categories`, `/budgets` và khối Z-score insights trên `/analytics` hoạt động end-to-end không reload toàn trang; unit test ledger/wallets/categories/anomaly pass.
- Files touched: `server/services/wallets.py`, `server/services/ledger.py`, `server/services/categories.py`, `server/services/anomaly.py`, `server/services/nlp.py`, `server/routers/wallets.py`, `server/routers/transactions.py`, `server/routers/categories.py`, `server/routers/budgets.py`, `server/routers/ai.py`, `client/src/services/api.ts`, `client/src/app/wallets/page.tsx`, `client/src/app/transactions/page.tsx`, `client/src/components/dashboard/RecentTransactions.tsx`, `client/src/components/dashboard/SmartAIInput.tsx`, `client/src/app/categories/page.tsx`, `client/src/app/budgets/page.tsx`, `client/src/app/analytics/page.tsx` *(commits `dfdf2bc`, `d0d27c0`, `a1079a6`, `9c5072e`, `e3fc79e`, `0c93195`)*.

## 12. [x] Xây dựng Admin Portal, RBAC, Governance APIs, Notifications, Audit & Settings
- What to do: Tạo migration baseline Alembic `0001_initial_schema.py` cho đủ 12 bảng; bổ sung models/services/routers cho RBAC (`role_permissions`, `GET/PUT /admin/roles`), quản trị user (`PATCH /admin/users/{id}/status|role`), tổng quan hệ thống (`GET /admin/overview`), giám sát giao dịch + gắn cờ + CSV export (`/admin/transactions*`), thông báo (`/admin/notifications`, `/notifications/*`), audit middleware (`AuditMiddleware`, `GET /admin/audit-logs`), và cài đặt hệ thống (`GET/PUT /admin/settings`); kết nối toàn bộ UI Admin tương ứng và `NotificationBell`.
- Done when: Các màn hình `/admin`, `/admin/users`, `/admin/roles`, `/admin/transactions`, `/admin/notifications`, `/admin/audit-logs`, `/admin/settings` và `NotificationBell` dùng dữ liệu thực PostgreSQL; 204 test backend pass.
- Files touched: `server/alembic/versions/0001_initial_schema.py`, `server/models/role_permission.py`, `server/models/notification.py`, `server/models/audit_log.py`, `server/models/system_setting.py`, `server/core/audit.py`, `server/services/rbac.py`, `server/services/notifications.py`, `server/services/csv_export.py`, `server/services/system_settings.py`, `server/routers/admin.py`, `server/routers/notifications.py`, `client/src/components/common/NotificationBell.tsx`, `client/src/components/admin/AdminSidebar.tsx`, `client/src/app/admin/page.tsx`, `client/src/app/admin/users/page.tsx`, `client/src/app/admin/roles/page.tsx`, `client/src/app/admin/transactions/page.tsx`, `client/src/app/admin/notifications/page.tsx`, `client/src/app/admin/audit-logs/page.tsx`, `client/src/app/admin/settings/page.tsx` *(commits `affb0e5`, `8e0ee74`, `93c9096`, `4456670`, `04f4fc7`, `053ec7e`, `bf11941`, `cf03181`, `eb77c6d`, `0c93195`)*.

## 13. [x] Hoàn thiện Mobile-First Responsive UI, Maintenance Probe & API Smoke Tests
- What to do: Thiết kế ưu tiên điện thoại cho toàn bộ User & Admin Portal (`MobileBottomNav`, `AdminMobileBottomNav`, `AdminShellContext`, `ResponsiveModal` bottom-sheet), thêm trang `/maintenance` và `MaintenanceScreen`, bổ sung `GET /api/v1/system/status` công khai trên backend, viết `server/tests/test_api_smoke.py` (213 test backend) và nối `api.getSystemStatus()` vào `MaintenanceScreen`.
- Done when: Toàn bộ 14+ route user/admin/maintenance đạt `scrollWidth <= viewportWidth` ở 320px–1440px không lỗi console/network; `GET /api/v1/system/status` trả trạng thái bảo trì không cần token.
- Files touched: `server/main.py`, `server/tests/test_api_smoke.py`, `client/src/components/layout/MobileBottomNav.tsx`, `client/src/components/layout/UserShell.tsx`, `client/src/components/admin/AdminMobileBottomNav.tsx`, `client/src/components/admin/AdminShellContext.tsx`, `client/src/components/common/ResponsiveModal.tsx`, `client/src/components/common/MaintenanceScreen.tsx`, `client/src/app/maintenance/page.tsx`, `client/src/services/api.ts` *(commits `22212cd`, `b6a27a7`, `0c93195`, `c135f1e`, `8a0f290`)*.

## 14. [x] Tái thiết kế giao diện theo hệ thống thiết kế Tr-Save Olive & Cream
- What to do: Ánh xạ bảng màu Tr-Save (`#f5f3ec` nền cream, `#1f1f1a` charcoal, `#7c8e64` sage/olive) vào `client/src/app/globals.css`, sửa Tailwind v4 dark variant bằng `:is()`, xây dựng bộ UI primitives trong `client/src/components/ui/*` và tái cấu trúc Dashboard + các trang User Portal + Auth screens (kèm `BudgetGoalsCard`, `FinancialTrendCard`, `SpendingInsights`).
- Done when: Light Mode mặc định là cream, Dark Mode đổi nền đúng `#14140f`, toàn bộ User Portal dùng chung UI primitives và 26 case API regression + `tsc`/`eslint`/`next build` đều pass.
- Files touched: `client/src/app/globals.css`, `client/src/app/layout.tsx`, `client/src/context/ThemeContext.tsx`, `client/src/components/ui/*`, `client/src/components/dashboard/*`, `client/src/components/layout/Sidebar.tsx`, `client/src/components/layout/Header.tsx`, `client/src/app/page.tsx`, `client/src/app/analytics/page.tsx`, `client/src/app/budgets/page.tsx`, `client/src/app/categories/page.tsx`, `client/src/app/transactions/page.tsx`, `client/src/app/wallets/page.tsx`, `client/src/app/settings/page.tsx` *(commits `1c1fa6b`, `e6bdd40`)*.

## 15. [x] Backend & Frontend Quản lý Danh mục Hệ thống cho Admin (`/admin/categories`)
- What to do: Bổ sung endpoints `GET/POST/PUT/DELETE /api/v1/admin/categories` (kèm thống kê số lần sử dụng danh mục mặc định và cập nhật hàng loạt danh mục hệ thống) trong router/schema admin, khai báo typed methods trong `client/src/services/api.ts` và gỡ `initialCategories` + banner `UI Preview Mode` ở trang `/admin/categories`.
- Done when: Admin xem được số lượng sử dụng thực từ PostgreSQL, thêm/sửa/xóa được danh mục mặc định hệ thống, lưu bền vững sau khi F5 và chạy test backend + `tsc`/`eslint`/`next build` pass.
- Files touched: `server/routers/admin.py`, `server/schemas/admin.py`, `server/services/categories.py`, `server/tests/test_categories.py`, `client/src/services/api.ts`, `client/src/app/admin/categories/page.tsx`.

## 16. [x] Backend & Frontend Giám sát Ngân sách Toàn hệ thống cho Admin (`/admin/budgets`)
- What to do: Bổ sung endpoints `GET /api/v1/admin/budgets` (liệt kê ngân sách các user kèm phần trăm đã chi và trạng thái `Normal`/`Warning`/`Exceeded`) và cấu hình ngưỡng trần theo gói (`free_tier_limit`, `premium_tier_limit` trong `system_settings` kèm `GET/PUT /api/v1/admin/budgets/tier-limits`) + nút gửi nhắc nhở thực (`POST /api/v1/admin/budgets/{budget_id}/nudge`) tới inbox user qua `/notifications`; kết nối vào `/admin/budgets` để thay thế `initialBudgets` và banner preview.
- Done when: `/admin/budgets` hiển thị danh sách ngân sách thực từ DB, lưu được cấu hình ngưỡng gói qua DB và nút gửi nhắc nhở tạo thông báo thực hiển thị ở `NotificationBell` của user đó.
- Files touched: `server/routers/admin.py`, `server/schemas/admin.py`, `server/services/system_settings.py`, `server/models/notification.py`, `server/services/notifications.py`, `server/routers/notifications.py`, `server/db/init_db.py`, `server/tests/test_governance.py`, `client/src/services/api.ts`, `client/src/app/admin/budgets/page.tsx`, `client/src/app/admin/notifications/page.tsx`.

## 17. [x] Backend & Frontend Báo cáo Tổng hợp & Xuất PDF/Excel cho Admin (`/admin/reports`)
- What to do: Xây dựng endpoint `GET /api/v1/admin/reports` (hỗ trợ tham số `days=7|30|90|365`) tổng hợp khối lượng giao dịch, tỷ lệ user Premium/Free, lượt quét OCR, số dư bình quân/user và breakdown theo từng tháng từ PostgreSQL, kèm endpoint xuất báo cáo PDF/Excel (`GET /api/v1/admin/reports/export?days=...&format=pdf|excel|csv`), sau đó kết nối vào `/admin/reports` bỏ `metrics`/`monthlyBreakdown` hardcode và banner preview.
- Done when: Chọn các mốc thời gian `7/30/90/365` ngày cập nhật dữ liệu thực từ PostgreSQL, bấm nút Xuất PDF/Excel tải được tệp báo cáo hợp lệ và test backend/build frontend pass.
- Files touched: `server/routers/admin.py`, `server/schemas/admin.py`, `server/services/csv_export.py`, `server/tests/test_governance.py`, `client/src/services/api.ts`, `client/src/app/admin/reports/page.tsx`.

## 18. [x] Tự động kích hoạt Chế độ Bảo trì (Maintenance Enforcement) phía User & API
- What to do: Ở frontend (`UserShell` + `AuthContext` + `api.ts`), gọi `api.getSystemStatus()` khi tải ứng dụng; nếu `maintenance_mode === true` và tài khoản hiện tại không phải Admin thì tự động điều hướng sang `/maintenance` (tránh vòng lặp với `/login`, `/admin*`, `/maintenance`). Trên backend, bổ sung `MaintenanceMiddleware` trong `server/main.py` trả `503` cho API người dùng thường khi `maintenance_mode === true` (giữ nguyên `/system/status`, `/health`, `/auth/login`, `/auth/me`, `/admin/*` và cho phép Admin hoạt động bình thường).
- Done when: Khi Admin bật `maintenance_mode = true` tại `/admin/settings`, người dùng thường mở bất kỳ trang User nào tự động chuyển sang `/maintenance`; Admin vẫn đăng nhập và tắt lại chế độ bảo trì bình thường ở `/admin/settings`.
- Files touched: `server/main.py`, `server/schemas/auth.py`, `server/routers/auth.py`, `server/tests/test_api_smoke.py`, `client/src/context/AuthContext.tsx`, `client/src/services/api.ts`, `client/src/components/layout/UserShell.tsx`, `client/src/components/common/MaintenanceScreen.tsx`, `client/src/components/admin/AdminGuard.tsx`, `client/src/app/login/page.tsx`.

## 19. [x] Đồng bộ Admin Portal & Trang Bảo trì lên bộ UI Primitives chuẩn Tr-Save
- What to do: Rà soát các trang trong `client/src/app/admin/**` và `client/src/components/common/MaintenanceScreen.tsx` để thay thế các card/badge/button viết tay còn sót sang bộ component chuẩn `client/src/components/ui/*` (`Card`, `StatCard`, `SectionHeader`, `Pill`, `StatusBadge`, `Skeleton`, `EmptyState`, `Button`, `ProgressBar`) đồng nhất với User Portal sau commit `e6bdd40`.
- Done when: Toàn bộ trang Admin hiển thị nhất quán theo hệ thống design Tr-Save ở cả Light Mode (`#f5f3ec`) và Dark Mode (`#14140f`), 0 lỗi overflow trên `360px–1440px`, `tsc`/`eslint`/`next build` pass.
- Files touched: `client/src/app/admin/page.tsx`, `client/src/app/admin/users/page.tsx`, `client/src/app/admin/roles/page.tsx`, `client/src/app/admin/transactions/page.tsx`, `client/src/app/admin/notifications/page.tsx`, `client/src/app/admin/audit-logs/page.tsx`, `client/src/app/admin/settings/page.tsx`, `client/src/app/admin/categories/page.tsx`, `client/src/app/admin/budgets/page.tsx`, `client/src/app/admin/reports/page.tsx`, `client/src/components/common/MaintenanceScreen.tsx`.

## 20. [x] Tích hợp gửi Email SMTP thực tế & Luồng Quên mật khẩu (`/forgot-password`)
- What to do: Viết service gửi email SMTP đọc cấu hình động (`smtp_host`, `smtp_port`, `smtp_user`, kèm mật khẩu SMTP qua `.env`), bổ sung endpoints `POST /api/v1/auth/forgot-password` và `POST /api/v1/auth/reset-password` (token giới hạn thời gian) cùng UI `/forgot-password` liên kết từ `/login`, và tùy chọn gửi email cảnh báo khi ngân sách vượt ngưỡng cho user bật `alerts_enabled`.
- Done when: Yêu cầu quên mật khẩu tạo token và gửi email (test mock SMTP + trường hợp thật), đặt lại được mật khẩu mới và đăng nhập thành công trên `/login`.
- Files touched: `server/services/email.py`, `server/core/security.py`, `server/core/deps.py`, `server/main.py`, `server/routers/auth.py`, `server/schemas/auth.py`, `server/routers/transactions.py`, `client/src/app/login/page.tsx`, `client/src/app/forgot-password/page.tsx`, `client/src/services/api.ts`, `server/tests/test_auth_recovery.py`, `.env.example`, `docker-compose.yml`.

## 21. [x] Thực thi Xác thực Hai Yếu Tố (2FA) khi bật `two_factor_required`
- What to do: Thêm trường TOTP secret / trạng thái bật 2FA vào model `User` và migration Alembic mới (`0002_*`), tạo endpoints thiết lập & xác thực OTP (`/auth/2fa/setup`, `/auth/2fa/verify`), đồng thời cập nhật luồng `/login` để yêu cầu nhập mã OTP nếu user đã bật 2FA hoặc hệ thống đang bật `two_factor_required = true` cho tài khoản Admin.
- Done when: Khi `two_factor_required = true`, Admin đăng nhập bắt buộc qua bước xác thực mã 2FA hợp lệ mới nhận được JWT đầy đủ quyền; có unit test kiểm tra mã OTP hợp lệ/hết hạn/sai.
- Files touched: `server/models/user.py`, `server/db/init_db.py`, `server/alembic/versions/0002_add_user_2fa.py`, `server/services/totp.py`, `server/core/security.py`, `server/main.py`, `server/routers/auth.py`, `server/schemas/auth.py`, `client/src/context/AuthContext.tsx`, `client/src/app/login/page.tsx`, `client/src/app/settings/page.tsx`, `client/src/services/api.ts`, `server/tests/test_auth_2fa.py`.

## 22. [x] Nhập liệu bằng Giọng nói (Voice Input) trong SmartAIInput & Thiết lập CI Pipeline
- What to do: Tích hợp nút Micro sử dụng Web Speech API (`SpeechRecognition`, fallback thông báo rõ trên trình duyệt không hỗ trợ) trong `SmartAIInput.tsx` để chuyển giọng nói tiếng Việt thành văn bản đưa thẳng vào `api.smartInput`; đồng thời bổ sung GitHub Actions workflow (`.github/workflows/ci.yml`) chạy tự động `unittest` cho `server/tests`, `tsc --noEmit`, `eslint` và `next build` mỗi khi push/PR, kèm hướng dẫn `alembic stamp head` cho DB sản xuất.
- Done when: Bấm nút Micro trên trình duyệt hỗ trợ điền giọng nói vào ô Smart Input để phân tích tự động; workflow CI chạy xanh trên GitHub Actions không lỗi cấu hình.
- Files touched: `client/src/components/dashboard/SmartAIInput.tsx`, `.github/workflows/ci.yml`, `docs/deployment/DEPLOYMENT_GUIDE.md`.

---

## Đề xuất Cải thiện & Tối ưu Hệ thống (Giai đoạn tiếp theo — Audit 2026-12)

## 23. [x] Khắc phục `ai_engine` (`python-multipart`) & Tối ưu Hiệu năng Truy vấn / DB Index
- What to do: Bổ sung `python-multipart` vào `ai_engine/requirements.txt` để chấm dứt lỗi crash-loop khi khởi chạy container `budgetly_ai_engine`; gộp truy vấn `N+1` trong vòng lặp ở `GET /api/v1/budgets` thành một truy vấn `GROUP BY category_id`; đẩy logic tổng hợp khối lượng giao dịch/người dùng trong `GET /api/v1/admin/reports` sang aggregation SQL trực tiếp thay vì tải toàn bộ row về Python; tạo migration Alembic `0003_*` bổ sung index cho `transactions(transaction_date, transaction_type)` và `notifications(created_at, audience)`; bổ sung cache TTL ngắn cho cờ `maintenance_mode` kèm invalidation khi Admin cập nhật `/admin/settings`.
- Done when: `docker compose up -d` giữ cả 5 container khỏe mạnh (`budgetly_ai_engine` trả `200` ở `/api/v1/ai/health`), số lượng SQL query của `GET /budgets` giảm từ `N+1` xuống tối đa 2 query, và migration `0003` nâng cấp/hạ cấp sạch.
- Files touched: `ai_engine/requirements.txt`, `server/routers/budgets.py`, `server/routers/admin.py`, `server/models/transaction.py`, `server/models/notification.py`, `server/services/system_settings.py`, `server/db/init_db.py`, `server/main.py`, `server/alembic/versions/0003_add_performance_indexes.py`, `server/tests/test_performance_optimizations.py`.

## 24. [ ] Nút Kiểm tra SMTP Thực tế, Rate Limiting Auth & Siết CORS theo `.env`
- What to do: Thêm endpoint `POST /api/v1/admin/settings/test-smtp` và nút **Gửi email kiểm tra** ngay tại tab SMTP trong `/admin/settings` để Admin xác thực cấu hình relay trực tiếp; áp dụng rate limiting (chống brute-force/spam) cho `/api/v1/auth/login`, `/api/v1/auth/forgot-password` và `/api/v1/auth/2fa/verify`; đọc `CORS_ORIGINS` từ biến môi trường thay cho cấu hình mở `allow_origins=["*"]`.
- Done when: Admin gửi được email kiểm tra trực tiếp từ `/admin/settings` có phản hồi lỗi/thành công cụ thể; vượt ngưỡng request auth liên tiếp trả `429 Too Many Requests`; unit test CORS & rate limit pass.
- Files touched: `server/routers/admin.py`, `server/routers/auth.py`, `server/main.py`, `client/src/app/admin/settings/page.tsx`, `client/src/services/api.ts`, `.env.example`, `server/tests/`.

## 25. [ ] Giao dịch Định kỳ (Recurring Transactions) & Xuất CSV/Excel Sổ giao dịch User
- What to do: Bổ sung tính năng thiết lập giao dịch định kỳ hàng tuần/hàng tháng (lương, tiền nhà, hóa đơn cố định) kèm nút ghi nhận nhanh hoặc job định kỳ an toàn; đồng thời thêm endpoint `GET /api/v1/transactions/export` (CSV/Excel UTF-8 BOM theo bộ lọc hiện tại) và nút Xuất báo cáo ngay trên `/transactions` phía User Portal.
- Done when: User tạo/quản lý được mẫu giao dịch định kỳ và tải được tệp CSV/Excel sổ giao dịch cá nhân lọc đúng khoảng ngày/ví/danh mục với đầy đủ tiếng Việt không lỗi font.
- Files touched: `server/models/`, `server/routers/transactions.py`, `server/services/csv_export.py`, `server/alembic/versions/`, `client/src/app/transactions/page.tsx`, `client/src/services/api.ts`, `server/tests/`.

## 26. [x] Đồng bộ Tr-Save UI Primitives cho User Settings, Auth & Modals + QR Code 2FA Nội bộ
- What to do: Nâng cấp `client/src/app/settings/page.tsx`, `client/src/app/login/page.tsx`, `client/src/app/register/page.tsx`, `client/src/components/admin/AdminGuard.tsx`, `AddTransactionModal.tsx` (`TransactionFormModal.tsx`) và `OCRScanModal.tsx` sang sử dụng thống nhất các UI primitives (`Card`, `Button`, `StatusBadge`, `EmptyState`, `SectionHeader`) để đồng nhất 100% giữa User Portal và Admin Portal; đồng thời bổ sung bộ sinh mã QR SVG nội bộ (`utils/qrCode.ts` + `components/ui/QrCodeSvg.tsx`, không gửi secret ra dịch vụ ngoài) từ `otpauth_uri` trong giao diện thiết lập 2FA ở `/settings` và `/login`.
- Done when: Toàn bộ trang User, Auth, Guard và Modal hiển thị đồng nhất theo chuẩn Tr-Save ở cả Light/Dark Mode, quét trực tiếp được mã QR 2FA bằng Google Authenticator/Authy, 0 tràn ngang từ `360px–1440px`.
- Files touched: `client/src/utils/qrCode.ts`, `client/src/components/ui/QrCodeSvg.tsx`, `client/src/app/settings/page.tsx`, `client/src/app/login/page.tsx`, `client/src/app/register/page.tsx`, `client/src/components/admin/AdminGuard.tsx`, `client/src/components/modals/AddTransactionModal.tsx`, `client/src/components/modals/TransactionFormModal.tsx`, `client/src/components/modals/OCRScanModal.tsx`.

## 27. [ ] Xử lý Sạch ESLint Warnings & Bổ sung Kiểm thử E2E Tự động vào CI
- What to do: Dọn sạch toàn bộ 6 cảnh báo ESLint hiện tại (import/biến chưa dùng ở `AdminGuard.tsx`, `CategoryIcon.tsx` và quy tắc `@next/next/no-location-assign-relative-destination` ở `client/src/services/api.ts`) để `npm run lint` đạt `0 errors, 0 warnings`; bổ sung job smoke E2E (Playwright headless) vào `.github/workflows/ci.yml` kiểm tra đăng nhập, chế độ bảo trì và không tràn ngang trên viewport `360px`.
- Done when: `npm run lint --prefix client` thoát mã `0` với `0 warnings` và workflow CI chạy thêm bước E2E smoke test tự động xanh.
- Files touched: `client/src/components/admin/AdminGuard.tsx`, `client/src/components/common/CategoryIcon.tsx`, `client/src/services/api.ts`, `.github/workflows/ci.yml`.
