# Hướng dẫn Sử dụng - Budgetly

> **Hướng dẫn sử dụng chi tiết dành cho Người dùng cuối & Hội đồng đánh giá**  
> **Ứng dụng:** Budgetly - Nền tảng Quản lý Tài chính Cá nhân Thông minh  

---

## 1. Bắt đầu sử dụng (Đăng ký & Đăng nhập)

### Bước 1: Mở ứng dụng
Truy cập địa chỉ ứng dụng trên trình duyệt web: `http://localhost:3000`.

### Bước 2: Đăng ký tài khoản
1. Tại màn hình Đăng nhập, nhấn liên kết **"Chưa có tài khoản? Đăng ký ngay"**.
2. Nhập **Họ và tên**, **Email** và **Mật khẩu** (tối thiểu 6 ký tự).
3. Nhấn **"Đăng ký"**. Hệ thống sẽ tự động tạo tài khoản, bộ danh mục mặc định và một ví **"Cash Wallet"** cho bạn.

### Bước 3: Đăng nhập
1. Nhập Email và Mật khẩu vừa đăng ký (hoặc dùng nút đăng nhập nhanh tài khoản Demo nếu kiểm thử).
2. Nhấn **"Đăng nhập"** để vào **Bảng điều khiển**.

---

## 2. Quản lý Ví & Danh mục (`Wallets & Categories`)

### 2.1. Thêm và quản lý Ví tài chính
1. Trên thanh điều hướng, chọn **"Ví tiền"** (`/wallets`).
2. Nhấn nút **"+ Thêm ví mới"** để tạo ví (ví dụ: *Vietcombank ATM*, *Ví MoMo*), chọn đơn vị tiền tệ và nhập **Số dư ban đầu**.
3. Bạn cũng có thể bấm nút **Sửa ví** để đổi tên/số dư/tiền tệ, **Chuyển tiền** giữa hai ví hoặc **Xóa ví**.

### 2.2. Quản lý Danh mục thu chi
1. Vào mục **"Danh mục"** (`/categories`).
2. Xem danh sách danh mục mặc định của hệ thống (*Ăn uống, Di chuyển, Mua sắm,...*).
3. Nhấn **"+ Thêm danh mục cá nhân"** để tạo danh mục riêng (ví dụ: *Thú cưng*), đồng thời có thể sửa hoặc xóa các danh mục cá nhân chưa phát sinh giao dịch.

---

## 3. Ghi chép Giao dịch Thu/Chi (`Transaction Entry`)

Budgetly cung cấp **3 cách nhập liệu linh hoạt**:

### 🔹 Cách 1: Nhập liệu bằng Ngôn ngữ Tự nhiên (`AI NLP` - Khuyên dùng)
1. Tại Bảng điều khiển, tìm khung **"Nhập liệu bằng ngôn ngữ tự nhiên"**.
2. Gõ câu tự nhiên kèm ngày hoặc tên ví nếu muốn:  
   *Ví dụ:*
   - `"Đổ xăng 50k"`
   - `"Hôm qua ăn trưa phở bò 45k ví tiền mặt"`
   - `"Mua đồ Shopee 250k ngày 01/12"`
3. Nhấn **Enter** hoặc nút **Phân tích**.
4. AI tự động trích xuất số tiền, danh mục, ngày và gợi ý ví để bạn kiểm tra và lưu chỉ với 1 lần bấm.

### 🔹 Cách 2: Quét hóa đơn bằng AI OCR (`Upload Receipt Photo`)
1. Nhấn nút **"Quét hóa đơn"** trên thanh công cụ.
2. Chọn tệp ảnh hóa đơn mua hàng (`JPG`/`PNG`, tối đa `5MB`).
3. Chờ AI trích xuất thông tin cửa hàng, tổng tiền, ngày mua và danh sách món hàng.
4. Kiểm tra lại biểu mẫu đã điền sẵn cạnh ảnh hóa đơn gốc và nhấn **"Xác nhận & Lưu"**.

### 🔹 Cách 3: Nhập thủ công truyền thống
1. Nhấn nút **"+ Thêm giao dịch"**.
2. Nhập Số tiền, chọn Loại (`Thu nhập` / `Chi tiêu`), chọn Danh mục, Ví, Ngày giao dịch và Mô tả.
3. Nhấn **"Lưu giao dịch"**.

---

## 4. Quản lý Ngân sách & Xem AI Insights (`Budgets & AI Insights`)

### 4.1. Đặt ngân sách tháng
1. Vào mục **"Ngân sách"** (`/budgets`).
2. Chọn danh mục chi tiêu (ví dụ: *Ăn uống & Nhà hàng*) và nhập **Hạn mức hàng tháng** (ví dụ: `3,000,000₫`).
3. Nhấn **"Lưu ngân sách"**. Thanh tiến trình sẽ hiển thị tỷ lệ đã chi và cảnh báo khi đạt `>= 85%` hoặc `>= 100%`.

### 4.2. Theo dõi cảnh báo chi tiêu từ AI
- Quan sát thẻ **"Dự báo chi tiêu cuối tháng (AI Forecast)"** trên Bảng điều khiển để biết tốc độ chi tiêu hiện tại có vượt tổng hạn mức hay không.
- Vào **"Phân tích"** (`/analytics`) để xem các cảnh báo bất thường theo **Z-Score** so với trung bình 6 tháng gần nhất.

---

## 5. Xem Báo cáo & Phân tích Tài chính (`Analytics`)

1. Mở mục **"Phân tích"** (`/analytics`).
2. Xem các thẻ KPI tổng thu, tổng chi, dòng tiền ròng và tỷ lệ tiết kiệm tháng hiện tại.
3. Xem **Biểu đồ cơ cấu chi tiêu** theo danh mục và **Biểu đồ xu hướng Thu - Chi** theo ngày hoặc theo tháng.
