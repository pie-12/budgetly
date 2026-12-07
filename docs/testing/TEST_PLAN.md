# Kế hoạch Kiểm thử Tổng thể & Đảm bảo Chất lượng - Budgetly

Tài liệu đặc tả Kế hoạch Kiểm thử (`Test Plan`) & Đảm bảo Chất lượng phần mềm (`QA`) cho dự án **Budgetly**.

---

## 1. Chiến lược & Mục tiêu Kiểm thử (`Testing Strategy`)

Chiến lược kiểm thử của hệ thống Budgetly áp dụng mô hình **Tháp kiểm thử (Testing Pyramid)** gồm 4 tầng:

```text
        / \
       / UAT \          -> Kiểm thử chấp nhận người dùng (Test case thủ công)
      /-------\
     / Integration \    -> Kiểm thử tích hợp API Endpoint & DB (unittest/TestClient + HTTPX)
    /---------------\
   /   AI Benchmark  \  -> Đánh giá độ chính xác NLP & OCR trên tập mẫu
  /---------------------\
 /       Unit Test       \ -> Kiểm thử logic nghiệp vụ, validate Schema & Utilities
/-------------------------\
```

---

## 2. Môi trường & Công cụ Kiểm thử

| Tầng kiểm thử | Phân hệ | Công cụ / Thư viện sử dụng |
| :--- | :--- | :--- |
| **Unit Test** | Core Server (`/server`) | `unittest`, `TestClient` (Starlette), `SQLAlchemy Test Database (SQLite)` |
| **Unit Test** | AI Engine (`/ai_engine`) | `unittest`, `unittest.mock`, fixture ảnh `sample_receipt.png` |
| **Frontend Check** | Client (`/client`) | `tsc --noEmit`, `ESLint`, `npm run build` (Next.js production build) |
| **API Integration** | Core Backend API | `server/tests/test_api_smoke.py` (`TestClient`), `Invoke-RestMethod` / `curl` |
| **Responsive & E2E** | Toàn hệ thống | Kiểm thử trình duyệt thực trên viewport `360px–1440px` (User & Admin Portal) |
| **UAT (Chấp nhận)** | Toàn hệ thống | Kiểm thử thủ công trên trình duyệt theo các kịch bản UAT |

---

## 3. Ma trận Kiểm thử Tích hợp API

Các kịch bản kiểm thử tự động nằm trong thư mục `server/tests/` (hiện đạt 213 test cases khi chạy `python -m unittest discover -s server/tests -t .`):

| Mã Test Case | Phân hệ | Tên kịch bản | Đầu vào | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| **TC-AUTH-01** | Auth | Đăng ký thành công | Email hợp lệ, mật khẩu `>= 6` ký tự | HTTP `200`/`201`, trả JWT token, tạo `Cash Wallet` và 6 danh mục mặc định |
| **TC-AUTH-02** | Auth | Đăng ký trùng Email | Email đã tồn tại trong DB | HTTP `400 Bad Request`, thông báo lỗi email đã được sử dụng |
| **TC-AUTH-03** | Auth | Đăng nhập đúng thông tin | Đúng Email & Mật khẩu | HTTP `200 OK`, trả về `access_token` JWT hợp lệ |
| **TC-AUTH-04** | Auth | Đăng nhập sai Mật khẩu | Sai mật khẩu | HTTP `401 Unauthorized` |
| **TC-WAL-01** | Wallet | Tạo/Sửa/Chuyển tiền Ví | Tạo ví, `PUT /wallets/{id}`, `POST /wallets/transfer` | Cập nhật đúng số dư DB, từ chối trùng tên (`409`) và vượt số dư (`400`) |
| **TC-TX-01** | Transaction | Thêm/Sửa/Xóa Giao dịch | `POST/PUT/DELETE /transactions` | Tự động cộng/trừ/hoàn tác chính xác số dư ví |
| **TC-AI-01** | AI Engine | Phân tích câu NLP | `"Đổ xăng 50k hôm qua"` | Trả `amount: 50000`, `category: "Transportation"`, `transaction_date` đúng ngày hôm qua |
| **TC-AI-02** | AI Engine | Quét ảnh hóa đơn OCR | Tệp ảnh `sample_receipt.png` | Trả cấu trúc JSON hợp lệ (hoặc fallback demo khi thiếu key), từ chối file > 5MB (`413`) |
| **TC-ADM-01** | Admin/RBAC | Bảo vệ route Admin & RBAC | User thường gọi `/admin/*` | HTTP `403 Forbidden`; thiếu/sai token trả `401 Unauthorized` |

---

## 4. Kịch bản Kiểm thử Độ chính xác NLP (Minh họa)

```python
# Ví dụ đánh giá phân tích NLP
BENCHMARK_DATA = [
    ("Ăn sáng phở bò 45k", 45000, "Food & Dining"),
    ("Đổ xăng xe máy 50000đ", 50000, "Transportation"),
    ("Mua quần áo Zara 1.2tr", 1200000, "Shopping"),
    ("Tiền điện tháng 9 hết 850k", 850000, "Utilities"),
    ("Nhận lương tháng 9 là 15 triệu", 15000000, "Salary & Income"),
]
```

---

## 5. Ma trận Kiểm thử Chấp nhận Thủ công (UAT)

Phục vụ demo và kiểm tra thực tế trên giao diện:

### Kịch bản UAT-01: Đăng ký & Khởi tạo tài chính ban đầu
1. **Thao tác:** Người dùng mở Web App -> nhấn *"Đăng ký"* -> nhập email `student@example.com` và mật khẩu -> nhấn *"Tạo tài khoản"*.
2. **Kết quả kỳ vọng:** Đăng ký thành công và vào thẳng Bảng điều khiển. Trang Ví tiền hiển thị sẵn *"Cash Wallet"* với số dư `0 ₫`.

### Kịch bản UAT-02: Nhập liệu tự động qua AI NLP
1. **Thao tác:** Tại khung *"Nhập liệu bằng ngôn ngữ tự nhiên"* trên Bảng điều khiển, nhập *"hôm qua mua trà sữa 50k"* và nhấn **Phân tích**.
2. **Kết quả kỳ vọng:**
   - Hiển thị số tiền `50,000 ₫`, danh mục *Ăn uống & Nhà hàng* (`Food & Dining`) và ngày hôm qua.
   - Sau khi xác nhận lưu, số dư ví tương ứng tự động giảm `50,000 ₫` và biểu đồ cơ cấu chi tiêu được cập nhật.

### Kịch bản UAT-03: Cảnh báo vượt Ngân sách & Bất thường
1. **Thao tác:** Thiết lập ngân sách *Ăn uống* = `1,000,000 ₫/tháng`. Nhập chuỗi giao dịch ăn uống đạt `950,000 ₫` ngay trong tuần thứ 2 của tháng.
2. **Kết quả kỳ vọng:** Thẻ cảnh báo **AI Forecast** trên Bảng điều khiển chuyển sang trạng thái cảnh báo rủi ro vượt hạn mức cuối tháng, thanh tiến trình ngân sách hiển thị mức cảnh báo.
