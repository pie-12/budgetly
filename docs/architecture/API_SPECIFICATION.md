# Đặc tả REST API - Budgetly

Tài liệu đặc tả các nhóm RESTful API endpoint của hệ thống **Budgetly** (tham chiếu schema trực tiếp tại `server/routers/` và Swagger `/docs`).

---

## 1. Quy ước Chung

- **Base URL:** `http://localhost:8000/api/v1` (Core API) | `http://localhost:8001/api/v1` (AI Microservice API)
- **Content-Type:** `application/json` (ngoại trừ API tải ảnh hóa đơn dùng `multipart/form-data` và API export CSV trả `text/csv`)
- **Xác thực (`Authentication`):** Chuẩn HTTP Bearer Token trong Header:
  ```http
  Authorization: Bearer <your_jwt_token>
  ```

### Định dạng Phản hồi Chuẩn (`APIResponse` Envelope)
#### Thành công (`200` / `201`):
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful",
  "meta": null
}
```

#### Lỗi (`4xx` / `5xx`):
```json
{
  "detail": "Incorrect email or password. Please try again."
}
```

---

## 2. Phân hệ Xác thực & Hồ sơ (`/auth`)

### 2.1. Đăng ký tài khoản
- **Endpoint:** `POST /auth/register`
- **Yêu cầu xác thực:** Không

#### Request Body:
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "full_name": "Nguyen Van A"
}
```

#### Response (`200 OK`):
```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "token_type": "bearer",
    "user": {
      "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "email": "user@example.com",
      "full_name": "Nguyen Van A",
      "created_at": "2026-09-15T10:00:00Z"
    }
  },
  "message": "Account created successfully. Welcome to Budgetly!"
}
```

---

### 2.2. Đăng nhập & Các API Tài khoản khác
- `POST /auth/login`: Đăng nhập bằng `{ email, password }`, trả JWT token.
- `GET /auth/me`: Lấy thông tin tài khoản hiện tại.
- `PUT /auth/profile`: Cập nhật `full_name`.
- `POST /auth/change-password`: Đổi mật khẩu (`current_password`, `new_password`).
- `GET /auth/preferences` & `PUT /auth/preferences`: Đọc/cập nhật tùy chọn `{ nlp_enabled, alerts_enabled, ocr_auto_tag }`.

---

## 3. Phân hệ Ví tài chính (`/wallets`)

- `GET /wallets`: Lấy danh sách ví của người dùng hiện tại.
- `POST /wallets`: Tạo ví mới (`{ name, balance, currency }`).
- `PUT /wallets/{wallet_id}`: Cập nhật tên, số dư hoặc đơn vị tiền tệ của ví (trùng tên trả `409`).
- `POST /wallets/transfer`: Chuyển tiền giữa hai ví (`{ from_wallet_id, to_wallet_id, amount }`; kiểm tra trùng ví / số dư không đủ trả `400`).
- `DELETE /wallets/{wallet_id}`: Xóa ví.

#### Ví dụ Response `GET /wallets` (`200 OK`):
```json
{
  "success": true,
  "data": [
    {
      "id": "11111111-1111-1111-1111-111111111111",
      "name": "Cash Wallet",
      "balance": "1500000.00",
      "currency": "VND",
      "updated_at": "2026-09-15T08:30:00Z"
    }
  ]
}
```

---

## 4. Phân hệ Giao dịch, Danh mục & Ngân sách

### 4.1. Danh sách Giao dịch (`GET /transactions`)
- **Yêu cầu xác thực:** Có (Bearer Token)
- **Tham số truy vấn (`Query Parameters`):**
  - `wallet_id` (tùy chọn): Lọc theo UUID ví.
  - `category_id` (tùy chọn): Lọc theo UUID danh mục.
  - `type` (tùy chọn): `INCOME` | `EXPENSE`.
  - `from_date` / `to_date` (tùy chọn): `YYYY-MM-DD`.
  - `q` (tùy chọn): Tìm kiếm theo mô tả giao dịch.
  - `page` (mặc định `1`), `page_size` (hoặc `limit`): Phân trang kèm thông tin trong `meta` (`total`, `page`, `page_size`, `pages`).

#### Ví dụ Response (`200 OK`):
```json
{
  "success": true,
  "data": [
    {
      "id": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      "wallet_id": "11111111-1111-1111-1111-111111111111",
      "category_id": "33333333-3333-3333-3333-333333333333",
      "wallet_name": "Cash Wallet",
      "category_name": "Food & Dining",
      "amount": "45000.00",
      "transaction_type": "EXPENSE",
      "transaction_date": "2026-09-15T07:30:00Z",
      "description": "Ăn sáng phở bò",
      "input_method": "NLP",
      "ai_confidence_score": 0.95
    }
  ],
  "meta": {
    "total": 45,
    "page": 1,
    "page_size": 20,
    "pages": 3
  }
}
```

### 4.2. Tạo / Sửa / Xóa Giao dịch, Danh mục & Ngân sách
- `POST /transactions` & `PUT /transactions/{tx_id}` & `DELETE /transactions/{tx_id}`: Thêm, sửa (tự hoàn tác số dư ví cũ), xóa giao dịch.
- `GET /categories`, `POST /categories`, `PUT /categories/{id}`, `DELETE /categories/{id}`: Quản lý danh mục (từ chối trùng tên hoặc đang được tham chiếu bằng `409`).
- `GET /budgets`, `POST /budgets`, `DELETE /budgets/{id}`: Quản lý hạn mức ngân sách theo tháng.

---

## 5. Phân hệ AI Microservice & Phân tích (`/ai` & `/analytics`)

### 5.1. Phân tích Ngôn ngữ Tự nhiên (`POST /ai/smart-input` → `POST /ai/categorize`)
#### Request Body:
```json
{
  "text": "Hôm qua đổ xăng 50k ví tiền mặt"
}
```

#### Response (`200 OK`):
```json
{
  "success": true,
  "data": {
    "amount": 50000,
    "category": "Transportation",
    "type": "EXPENSE",
    "transaction_date": "2026-09-14",
    "suggested_wallet": "Cash Wallet",
    "description": "Đổ xăng",
    "confidence_score": 0.92,
    "source": "ai_engine"
  }
}
```

### 5.2. Quét hóa đơn OCR (`POST /ai/scan-receipt` → `POST /ai/ocr-receipt`)
- **Content-Type:** `multipart/form-data` (`file`: ảnh `PNG`/`JPG` tối đa `5MB`)
- **Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "merchant": "WinMart Supermarket",
    "total_amount": 185000,
    "date": "2026-09-15",
    "suggested_category": "Shopping",
    "items": ["Sữa tươi", "Bánh mì"],
    "confidence_score": 0.88,
    "source": "ai_engine"
  }
}
```

### 5.3. Dự báo, Bất thường & Chuỗi thời gian
- `GET /ai/forecast`: Dự báo tổng chi cuối tháng theo số ngày thực của tháng.
- `GET /ai/insights`: Phát hiện chi tiêu bất thường theo `z_score` trong 6 tháng gần nhất.
- `GET /analytics/summary` & `GET /analytics/timeseries?granularity=day|month`: Dữ liệu biểu đồ tổng quan và xu hướng dòng tiền.

---

## 6. Phân hệ Quản trị, Thông báo & Hệ thống (`/admin`, `/notifications`, `/system`)

- `GET /system/status`: Kiểm tra công khai trạng thái bảo trì (`maintenance_mode`) và phiên bản dịch vụ.
- `GET /health`: Kiểm tra tình trạng kết nối DB (`postgresql` / `sqlite`).
- `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/{id}/read`: Hộp thư thông báo của người dùng.
- `GET /admin/overview`: Thống kê tổng quan toàn hệ thống.
- `GET /users`, `POST /users`, `PUT /users/{id}`, `DELETE /users/{id}`, `PATCH /admin/users/{id}/status`, `PATCH /admin/users/{id}/role`: Quản trị tài khoản, khóa/mở khóa và gán vai trò.
- `GET /admin/roles`, `PUT /admin/roles`: Đọc và cập nhật ma trận phân quyền RBAC.
- `GET /admin/transactions`, `GET /admin/transactions/export`, `PATCH /admin/transactions/{id}/flag`: Giám sát, xuất CSV và gắn cờ giao dịch.
- `GET /admin/notifications`, `POST /admin/notifications`: Phát thông báo toàn hệ thống (`ALL` | `ADMIN`).
- `GET /admin/audit-logs`: Tra cứu nhật ký kiểm toán các thao tác API.
- `GET /admin/settings`, `PUT /admin/settings`: Cấu hình `maintenance_mode`, `ai_model`, `ocr_confidence_threshold`, `smtp_*`, `two_factor_required`.
