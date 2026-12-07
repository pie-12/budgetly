# AGENTS.md — Hướng dẫn làm việc cho AI Coding Agent (Budgetly)

Tài liệu này quy định nguyên tắc bắt buộc đối với mọi AI Agent / Coding Assistant khi khởi chạy và thực thi tác vụ trên repository **Budgetly**.

---

## 1. Cách thức tiến hành tác vụ (Task)

- Mỗi lần chỉ bắt tay vào làm **duy nhất 1 tác vụ**.
- Trước khi viết code, phải đọc kỹ mô tả tác vụ, điều kiện hoàn thành (`Done when`) và phạm vi tệp (`Files touched`) trong `docs/specs/task.md` cùng đặc tả liên quan trong `docs/specs/requirements.md`.
- Sau khi lập trình xong, phải tự đối chiếu và kiểm tra đầy đủ với **tất cả điều kiện hoàn thành** của tác vụ đó trong `docs/specs/task.md`.
- Khi đã đáp ứng đủ điều kiện hoàn thành và vượt qua các lệnh kiểm tra liên quan, **dừng lại ở đó**. Không tự ý chuyển sang tác vụ tiếp theo.
- **Không thêm các tính năng, trang, hoặc refactor ngoài phạm vi không được yêu cầu.**
- Nếu phát hiện thiếu sót từ phía backend/frontend khác với giả định của tác vụ (ví dụ API contract chưa có endpoint), ghi nhận rõ phần bị chặn và dừng lại, không tự ý giả lập dữ liệu như API thật.

---

## 2. Đọc ngữ cảnh & tuân thủ kiến trúc dự án

- **Đọc trước khi sửa:** Luôn đọc các file sẽ chỉnh sửa và kiểm tra `client/src/services/api.ts`, `server/schemas/**`, `server/routers/**` trước khi thay đổi.
- **Tôn trọng phân tách module:**
  - Frontend & API connector: `client/**` (mọi lời gọi HTTP phải đi qua `client/src/services/api.ts`, không tạo HTTP client riêng lẻ rải rác).
  - Core API Backend & Migrations: `server/**` (`routers/`, `schemas/`, `services/`, `models/`, `core/`, `db/`, `alembic/`, `tests/`).
  - AI Microservice: `ai_engine/**`.
- **Hướng dẫn Next.js 16:** Trước khi sửa sâu cấu hình hoặc App Router của Next.js, tham khảo thêm `client/AGENTS.md` và tài liệu nội bộ trong `client/node_modules/next/dist/docs/`. Không xóa khối `BEGIN/END:nextjs-agent-rules` trong `client/AGENTS.md`.
- **Tôn trọng API Envelope:** Mọi API Core trả về cấu trúc chuẩn `APIResponse` (`{ success, data, message, meta }`), ngoại trừ các endpoint stream/tải file như CSV export (`GET /api/v1/admin/transactions/export`). Không tự ý phá vỡ schema hợp đồng giữa backend và frontend.

---

## 3. Quy chuẩn UI/UX, Đa ngôn ngữ & Giao diện (Frontend)

- **Design System (Tr-Save Olive & Cream):** Sử dụng bảng màu đã định nghĩa trong `client/src/app/globals.css` (nền cream `#f5f3ec`, thanh điều hướng charcoal `#1f1f1a`, màu chủ đạo sage/olive `#7c8e64`, dark mode kích hoạt qua `@custom-variant dark (&:is(.dark, .dark *))`). Tái sử dụng các UI primitives sẵn có trong `client/src/components/ui/` (`Card`, `StatCard`, `SectionHeader`, `Pill`, `StatusBadge`, `ProgressBar`, `EmptyState`, `Skeleton`, `Button`) và `client/src/components/common/ResponsiveModal.tsx`.
- **Mobile-First & Zero Overflow:** Mọi trang User Portal và Admin Portal phải hiển thị gọn gàng trên màn hình điện thoại (`360px`, `375px`, `390px`, `414px`) và desktop (`768px+`, `1280px+`), không phát sinh cuộn ngang toàn trang (`scrollWidth <= viewportWidth`).
- **Đa ngôn ngữ (i18n) & Theme:** Hỗ trợ đầy đủ cả Tiếng Việt (`vi`) và Tiếng Anh (`en`) thông qua `LanguageContext`, viết đúng chuẩn viết hoa câu tiếng Việt (ví dụ: *Bảng điều khiển*, *Nhập liệu bằng ngôn ngữ tự nhiên*). Hỗ trợ cả Light Mode và Dark Mode.

---

## 4. Quy chuẩn Backend, AI Engine & Bảo mật

- **Cô lập dữ liệu người dùng (User Isolation):** Mọi query ví, giao dịch, ngân sách, phân tích đều phải lọc theo `current_user.id` (trừ endpoint quản trị được bảo vệ bởi `require_admin` / RBAC).
- **Bảo mật & Bí mật:** Không commit `.env`, API key (`GEMINI_API_KEY`, `SECRET_KEY`), token hay dữ liệu nhạy cảm. Mật khẩu luôn hash bằng `bcrypt`.
- **Khả năng chịu lỗi của AI Engine:** Mọi lời gọi từ `server` sang `ai_engine` phải có timeout, validate dữ liệu trả về bằng Pydantic và fallback an toàn khi thiếu key hoặc AI service tạm gián đoạn.
- **Bảo toàn comment & docstring:** Không xóa các comment, docstring, ghi chú giải thích hiện có không liên quan đến thay đổi của tác vụ.

---

## 5. Kiểm thử & Báo cáo trung thực

- Sau khi hoàn thành thay đổi code, chạy các lệnh kiểm tra phù hợp với phạm vi đã sửa:
  - Toàn hệ thống (nếu có venv): `pwsh -File scripts/check.ps1`
  - Backend: `python -m unittest discover -s server/tests -t .`
  - Frontend: `npx --prefix client tsc --noEmit`, ESLint trên các file đã sửa, và `npm run build --prefix client`
- **Không bịa kết quả kiểm thử:** Chỉ báo cáo "đạt/pass" đối với các lệnh kiểm tra thực sự đã chạy sau lần chỉnh sửa cuối cùng và quan sát thấy thoát với mã `0`. Nếu tác vụ chỉ làm UI trong lúc chờ endpoint backend chưa tồn tại, phải ghi rõ tên endpoint còn thiếu trong phần báo cáo và trên giao diện (không giả vờ đã nối dữ liệu thật).
