# Đặc tả AI & Mô hình Xử lý - Budgetly

> **Quy trình xử lý AI & Đặc tả mô hình (`AI/ML Subsystem`)**  
> **Dự án:** Budgetly - Nền tảng Quản lý Tài chính Cá nhân Thông minh  

---

## 1. Tổng quan Phân hệ AI (`AI Subsystem`)

Trong dự án Budgetly, thành phần Trí tuệ nhân tạo (`AI Engine`) là **Yêu cầu cốt lõi nổi bật** giúp sản phẩm khác biệt so với phần mềm quản lý chi tiêu truyền thống.

Phân hệ AI được xây dựng thành microservice độc lập (`/ai_engine`) giao tiếp qua RESTful API, đảm nhiệm 3 chức năng chính:
1. **Bộ phân tích giao dịch ngôn ngữ tự nhiên (`NLP Natural Text Transaction Parser`):** Đọc hiểu câu tự nhiên tiếng Việt/tiếng Anh để trích xuất giao dịch có cấu trúc.
2. **Bộ quét & chuẩn hóa hóa đơn (`OCR Receipt Scanner & Structurer`):** Đọc thông tin từ ảnh hóa đơn bằng Gemini Vision OCR và chuẩn hóa thành đối tượng JSON.
3. **Phân tích dự báo & Phát hiện bất thường (`Predictive Spending Analytics & Anomaly Detector`):** Phân tích chuỗi thời gian chi tiêu để dự báo cuối tháng và cảnh báo chi tiêu đột biến bằng Z-Score.

### 1.1. Hợp đồng tích hợp & Cơ chế dự phòng an toàn

Core Backend (`/server`) là dịch vụ duy nhất mà Client gọi trực tiếp; sau đó Core Backend gọi tiếp sang microservice `ai_engine`:

| Đầu gọi phía Core | Nghiệp vụ | Route phía AI Engine |
| :--- | :--- | :--- |
| `POST /api/v1/ai/smart-input` | Phân tích NLP | `POST /api/v1/ai/categorize` |
| `POST /api/v1/ai/scan-receipt` | Quét hóa đơn OCR | `POST /api/v1/ai/ocr-receipt` |

- **Cấu hình:** `AI_ENGINE_URL` (ví dụ `http://localhost:8001` hoặc `http://ai_engine:8001` trong Docker Compose) và `AI_ENGINE_TIMEOUT_SECONDS` (mặc định `2.5` giây; riêng OCR dùng `AI_ENGINE_OCR_TIMEOUT_SECONDS = 60` giây).
- **Cơ chế dự phòng (`Fallback`):** Khi chưa cấu hình URL, microservice không phản hồi, quá thời gian timeout hoặc payload không đạt validate Pydantic, Core API tự động chuyển về bộ phân tích deterministic nội bộ thay vì trả lỗi cho người dùng. API tài chính không bao giờ bị gián đoạn vì tiến trình AI.
- **Tính minh bạch (`source`):** Mọi phản hồi từ `/ai/smart-input` và `/ai/scan-receipt` đều kèm trường `source` (`ai_engine` hoặc `local`), cho biết chính xác nguồn dữ liệu trả về.
- **Kiểm tra file tải lên:** Đầu vào `OCR` chỉ chấp nhận ảnh (`415 Unsupported Media Type` nếu sai định dạng) và tối đa `5 MB` (`413 Payload Too Large`) trước khi chuyển sang `ai_engine`.

---

## 2. Tính năng 1: Bộ phân loại Giao dịch Thông minh (`NLP`)

### 2.1. Mục tiêu & Luồng xử lý
Chuyển đổi chuỗi văn bản phi cấu trúc (ví dụ: *"hôm qua đi ăn nướng 120k ví tiền mặt"*) thành đối tượng dữ liệu chuẩn:
- **Số tiền (`amount`):** `120000` (tự động quy đổi các ký hiệu `k`, `nghìn`, `ngàn`, `tr`, `triệu`, `₫`).
- **Danh mục (`category`):** `Food & Dining`.
- **Ngày giao dịch (`transaction_date`):** Ngày hôm qua (hỗ trợ *"hôm nay"*, *"hôm qua"*, *"hôm kia"*, *"3 ngày trước"*, `dd/mm[/yyyy]`, không phân biệt dấu tiếng Việt).
- **Ví gợi ý (`suggested_wallet`):** Khớp tên ví được nhắc trong câu (nếu có).
- **Loại giao dịch (`type`):** `EXPENSE` hoặc `INCOME`.
- **Điểm tin cậy (`confidence_score`):** `0.0` đến `1.0`.

### 2.2. Định dạng đầu ra chuẩn (`JSON Schema`)
```json
{
  "amount": 120000,
  "category": "Food & Dining",
  "type": "EXPENSE",
  "transaction_date": "2026-12-06",
  "suggested_wallet": "Cash Wallet",
  "description": "ăn nướng",
  "confidence_score": 0.93
}
```

### 2.3. Ngưỡng tin cậy & Cơ chế xác nhận (`Confidence Thresholding`)
- **`confidence_score >= 0.75` (Độ tin cậy cao):** Hiển thị thẻ tóm tắt cho phép người dùng xác nhận lưu nhanh ngay lập tức.
- **`confidence_score < 0.75` (Độ tin cậy thấp):** Mở biểu mẫu chỉnh sửa (Ví, Danh mục, Ngày giao dịch) để người dùng kiểm tra và chỉnh lại trước khi lưu.

---

## 3. Tính năng 2: Quét hóa đơn (`OCR`) & Trích xuất thông tin

### 3.1. Kiến trúc đường ống xử lý ảnh hóa đơn
```mermaid
graph LR
    Img["Ảnh hóa đơn tải lên (<= 5MB)"] --> Valid["Core API Validate (Image & Size)"]
    Valid --> Adapter["AI Engine OCR Adapter (ai_engine/src/ocr.py)"]
    Adapter --> Gemini["Chuỗi Fallback Google Gemini Vision"]
    Gemini --> StructJSON["JSON chuẩn hóa (merchant, date, total_amount, items)"]
```

### 3.2. Chuẩn hóa & Chuỗi fallback mô hình
- `ai_engine/src/ocr.py` gửi ảnh kèm prompt JSON nghiêm ngặt tới Gemini Vision API qua chuỗi model fallback (`gemini-3.8-flash` → `gemini-3.1-flash-lite` → `gemini-3.7-flash` → `gemini-flash-latest`) để tránh lỗi quá tải free-tier (`HTTP 503`).
- Đầu ra được chuẩn hóa số tiền tiếng Việt (ví dụ `275.000 VNĐ` → `275000`), định dạng ngày `DD/MM/YYYY` → `YYYY-MM-DD`, danh sách `items` và kẹp `confidence` trong `[0.0, 1.0]`.
- Nếu thiếu `GEMINI_API_KEY` hoặc mọi model lỗi, hệ thống trả fallback `engine: "demo"` an toàn.

---

## 4. Tính năng 3: Dự báo Chi tiêu & Phát hiện Bất thường

### 4.1. Mô hình dự báo chi tiêu cuối tháng (`/api/v1/ai/forecast`)
Dựa trên chuỗi chi tiêu $X = [x_1, x_2, ..., x_t]$ trong $t$ ngày đã trôi qua của tháng hiện tại $m$ (có tổng số ngày thực $D$ tính bằng `calendar.monthrange`):

$$\text{Tốc độ chi trung bình ngày} = \bar{v} = \frac{\sum_{i=1}^{t} x_i}{t}$$

$$\text{Tổng chi dự kiến cuối tháng} = \bar{v} \times D$$

### 4.2. Thuật toán phát hiện bất thường bằng Z-Score (`/api/v1/ai/insights`)
So sánh tổng chi tháng hiện tại của từng danh mục với dữ liệu lịch sử 6 tháng gần nhất:

$$Z = \frac{x_{\text{tháng hiện tại}} - \mu}{\sigma}$$

- $\mu$: Trung bình chi tiêu hàng tháng của danh mục đó trong các tháng trước.
- $\sigma$: Độ lệch chuẩn chi tiêu hàng tháng.
- Khi phát hiện chi tiêu tăng đột biến bất thường, backend ghi nhận cảnh báo vào bảng `ai_insights_log` (mỗi danh mục tối đa 1 cảnh báo/tháng) và trả về danh sách `anomalies` hiển thị trên trang `/analytics`.

---

## 5. Chỉ tiêu đánh giá mô hình (`Evaluation & Metrics`)

| Tính năng AI | Chỉ số đánh giá | Mục tiêu Baseline |
| :--- | :--- | :--- |
| **Phân loại NLP** | Multi-class Accuracy & Macro F1-Score | Accuracy `>= 85%`, F1-Score `>= 0.82` |
| **Tách số tiền NLP** | Exact Match Accuracy | `>= 92%` |
| **Trích xuất OCR** | Character Error Rate (`CER`) & Độ chính xác Tổng tiền | Tổng tiền `>= 88%` |
| **Dự báo chi tiêu** | `MAE` & `MAPE` | MAPE `<= 12%` |
| **Thời gian phản hồi (SLA)** | Độ trễ API trung bình | NLP `< 1.5s`, OCR `< 3.0s` (timeout fallback `60s`) |
