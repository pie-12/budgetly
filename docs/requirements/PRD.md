# Tài liệu Yêu cầu Sản phẩm (PRD) - Budgetly

| Thông tin | Chi tiết |
| :--- | :--- |
| **Tên dự án** | Budgetly - Nền tảng Quản lý Tài chính Cá nhân Thông minh |
| **Phiên bản** | 1.0.0 (Đồ án Học phần) |
| **Ngày tạo** | 15/09/2026 |
| **Tác giả** | Nguyễn Tùng Lâm (23IT138), Lê Hữu Anh Tú (23IT294) |
| **Trạng thái** | Đã phê duyệt |

---

## 1. Tổng quan sản phẩm (Product Overview)

### 1.1. Tầm nhìn
Budgetly là ứng dụng quản lý tài chính cá nhân thế hệ mới ứng dụng Trí tuệ nhân tạo (AI) nhằm loại bỏ rào cản lớn nhất mà người dùng gặp phải khi quản lý chi tiêu: **việc nhập liệu thủ công tốn nhiều thời gian và dễ gây nhàm chán**.

### 1.2. Tóm tắt giải pháp
Sản phẩm kết hợp ứng dụng quản lý tài chính quan hệ tiêu chuẩn (CRUD, Ví, Ngân sách, Báo cáo) với các microservice AI thông minh:
- **Nhập liệu tự động qua Văn bản/Giọng nói (`NLP`):** Hiểu ngôn ngữ tự nhiên để trích xuất số tiền, mục đích chi tiêu và tự động gán danh mục phù hợp.
- **Trích xuất hóa đơn tự động (`OCR`):** Đọc ảnh hóa đơn mua hàng và trích xuất tổng số tiền, ngày mua hàng và tên cửa hàng.
- **Dự báo chi tiêu & Cảnh báo thông minh:** Phân tích dữ liệu lịch sử để dự báo tổng chi tiêu cuối tháng và cảnh báo sớm nhằm tránh vượt hạn mức ngân sách.

---

## 2. Bài toán thực tế & Mục tiêu dự án

### 2.1. Bài toán thực tế
1. **Thao tác nhập liệu rườm rà:** Người dùng phải thực hiện 4–5 bước thủ công (chọn ví, nhập số tiền, chọn ngày, chọn danh mục, nhập mô tả) cho mỗi khoản chi phát sinh.
2. **Theo dõi bị động:** Phần lớn ứng dụng hiện nay chỉ thống kê các khoản chi đã xảy ra mà thiếu cảnh báo nguy cơ hụt tiền/vượt ngân sách trước khi kết thúc tháng.
3. **Phân loại thiếu chính xác:** Người dùng thường quên hoặc chọn nhầm danh mục chi tiêu, khiến báo cáo tài chính kém tin cậy.

### 2.2. Mục tiêu sản phẩm & KPI
- **Tốc độ nhập liệu:** Giảm thời gian ghi chép một giao dịch từ ~25 giây (thủ công) xuống dưới 3 giây (qua văn bản `NLP` hoặc ảnh `OCR`).
- **Độ chính xác AI (`NLP Categorization`):** Đạt độ chính xác trên **85%** khi tự động phân loại danh mục từ câu nhập tự nhiên.
- **Độ chính xác `OCR`:** Trích xuất chính xác tổng tiền và ngày giao dịch đạt trên **90%** trên tập ảnh hóa đơn rõ nét.
- **Hiệu năng hệ thống:** Thời gian phản hồi Core API `< 200ms`, API xử lý AI `< 2.5s`.

---

## 3. Đối tượng người dùng & Chân dung (Personas)

### Persona 1: Sinh viên / Người đi làm trẻ (Minh - 21 tuổi)
- **Đặc điểm:** Thường xuyên giao dịch qua chuyển khoản/tiền mặt, muốn tiết kiệm nhưng ngại mở ứng dụng nhập tay mỗi ngày.
- **Nhu cầu:** Ghi chép chi tiêu nhanh bằng một dòng tin nhắn hoặc ảnh chụp hóa đơn; muốn biết với tốc độ chi hiện tại thì cuối tháng có bị thiếu tiền hay không.

### Persona 2: Người quản lý tài chính hộ gia đình nhỏ (Lan - 28 tuổi)
- **Đặc điểm:** Cần kiểm soát ngân sách chi tiết theo từng hạng mục (Ăn uống, Mua sắm, Con cái, Nhà cửa).
- **Nhu cầu:** Đặt hạn mức ngân sách hàng tháng; nhận cảnh báo tự động khi sắp vượt mức cho phép.

---

## 4. Yêu cầu chức năng chi tiết (Functional Requirements)

### 4.1. Phân hệ Xác thực & Quản lý người dùng
- **FR-01:** Cho phép người dùng đăng ký tài khoản mới bằng Email và Mật khẩu.
- **FR-02:** Cho phép đăng nhập và trả về token xác thực JWT đã mã hóa.
- **FR-03:** Đăng xuất và quản lý hồ sơ người dùng (`User Profile`).

### 4.2. Phân hệ Quản lý Ví & Danh mục
- **FR-04 (Ví tài chính):** Cho phép tạo, sửa và xóa nhiều Ví tài chính khác nhau (ví dụ: Tiền mặt, ATM Vietcombank, Ví MoMo, Thẻ tín dụng). Số dư tự động cập nhật theo giao dịch.
- **FR-05 (Danh mục chi tiêu):** Hệ thống cung cấp sẵn danh mục mặc định (`Food & Dining`, `Transportation`, `Shopping`, `Entertainment`, `Salary & Income`,...) và cho phép người dùng tự tạo danh mục cá nhân.

### 4.3. Phân hệ Quản lý Giao dịch
- **FR-06 (Thao tác thủ công):** Tạo, chỉnh sửa và xóa các giao dịch Thu và Chi.
- **FR-07 (Lọc & Tìm kiếm):** Tìm kiếm giao dịch theo từ khóa, lọc theo khoảng ngày (ngày/tuần/tháng/tùy chọn) và lọc theo ví hoặc danh mục.

### 4.4. Phân hệ AI thông minh (Yêu cầu cốt lõi)
- **FR-08 (`NLP Smart Input`):**
  - Cung cấp ô nhập văn bản ngôn ngữ tự nhiên (ví dụ: *"đổ xăng 50k"*, *"mua trà sữa 45,000₫ hôm qua"*).
  - AI Engine phân tích và trả về JSON có cấu trúc: `{ amount: 50000, category: "Transportation", transaction_date: "2026-09-14", description: "đổ xăng", confidence: 0.92 }`.
  - Nếu `confidence < 0.75`, ứng dụng mở hộp thoại hiển thị dữ liệu gợi ý để người dùng kiểm tra/chỉnh sửa trước khi lưu.
- **FR-09 (`OCR Receipt Scanning`):**
  - Cho phép người dùng tải lên hoặc chụp ảnh hóa đơn bán hàng (định dạng `JPG`/`PNG`).
  - AI Engine chạy `OCR` trích xuất văn bản và lấy ra: Tổng tiền, Ngày mua hàng, Tên cửa hàng/đơn vị bán.
  - Tự động điền dữ liệu trích xuất vào biểu mẫu xác nhận giao dịch.
- **FR-10 (`AI Predictive Analytics & Alerts`):**
  - Định kỳ hoặc khi mở Bảng điều khiển, AI Engine phân tích tốc độ chi tiêu của 3 tháng gần nhất và tháng hiện tại.
  - Sử dụng thuật toán dự báo (`Z-Score` / Chuỗi thời gian) để tính tổng chi dự kiến đến cuối tháng.
  - Hiển thị thẻ cảnh báo nổi bật trên Bảng điều khiển nếu chi tiêu dự kiến vượt **90%** hạn mức ngân sách đã đặt.

### 4.5. Phân hệ Phân tích & Báo cáo (Analytics & Visualization)
- **FR-11:** Biểu đồ tròn thể hiện tỷ trọng chi tiêu theo từng danh mục.
- **FR-12:** Biểu đồ cột/đường thể hiện xu hướng Thu/Chi theo thời gian.
- **FR-13:** Bảng chỉ số tổng quan tài chính (Tổng thu, Tổng chi, Số dư ròng, Ngân sách còn lại).

---

## 5. Yêu cầu phi chức năng (Non-Functional Requirements)

### 5.1. Hiệu năng & Thời gian phản hồi
- Thời gian phản hồi các API thông thường (`CRUD`): **< 200ms**.
- Thời gian xử lý ngôn ngữ tự nhiên `NLP`: **< 1.5s**.
- Thời gian trích xuất hóa đơn `OCR`: **< 3.0s**.

### 5.2. Bảo mật & Quyền riêng tư
- Mã hóa mật khẩu bằng thuật toán an toàn (`bcrypt` kèm salt).
- Xác thực API theo chuẩn `JWT Bearer Token` trong HTTP Header.
- Áp dụng nguyên tắc cô lập dữ liệu theo người dùng (`User-level Isolation`): mỗi người dùng chỉ truy cập được ví và giao dịch thuộc sở hữu của mình.

### 5.3. Độ tin cậy & Cơ chế dự phòng (Fallback)
- Trường hợp dịch vụ AI gặp lỗi (timeout / lỗi API LLM), ứng dụng tự động chuyển sang biểu mẫu nhập liệu thủ công truyền thống để không làm gián đoạn trải nghiệm.

### 5.4. Trải nghiệm người dùng & Thiết kế
- Giao diện hoạt động tốt trên cả Desktop và Mobile Web.
- Thiết kế hiện đại với Tailwind CSS, phản hồi trực quan (`loading indicator`, `toast notification`).

---

## 6. Ràng buộc kỹ thuật & Giả định

- **Ngôn ngữ xử lý AI:** Ưu tiên hỗ trợ chính xác đầu vào tiếng Việt/tiếng Anh tự nhiên (bao gồm các đơn vị viết tắt phổ biến như *k, ₫, nghìn, triệu*).
- **Hạ tầng đóng gói:** Hệ thống phải đóng gói được thành các container Docker và khởi chạy đồng bộ qua `docker-compose`.
