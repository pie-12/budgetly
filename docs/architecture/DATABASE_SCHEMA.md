# Đặc tả Lược đồ Cơ sở Dữ liệu - Budgetly

Tài liệu thiết kế chi tiết lược đồ cơ sở dữ liệu quan hệ cho hệ thống **Budgetly** (tương ứng các model trong `server/models/` và migration baseline `server/alembic/versions/0001_initial_schema.py`).

---

## 1. Sơ đồ Thực thể Quan hệ (ERD)

```mermaid
erDiagram
    USERS ||--o{ WALLETS : "so huu"
    USERS ||--o{ CATEGORIES : "tuy chinh"
    USERS ||--o{ BUDGETS : "thiet lap"
    USERS ||--o{ AI_INSIGHTS_LOG : "nhan canh bao"
    USERS ||--o{ NOTIFICATION_READS : "da doc"
    USERS ||--o{ AUDIT_LOGS : "thao tac"

    WALLETS ||--o{ TRANSACTIONS : "chua"
    CATEGORIES ||--o{ TRANSACTIONS : "phan loai"
    CATEGORIES ||--o{ BUDGETS : "ap dung cho"
    NOTIFICATIONS ||--o{ NOTIFICATION_READS : "trang thai doc"

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string role "user | premium | admin"
        boolean is_active
        boolean nlp_enabled
        boolean alerts_enabled
        boolean ocr_auto_tag
        timestamp created_at
        timestamp updated_at
    }

    WALLETS {
        uuid id PK
        uuid user_id FK
        string name
        decimal balance
        string currency
        timestamp created_at
        timestamp updated_at
    }

    CATEGORIES {
        uuid id PK
        uuid user_id FK
        string name
        string type "INCOME | EXPENSE"
        string icon
        string color
        boolean is_default
        timestamp created_at
    }

    TRANSACTIONS {
        uuid id PK
        uuid wallet_id FK
        uuid category_id FK
        decimal amount
        string transaction_type "INCOME | EXPENSE"
        timestamp transaction_date
        text description
        string input_method "MANUAL | NLP | OCR"
        float ai_confidence_score
        boolean is_flagged
        text flag_reason
        timestamp created_at
    }

    BUDGETS {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        decimal amount_limit
        string month_year "YYYY-MM"
        timestamp created_at
    }

    AI_INSIGHTS_LOG {
        uuid id PK
        uuid user_id FK
        string insight_type
        text message
        jsonb metrics_data
        boolean is_read
        timestamp created_at
    }
```

---

## 2. Đặc tả Chi tiết Các Bảng

### 2.1. Bảng `users` (Quản lý người dùng & tùy chọn)
Lưu thông tin tài khoản, vai trò RBAC, trạng thái hoạt động và tùy chọn AI cá nhân.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Mã định danh duy nhất của người dùng |
| `email` | `VARCHAR(255)` | `NOT NULL, UNIQUE` | Địa chỉ email đăng nhập |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Chuỗi mật khẩu đã băm (`bcrypt`) |
| `full_name` | `VARCHAR(100)` | `NULLABLE` | Họ và tên hiển thị |
| `role` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'user'` | Vai trò hệ thống (`user`, `premium`, `admin`) |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Trạng thái hoạt động (khóa nếu `false`) |
| `nlp_enabled` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Bật/tắt nhập liệu thông minh NLP |
| `alerts_enabled` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Bật/tắt cảnh báo vượt ngân sách |
| `ocr_auto_tag` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Bật/tắt tự gắn nhãn khi quét hóa đơn OCR |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Thời điểm tạo tài khoản |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | Thời điểm cập nhật hồ sơ |

---

### 2.2. Bảng `wallets` (Ví tài chính)
Lưu các nguồn tiền/ví thuộc sở hữu của từng người dùng.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Mã định danh ví |
| `user_id` | `UUID` | `NOT NULL, FK -> users(id) ON DELETE CASCADE` | Chủ sở hữu ví |
| `name` | `VARCHAR(100)` | `NOT NULL` | Tên ví (ví dụ: `Cash Wallet`, `Vietcombank`) |
| `balance` | `DECIMAL(15,2)` | `NOT NULL, DEFAULT 0.00` | Số dư hiện tại |
| `currency` | `VARCHAR(10)` | `NOT NULL, DEFAULT 'VND'` | Đơn vị tiền tệ (`VND`, `USD`) |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Thời điểm tạo ví |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | Thời điểm cập nhật số dư |

---

### 2.3. Bảng `categories` (Danh mục Thu/Chi)
Lưu các danh mục phân loại giao dịch (cả danh mục mặc định và danh mục cá nhân).

| Tên cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Mã định danh danh mục |
| `user_id` | `UUID` | `NULLABLE, FK -> users(id) ON DELETE CASCADE` | Chủ sở hữu danh mục |
| `name` | `VARCHAR(100)` | `NOT NULL` | Tên danh mục (`Food & Dining`, `Salary & Income`,...) |
| `type` | `VARCHAR(20)` | `NOT NULL` | Phân loại (`INCOME` hoặc `EXPENSE`) |
| `icon` | `VARCHAR(50)` | `NULLABLE` | Biểu tượng hiển thị trên UI |
| `color` | `VARCHAR(20)` | `NULLABLE` | Mã/tên màu hiển thị |
| `is_default` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Đánh dấu danh mục mặc định hệ thống |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Thời điểm tạo |

---

### 2.4. Bảng `transactions` (Giao dịch Thu/Chi)
Lưu chi tiết từng giao dịch phát sinh kèm trạng thái kiểm duyệt rủi ro của Admin.

| Tên cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Mã định danh giao dịch |
| `wallet_id` | `UUID` | `NOT NULL, FK -> wallets(id) ON DELETE CASCADE` | Ví thực hiện giao dịch |
| `category_id` | `UUID` | `NULLABLE, FK -> categories(id)` | Danh mục giao dịch |
| `amount` | `DECIMAL(15,2)` | `NOT NULL` | Số tiền giao dịch (`> 0`) |
| `transaction_type` | `VARCHAR(20)` | `NOT NULL` | Loại giao dịch (`INCOME` hoặc `EXPENSE`) |
| `transaction_date` | `TIMESTAMP` | `NOT NULL` | Ngày phát sinh giao dịch |
| `description` | `TEXT` | `NULLABLE` | Ghi chú/mô tả chi tiết |
| `input_method` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'MANUAL'` | Phương thức nhập (`MANUAL`, `NLP`, `OCR`) |
| `ai_confidence_score` | `FLOAT` | `NULLABLE` | Điểm tin cậy từ AI (`0.0` – `1.0`) |
| `is_flagged` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Trạng thái gắn cờ rủi ro bởi Admin |
| `flag_reason` | `TEXT` | `NULLABLE` | Lý do gắn cờ cảnh báo |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Thời điểm ghi vào DB |

---

### 2.5. Bảng `budgets` (Hạn mức Ngân sách)
Lưu hạn mức chi tiêu tối đa theo danh mục trong từng tháng (`YYYY-MM`).

| Tên cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Mã định danh ngân sách |
| `user_id` | `UUID` | `NOT NULL, FK -> users(id) ON DELETE CASCADE` | Người dùng thiết lập |
| `category_id` | `UUID` | `NOT NULL, FK -> categories(id) ON DELETE CASCADE` | Danh mục áp dụng |
| `amount_limit` | `DECIMAL(15,2)` | `NOT NULL` | Số tiền hạn mức tháng |
| `month_year` | `VARCHAR(7)` | `NOT NULL` | Tháng áp dụng (`YYYY-MM`) |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Thời điểm tạo |

---

### 2.6. Bảng `ai_insights_log` (Lịch sử Cảnh báo AI)
Lưu các cảnh báo dự báo hoặc phát hiện bất thường chi tiêu (Z-score).

| Tên cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Mã cảnh báo AI |
| `user_id` | `UUID` | `NOT NULL, FK -> users(id) ON DELETE CASCADE` | Người dùng nhận cảnh báo |
| `insight_type` | `VARCHAR(50)` | `NOT NULL` | Loại cảnh báo (`ANOMALY_DETECTED`,...) |
| `message` | `TEXT` | `NOT NULL` | Nội dung cảnh báo |
| `metrics_data` | `JSONB` / `JSON` | `NULLABLE` | Dữ liệu chỉ số kỹ thuật kèm theo |
| `is_read` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Trạng thái đã đọc |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Thời điểm tạo |

---

### 2.7. Các bảng Quản trị & Hệ thống (Alembic Baseline `0001_initial_schema`)
- **`role_permissions`**: Lưu ma trận phân quyền RBAC (`role`, `permission`, `allowed`) cho 3 vai trò (`user`, `premium`, `admin`) và 10 quyền hạn.
- **`notifications` & `notification_reads`**: Lưu thông báo broadcast hệ thống (`audience`: `ALL` | `ADMIN`) và trạng thái đã đọc theo từng tài khoản.
- **`audit_logs`**: Ghi nhận tự động các yêu cầu API thay đổi dữ liệu (`user_id`, `action`, `path`, `status_code`, `client_ip`, `created_at`).
- **`system_settings`**: Lưu cấu hình hệ thống dạng khóa-giá trị (`maintenance_mode`, `ai_model`, `ocr_confidence_threshold`, `smtp_host`, `smtp_port`, `smtp_user`, `two_factor_required`).

---

## 3. Chỉ mục Tối ưu Truy vấn (`Indexes Specification`)

```sql
-- 1. Tối ưu tra cứu giao dịch theo ví/danh mục và thời gian
CREATE INDEX idx_transactions_wallet_date ON transactions(wallet_id, transaction_date DESC);
CREATE INDEX idx_transactions_category_date ON transactions(category_id, transaction_date DESC);

-- 2. Tối ưu lọc ngân sách theo user và tháng
CREATE INDEX idx_budgets_user_month ON budgets(user_id, month_year);

-- 3. Chỉ mục danh mục người dùng
CREATE INDEX idx_categories_user ON categories(user_id);
```
