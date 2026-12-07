# User Stories & Tiêu chí Chấp nhận (AC) - Budgetly

Tài liệu này liệt kê các User Story kèm Tiêu chí Chấp nhận (`Acceptance Criteria - AC`) chi tiết cho ứng dụng **Budgetly**, được phân chia theo các Epic chính.

---

## 📌 Epic 1: Đăng nhập & Xác thực người dùng (`Authentication & User Profile`)

### User Story 1.1: Đăng ký tài khoản mới
- **Với vai trò là** người dùng mới,
- **Tôi muốn** đăng ký tài khoản bằng Email và Mật khẩu,
- **Để** tạo không gian lưu trữ và bảo mật dữ liệu chi tiêu cá nhân.

**Tiêu chí chấp nhận (AC):**
1. Hệ thống hiển thị biểu mẫu Đăng ký gồm: Email, Mật khẩu, Xác nhận mật khẩu.
2. Kiểm tra định dạng Email và độ dài mật khẩu (tối thiểu 6–8 ký tự theo chính sách hiện hành).
3. Nếu email đã tồn tại trong hệ thống, trả về thông báo lỗi *"This email address is already in use"* (hoặc thông báo tương ứng đã nội địa hóa).
4. Sau khi đăng ký thành công, tự động khởi tạo cho người dùng 1 Ví mặc định (*"Cash Wallet"*) và danh sách Danh mục chuẩn (*Food & Dining, Transportation, Shopping,...*).

### User Story 1.2: Đăng nhập vào hệ thống
- **Với vai trò là** người dùng đã có tài khoản,
- **Tôi muốn** đăng nhập ứng dụng bằng Email và Mật khẩu,
- **Để** truy cập Bảng điều khiển và quản lý tài chính cá nhân.

**Tiêu chí chấp nhận (AC):**
1. Người dùng nhập đúng Email và Mật khẩu -> hệ thống trả về `JWT Token` và chuyển hướng đến trang Bảng điều khiển.
2. Sai Email hoặc Mật khẩu -> hiển thị cảnh báo *"Incorrect email or password"*.
3. `JWT Token` được lưu trữ phía Client và tự động gắn vào HTTP Header `Authorization: Bearer <token>` cho mọi yêu cầu tiếp theo.

---

## 📌 Epic 2: Quản lý Ví & Danh mục Tài chính (`Wallets & Categories`)

### User Story 2.1: Tạo và quản lý nhiều Ví tài chính
- **Với vai trò là** người dùng có nhiều nguồn tiền,
- **Tôi muốn** tạo các ví tài chính riêng biệt (Tiền mặt, Ngân hàng, Ví điện tử),
- **Để** theo dõi chính xác số dư của từng tài khoản.

**Tiêu chí chấp nhận (AC):**
1. Người dùng có thể tạo Ví mới bằng cách nhập tên Ví và số dư ban đầu.
2. Giao dịch Thu tự động cộng vào số dư ví tương ứng; giao dịch Chi tự động trừ khỏi số dư ví.
3. Người dùng có thể đổi tên, cập nhật ví hoặc xóa ví (không cho xóa ví nếu đang có ràng buộc không hợp lệ hoặc xử lý an toàn theo quy định backend).

### User Story 2.2: Tùy chỉnh Danh mục Thu/Chi
- **Với vai trò là** người dùng cần quản lý chi tiết,
- **Tôi muốn** thêm hoặc tùy chỉnh các danh mục chi tiêu cá nhân,
- **Để** phân loại khoản chi sát với thói quen sinh hoạt hàng ngày.

**Tiêu chí chấp nhận (AC):**
1. Hệ thống hiển thị danh sách Danh mục Hệ thống (`is_default`) và Danh mục Cá nhân (do người dùng tạo).
2. Người dùng có thể tạo Danh mục mới và chỉ định loại `INCOME` hoặc `EXPENSE`, cũng như chỉnh sửa/xóa danh mục cá nhân khi chưa bị tham chiếu.

---

## 📌 Epic 3: Quản lý Giao dịch Thủ công (`Manual Transaction Management`)

### User Story 3.1: Thêm giao dịch thủ công
- **Với vai trò là** người dùng,
- **Tôi muốn** nhập tay thông tin của một khoản thu hoặc chi,
- **Để** ghi nhận dòng tiền vừa phát sinh.

**Tiêu chí chấp nhận (AC):**
1. Biểu mẫu thêm giao dịch bao gồm: Số tiền, Loại giao dịch (`INCOME`/`EXPENSE`), Danh mục, Ví, Ngày giao dịch, Ghi chú/Mô tả.
2. Khi bấm *"Lưu"*, hệ thống ghi giao dịch vào CSDL và tự động tính lại số dư Ví.
3. Nếu không chọn ngày giao dịch, hệ thống mặc định lấy ngày hiện tại.

### User Story 3.2: Danh sách giao dịch & Bộ lọc
- **Với vai trò là** người dùng,
- **Tôi muốn** xem lịch sử giao dịch và lọc theo ngày/danh mục/ví,
- **Để** kiểm tra lại các khoản đã chi trong tháng.

**Tiêu chí chấp nhận (AC):**
1. Giao diện danh sách hỗ trợ phân trang, sắp xếp giao dịch mới nhất lên đầu.
2. Bộ lọc cho phép lọc theo khoảng ngày (`from_date`, `to_date`), ví, danh mục và loại giao dịch.
3. Cho phép tìm kiếm giao dịch theo từ khóa mô tả (`q`).

---

## 📌 Epic 4: Nhập liệu Thông minh bằng AI (`AI-Powered Smart Entry`)

### User Story 4.1: Nhập liệu bằng văn bản tự nhiên (`NLP Text Input`)
- **Với vai trò là** người dùng bận rộn,
- **Tôi muốn** gõ một câu tự nhiên mô tả khoản chi (ví dụ: *"vừa ăn trưa 45k"*),
- **Để** AI tự động tách Số tiền (`45,000₫`) và Danh mục (`Food & Dining`) mà không cần chọn tay từng ô.

**Tiêu chí chấp nhận (AC):**
1. Giao diện cung cấp khối **"Smart AI Input"** ngay trên Bảng điều khiển.
2. Người dùng nhập câu và nhấn Enter -> Client gửi yêu cầu tới API `/api/v1/ai/smart-input` (ủy quyền sang `ai_engine`).
3. AI Engine trích xuất: `amount`, `category`, `transaction_date`, `suggested_wallet`, `description`, `confidence_score`.
4. **Nếu `Confidence >= 75%`:** hệ thống hiển thị bản xem trước gọn nhẹ để xác nhận lưu nhanh vào CSDL.
5. **Nếu `Confidence < 75%`:** mở form chỉnh sửa các trường được gợi ý để người dùng kiểm tra trước khi bấm lưu.

### User Story 4.2: Nhận diện hóa đơn qua ảnh (`OCR Receipt Scan`)
- **Với vai trò là** người dùng hay giữ hóa đơn mua hàng,
- **Tôi muốn** chụp ảnh hoặc tải lên hóa đơn siêu thị/cửa hàng,
- **Để** AI tự động đọc hóa đơn và trích xuất Tổng tiền, Ngày mua và Tên cửa hàng.

**Tiêu chí chấp nhận (AC):**
1. Giao diện cung cấp nút **"Quét hóa đơn (AI OCR)"** cho phép chọn file ảnh (`PNG`, `JPG`, `<= 5MB`).
2. Ảnh được gửi tới API `/api/v1/ai/scan-receipt`. AI Engine thực hiện OCR và trích xuất dữ liệu thành JSON có cấu trúc.
3. Hiển thị trạng thái đang xử lý (`Loading indicator`) trong quá trình quét.
4. Thông tin trích xuất được điền sẵn vào Transaction Form đặt cạnh ảnh hóa đơn gốc để người dùng đối chiếu trước khi xác nhận lưu.
5. Nếu ảnh mờ hoặc không đọc được số tiền, hiển thị thông báo rõ ràng hoặc chuyển sang chỉnh sửa thủ công an toàn.

---

## 📌 Epic 5: Ngân sách & Cảnh báo (`Budgeting & Alerts`)

### User Story 5.1: Thiết lập hạn mức Ngân sách tháng
- **Với vai trò là** người dùng muốn kiểm soát chi tiêu kỷ luật,
- **Tôi muốn** đặt mức chi tối đa cho từng danh mục mỗi tháng (ví dụ: *Ăn uống tối đa 3,000,000₫/tháng*),
- **Để** hệ thống theo dõi mức độ tiêu dùng của tôi.

**Tiêu chí chấp nhận (AC):**
1. Người dùng chọn Danh mục, nhập Hạn mức (`amount_limit`) và áp dụng cho tháng (`YYYY-MM`).
2. Trang Quản lý ngân sách hiển thị thanh tiến trình tính `% đã chi = (Tổng chi danh mục / Hạn mức) * 100%`.
3. Màu thanh tiến trình thay đổi theo ngưỡng: Xanh (`< 85%`), Vàng (`85% – 99%`), Đỏ (`>= 100%` / vượt mức).

---

## 📌 Epic 6: Phân tích & AI Insights (`Analytics & AI Insights`)

### User Story 6.1: Báo cáo Phân tích Tài chính
- **Với vai trò là** người dùng,
- **Tôi muốn** xem các biểu đồ tổng hợp thu/chi hàng tháng,
- **Để** hiểu rõ thói quen tiêu dùng của bản thân.

**Tiêu chí chấp nhận (AC):**
1. Hiển thị biểu đồ tròn phân bổ chi tiêu theo Danh mục.
2. Hiển thị biểu đồ cột so sánh Tổng Thu vs Tổng Chi theo ngày hoặc theo tháng (`/analytics/timeseries`).
3. Hiển thị bảng xếp hạng chi tiêu và các chỉ số tỷ lệ tiết kiệm.

### User Story 6.2: Dự báo Chi tiêu AI & Phát hiện Bất thường (`Predictive Insights`)
- **Với vai trò là** người dùng muốn tránh hụt tiền giữa tháng,
- **Tôi muốn** AI phân tích tốc độ chi tiêu và đưa ra cảnh báo sớm,
- **Để** kịp thời điều chỉnh thói quen trước khi cạn ngân sách.

**Tiêu chí chấp nhận (AC):**
1. Hệ thống tự động chạy dự báo chi tiêu (`GET /api/v1/ai/forecast`) dựa trên số ngày đã qua trong tháng thực (`calendar.monthrange`).
2. Tính tổng chi dự kiến cuối tháng (`projected_month_end_expense`).
3. Nếu chi tiêu dự kiến có nguy cơ vượt ngân sách (`is_at_risk`), hiển thị thẻ cảnh báo nổi bật trên Bảng điều khiển kèm phân tích bất thường Z-score (`/api/v1/ai/insights`) trên trang Phân tích.
4. Cung cấp khuyến nghị hợp lý giúp người dùng cắt giảm chi tiêu đúng danh mục.
