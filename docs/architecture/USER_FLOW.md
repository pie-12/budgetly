# Đặc tả Luồng Người dùng (User Flows) - Budgetly

Tài liệu này mô tả chi tiết các luồng thao tác của người dùng (`User Flows`) trong ứng dụng **Budgetly**, minh họa bằng sơ đồ **Mermaid**.

---

## 1. Luồng Điều hướng Tổng thể Ứng dụng

```mermaid
graph TD
    Start(["Người dùng mở Web App"]) --> CheckAuth{"Đã đăng nhập?"}
    
    CheckAuth -->|Chưa| AuthPage["Trang Đăng ký / Đăng nhập"]
    AuthPage --> AuthSuccess["Nhận JWT Token & Tạo Ví mặc định"]
    AuthSuccess --> Dashboard
    
    CheckAuth -->|Rồi| Dashboard["Bảng điều khiển (Dashboard)"]
    
    Dashboard --> Nav1["Quản lý Ví & Chuyển tiền"]
    Dashboard --> Nav2["Ghi chép & Lọc Giao dịch"]
    Dashboard --> Nav3["Thiết lập Ngân sách & Danh mục"]
    Dashboard --> Nav4["Xem Phân tích & Cảnh báo AI"]
```

---

## 2. Luồng Nhập Giao dịch: Thủ công vs. Smart AI

Sơ đồ mô tả sự kết hợp 3 phương thức nhập liệu: Nhập thủ công, Nhập văn bản tự nhiên (`NLP`), và Quét hóa đơn (`OCR`), kèm bước kiểm tra ngưỡng tin cậy (`Confidence Threshold`).

```mermaid
graph TD
    A["Bảng điều khiển"] --> B{"Chọn phương thức nhập"}
    
    %% Nhánh 1: Nhập thủ công
    B -->|"Thủ công"| C["Mở form thêm giao dịch tiêu chuẩn"]
    C --> C1["Nhập Số tiền, chọn Danh mục, Ví, Ngày"]
    C1 --> SaveDirect["Nhấn Lưu giao dịch"]
    
    %% Nhánh 2: Văn bản tự nhiên NLP
    B -->|"AI NLP Text"| D["Gõ câu tự nhiên: 'Ăn phở 45k hôm qua'"]
    D --> E["AI NLP phân tích số tiền, danh mục, ngày, ví"]
    E --> G{"confidence_score >= 0.75?"}
    
    %% Nhánh 3: Quét hóa đơn OCR
    B -->|"AI OCR Receipt"| F["Tải lên ảnh hóa đơn (<= 5MB)"]
    F --> F1["Gemini Vision OCR trích xuất dữ liệu"]
    F1 --> G
    
    %% Quyết định theo độ tin cậy
    G -->|"Có (Tin cậy cao)"| H["Hiển thị bản xem trước điền sẵn"]
    H --> SaveDirect
    
    G -->|"Không (Tin cậy thấp)"| I["Mở form chỉnh sửa các trường gợi ý"]
    I --> I1["Người dùng kiểm tra / chỉnh Ví, Danh mục, Ngày"]
    I1 --> SaveDirect
    
    SaveDirect --> DBUpdate["Lưu vào PostgreSQL & cập nhật số dư Ví"]
    DBUpdate --> ReturnDash["Cập nhật lại Bảng điều khiển"]
```

---

## 3. Luồng Quản lý Ngân sách & Cảnh báo AI

Mô tả cách hệ thống theo dõi hạn mức chi tiêu theo tháng và đưa ra cảnh báo sớm bằng AI.

```mermaid
graph TD
    A["Trang Quản lý Ngân sách"] --> B["Chọn Danh mục & Nhập Hạn mức tháng"]
    B --> C["Lưu Hạn mức vào PostgreSQL"]
    
    C --> D["Người dùng phát sinh chi tiêu trong tháng"]
    D --> E["Hệ thống cộng dồn tổng đã chi của danh mục"]
    
    E --> F["Kích hoạt AI Forecast & Z-Score Insights"]
    F --> G["Tính chi tiêu dự kiến theo số ngày thực của tháng"]
    
    G --> H{"Chi dự kiến vượt ngưỡng rủi ro?"}
    
    H -->|"Có"| I["Hiển thị thẻ Cảnh báo AI trên Dashboard + Đổi thanh tiến trình sang Đỏ/Vàng"]
    H -->|"Không"| J["Hiển thị tiến trình bình thường (Trong tầm kiểm soát)"]
```
