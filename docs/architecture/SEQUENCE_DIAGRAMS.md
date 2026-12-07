# Đặc tả Biểu đồ Tuần tự (Sequence Diagrams) - Budgetly

Tài liệu này mô tả chi tiết các biểu đồ tuần tự theo dòng thời gian giữa các thành phần của hệ thống **Budgetly** cho những kịch bản cốt lõi.

---

## 1. Kịch bản 1: Đăng nhập & Xác thực JWT (`Authentication Flow`)

Mô tả quy trình người dùng gửi thông tin đăng nhập, Core Backend kiểm tra mật khẩu băm `bcrypt` và cấp phát `JWT Token`.

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant Client as Client (Next.js)
    participant Server as Core Server (FastAPI)
    participant DB as PostgreSQL DB

    User->>Client: 1. Nhập Email & Password -> Nhấn "Đăng nhập"
    Client->>Server: 2. POST /api/v1/auth/login {email, password}
    Server->>DB: 3. SELECT * FROM users WHERE email = :email
    DB-->>Server: 4. Trả thông tin user, is_active & password_hash
    
    alt Sai mật khẩu, không tồn tại hoặc tài khoản bị khóa
        Server-->>Client: 5a. HTTP 401/403 {detail: "Incorrect email or password..."}
        Client-->>User: 6a. Hiển thị thông báo lỗi trên giao diện
    else Đăng nhập hợp lệ
        Server->>Server: 5b. Xác minh bcrypt hash & Tạo JWT Token
        Server-->>Client: 6b. HTTP 200 OK {access_token, user}
        Client->>Client: 7. Lưu access_token vào localStorage
        Client-->>User: 8. Chuyển hướng sang Bảng điều khiển
    end
```

---

## 2. Kịch bản 2: Nhập giao dịch tự động bằng NLP (`NLP Smart Input Flow`)

Mô tả quy trình người dùng nhập câu ngôn ngữ tự nhiên, Core API gọi AI Engine phân tích ngữ nghĩa và trả dữ liệu giao dịch có cấu trúc.

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant Client as Client (Next.js)
    participant Core as Core Backend (:8000)
    participant AI as AI Engine (:8001)
    participant DB as PostgreSQL DB

    User->>Client: 1. Gõ câu tự nhiên: "Hôm qua đổ xăng 50k" -> Nhấn Phân tích
    Client->>Core: 2. POST /api/v1/ai/smart-input {text}
    Core->>AI: 3. POST /api/v1/ai/categorize {description}
    AI-->>Core: 4. Trả JSON {amount: 50000, category: "Transportation", confidence: 0.94}
    Core-->>Client: 5. HTTP 200 OK kèm transaction_date, suggested_wallet, source
    
    alt confidence_score >= 0.75
        Client-->>User: 6a. Hiển thị bản xem trước để xác nhận lưu nhanh
        User->>Client: 7a. Nhấn "Xác nhận & Lưu"
    else confidence_score < 0.75
        Client-->>User: 6b. Mở form cho phép chỉnh sửa Ví, Danh mục, Ngày
        User->>Client: 7b. Kiểm tra/chỉnh sửa -> Nhấn "Lưu giao dịch"
    end

    Client->>Core: 8. POST /api/v1/transactions
    Core->>DB: 9. INSERT transactions & UPDATE số dư ví
    DB-->>Core: 10. Thành công
    Core-->>Client: 11. HTTP 200 OK
    Client-->>User: 12. Cập nhật Bảng điều khiển
```

---

## 3. Kịch bản 3: Quét hóa đơn bằng OCR (`OCR Receipt Scan Flow`)

Mô tả quy trình tải ảnh hóa đơn lên hệ thống, AI Engine gọi Gemini Vision OCR để trích xuất và chuẩn hóa thành giao dịch tài chính.

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant Client as Client (Next.js)
    participant Core as Core Backend (:8000)
    participant AI as AI Engine (:8001)
    participant LLM as Gemini Vision API
    participant DB as PostgreSQL DB

    User->>Client: 1. Chọn ảnh hóa đơn -> Nhấn "Quét hóa đơn"
    Client->>Core: 2. POST /api/v1/ai/scan-receipt (multipart/form-data <= 5MB)
    Core->>AI: 3. POST /api/v1/ai/ocr-receipt
    AI->>LLM: 4. Gửi ảnh kèm JSON Prompt (kèm chuỗi fallback model)
    LLM-->>AI: 5. Trả JSON {merchant, total_amount, date, items, confidence}
    AI-->>Core: 6. Trả dữ liệu đã chuẩn hóa
    Core-->>Client: 7. HTTP 200 OK kèm suggested_category & source
    Client-->>User: 8. Hiển thị ảnh hóa đơn cạnh biểu mẫu đã điền sẵn
    
    User->>Client: 9. Đối chiếu & Nhấn "Lưu giao dịch"
    Client->>Core: 10. POST /api/v1/transactions
    Core->>DB: 11. INSERT transactions & UPDATE số dư ví
    DB-->>Core: 12. Thành công
    Core-->>Client: 13. HTTP 200 OK & làm mới số liệu
```

---

## 4. Kịch bản 4: Dự báo Chi tiêu & Phát hiện Bất thường AI

Mô tả quy trình Core Backend truy vấn dữ liệu lịch sử để tính tốc độ chi tiêu cuối tháng và phát hiện biến động bất thường bằng Z-Score.

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant Client as Client (Next.js)
    participant Core as Core Backend (:8000)
    participant DB as PostgreSQL DB

    User->>Client: 1. Mở Bảng điều khiển hoặc trang Phân tích
    Client->>Core: 2. GET /api/v1/ai/forecast & GET /api/v1/ai/insights
    Core->>DB: 3. Truy vấn chi tiêu tháng hiện tại, 6 tháng trước & hạn mức ngân sách
    DB-->>Core: 4. Trả về tập dữ liệu chuỗi thời gian
    Core->>Core: 5. Tính projected_month_end & Z-Score từng danh mục
    
    alt Phát hiện bất thường hoặc nguy cơ vượt ngân sách
        Core->>DB: 6a. Ghi cảnh báo vào bảng ai_insights_log
        Core-->>Client: 7a. HTTP 200 {is_at_risk: true / anomalies: [...]}
        Client-->>User: 8a. Hiển thị thẻ cảnh báo AI trên Dashboard / Analytics
    else Chi tiêu ổn định
        Core-->>Client: 7b. HTTP 200 {is_at_risk: false / anomalies: []}
        Client-->>User: 8b. Hiển thị trạng thái ngân sách an toàn
    end
```
