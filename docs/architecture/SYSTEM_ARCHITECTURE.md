# Đặc tả Kiến trúc Hệ thống - Budgetly

Tài liệu thiết kế kiến trúc hệ thống cho ứng dụng **Budgetly (Nền tảng Quản lý Tài chính Cá nhân Thông minh)**.

---

## 1. Tổng quan Kiến trúc

Budgetly được thiết kế theo mô hình **Kiến trúc Monorepo hướng Microservice**, tách biệt rõ ràng giữa phân hệ giao diện (`Client Frontend`), phân hệ nghiệp vụ lõi (`Core Backend API`), microservice trí tuệ nhân tạo (`AI Engine Microservice`) và cơ sở dữ liệu quan hệ (`PostgreSQL Database`).

### Nguyên tắc thiết kế cốt lõi:
1. **Tách rời AI Engine:** Tách microservice AI khỏi Core Backend giúp mở rộng độc lập và tránh các tác vụ xử lý nặng (`OCR`, `LLM inference`) làm chậm luồng CRUD tài chính thông thường.
2. **Core Backend phi trạng thái (`Stateless`):** Xác thực người dùng bằng chuẩn `JWT` (`JSON Web Token`), dễ dàng mở rộng nhiều instance.
3. **Một nguồn dữ liệu duy nhất (`Single Source of Truth`):** PostgreSQL lưu trữ tập trung toàn bộ dữ liệu giao dịch, tài khoản, phân quyền RBAC, nhật ký kiểm toán và cấu hình hệ thống.

---

## 2. Sơ đồ Kiến trúc Hệ thống

```mermaid
graph TB
    subgraph Client_Layer ["Frontend Client (Port 3000)"]
        UI["Next.js 16 App Router (TypeScript)"]
        CTX["Auth / Language / Theme Context"]
        TW["Tailwind CSS v4 (Tr-Save Design System)"]
    end

    subgraph Network_Layer ["Lớp Mạng & Giao tiếp"]
        CORS["CORS & Typed API Connector (api.ts)"]
    end

    subgraph Core_Backend ["Core Backend Service (Port 8000)"]
        FAST_CORE["FastAPI Core App + AuditMiddleware"]
        AUTH_MOD["JWT Authentication & RBAC Guard"]
        FIN_MOD["Nghiệp vụ Tài chính & Quản trị (Users, Wallets, Budgets, Admin)"]
        ORM["SQLAlchemy ORM + Alembic"]
    end

    subgraph AI_Service ["AI Engine Microservice (Port 8001)"]
        FAST_AI["FastAPI AI Engine App"]
        NLP_ENG["Module NLP (Phân tích văn bản & tiền tệ VNĐ)"]
        OCR_ENG["Module OCR (Gemini Vision + Fallback)"]
        STAT_ENG["Dự báo & Bất thường (Forecast / Z-Score ở Core)"]
    end

    subgraph Persistence_Layer ["Tầng Lưu trữ (Port 5432)"]
        PG[("PostgreSQL Database")]
    end

    subgraph External_APIs ["Dịch vụ bên ngoài"]
        LLM_API["Google Gemini API"]
    end

    UI -->|"HTTP / JSON (JWT)"| CORS
    CORS -->|"/api/v1/*"| FAST_CORE
    FAST_CORE -->|"HTTP nội bộ (AI_ENGINE_URL)"| FAST_AI
    FAST_CORE -->|"Đọc/Ghi dữ liệu"| ORM
    ORM -->|"SQL Connection"| PG
    FAST_AI -->|"Vision OCR JSON"| LLM_API
```

---

## 3. Sơ đồ Luồng Dữ liệu Tổng thể

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng (Client)
    participant Core as Core Backend (FastAPI :8000)
    participant AI as AI Engine (:8001)
    participant DB as PostgreSQL DB
    participant LLM as Gemini Vision API

    %% Trường hợp 1: CRUD thông thường
    User->>Core: GET /api/v1/transactions
    Core->>DB: Truy vấn transactions theo user_id
    DB-->>Core: Trả danh sách bản ghi SQL
    Core-->>User: HTTP 200 (APIResponse + meta)

    %% Trường hợp 2: Nhập liệu NLP thông minh
    User->>Core: POST /api/v1/ai/smart-input {"text": "trưa ăn bún 50k"}
    Core->>AI: POST /api/v1/ai/categorize
    AI-->>Core: Trả JSON {amount: 50000, category: "Food & Dining", confidence: 0.93}
    Core-->>User: HTTP 200 Parsed JSON (source: "ai_engine" | "local")
    User->>Core: POST /api/v1/transactions (Xác nhận lưu)
    Core->>DB: INSERT transactions & UPDATE số dư ví
    DB-->>Core: Thành công
    Core-->>User: HTTP 200/201
```

---

## 4. Phân tách Thành phần & Trách nhiệm

### 4.1. Frontend Client (`/client`)
- **Công nghệ:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Lucide Icons, hệ thống UI primitives (`client/src/components/ui/*`).
- **Trách nhiệm:**
  - Hiển thị giao diện responsive cho cả User Portal và Admin Portal trên mobile (`320px+`) và desktop (`1280px+`).
  - Quản lý trạng thái đăng nhập, theme Light/Dark, ngôn ngữ VI/EN và giao tiếp thống nhất qua `client/src/services/api.ts`.
  - Vẽ biểu đồ phân tích tài chính (Donut chart, biểu đồ cột nhóm theo thời gian).

### 4.2. Core Backend Service (`/server`)
- **Công nghệ:** Python 3.11+, FastAPI, SQLAlchemy ORM, Pydantic v2, Alembic, `bcrypt`, `pyjwt`.
- **Trách nhiệm:**
  - Xử lý toàn bộ nghiệp vụ tài chính (`wallets`, `categories`, `transactions`, `budgets`, `analytics`) và nghiệp vụ quản trị (`admin`, `rbac`, `notifications`, `audit-logs`, `system_settings`).
  - Xác thực JWT, bảo vệ phân quyền RBAC và tự động ghi `audit_logs` cho mọi HTTP method thay đổi dữ liệu.
  - Bảo toàn tính toàn vẹn số dư ví khi thêm, sửa, xóa giao dịch hoặc chuyển tiền giữa các ví.

### 4.3. AI Engine Microservice (`/ai_engine`)
- **Công nghệ:** Python 3.11+, FastAPI, Pydantic, `urllib` REST adapter cho Google Gemini Vision API.
- **Trách nhiệm:**
  - **Dịch vụ phân loại NLP (`/api/v1/ai/categorize`):** Tách số tiền VNĐ, phân loại danh mục, trả về độ tin cậy.
  - **Dịch vụ quét hóa đơn OCR (`/api/v1/ai/ocr-receipt`):** Gửi ảnh qua Gemini Vision với chuỗi fallback model và trả về dữ liệu chuẩn hóa.
- **Cơ chế gọi:** Core Backend gọi AI Engine qua `AI_ENGINE_URL` (`server/services/ai_engine.py`). Nếu AI Engine chưa sẵn sàng hoặc quá timeout, Core API dùng logic fallback nội bộ (`source="local"`).

### 4.4. Tầng Cơ sở dữ liệu (`/server/models`)
- **Công nghệ:** PostgreSQL 15+ (có SQLite fallback cho môi trường test/local).
- **Trách nhiệm:** Lưu trữ bền vững toàn bộ dữ liệu với giao dịch ACID đảm bảo an toàn tài chính.

---

## 5. Kiến trúc Bảo mật

1. **Xác thực JWT (`JSON Web Token`):** Ký bằng `HS256` với `SECRET_KEY`; cấu hình thời hạn qua `ACCESS_TOKEN_EXPIRE_DAYS`. Từ chối tài khoản bị khóa (`is_active = false`) ở cả bước login lẫn mỗi request.
2. **Mã hóa mật khẩu:** Băm mật khẩu bằng `bcrypt` kèm salt trước khi lưu DB; không bao giờ lưu hay trả về mật khẩu gốc.
3. **Cô lập dữ liệu người dùng (`Tenant/User Isolation`):** Mọi truy vấn dữ liệu cá nhân đều lọc theo `user_id = current_user.id`.
4. **RBAC & Bảo mật biến môi trường:** Kiểm tra quyền quản trị (`require_admin` / ma trận `role_permissions`), kiểm soát CORS và quản lý bí mật (`GEMINI_API_KEY`, `SECRET_KEY`) qua tệp `.env` đã được đưa vào `.gitignore`.
