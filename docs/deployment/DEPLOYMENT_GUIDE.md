# Hướng dẫn Cài đặt & Triển khai - Budgetly

Tài liệu hướng dẫn chi tiết cách cài đặt, cấu hình môi trường và khởi chạy hệ thống **Budgetly**.

---

## 1. Yêu cầu Môi trường Tối thiểu

Để cài đặt và chạy hệ thống trên máy cá nhân hoặc máy chủ triển khai, cần chuẩn bị:

- **Hệ điều hành:** Windows 10/11 (khuyến nghị Docker Desktop / WSL2), macOS, hoặc Linux (Ubuntu 22.04 LTS).
- **Node.js:** Phiên bản `>= 18.17.0` (kèm `npm`).
- **Python:** Phiên bản `>= 3.11.0` (kèm `venv` / `pip`).
- **PostgreSQL:** Phiên bản `>= 15.0`.
- **Docker & Docker Compose:** Docker Desktop phiên bản mới nhất.

---

## 2. Cấu hình Biến Môi trường (`.env`)

Hệ thống quản lý biến môi trường thông qua tệp `.env` tạo từ các mẫu `.env.example`:

### 2.1. Tệp `.env` tại Thư mục gốc (`/`):
```env
# Cấu hình mạng Docker & Cơ sở dữ liệu
POSTGRES_USER=budgetly_user
POSTGRES_PASSWORD=budgetly_secure_password_2026
POSTGRES_DB=budgetly_db
POSTGRES_HOST=postgres
POSTGRES_PORT=5432

# Cổng dịch vụ
CLIENT_PORT=3000
SERVER_PORT=8000
AI_ENGINE_PORT=8001

# Khóa ký JWT của Core Backend (nên thay chuỗi ngẫu nhiên dài khi deploy)
SECRET_KEY=super_secret_jwt_key_budgetly_2026_change_in_prod

# Mật khẩu SMTP (không lưu trong CSDL) & URL Frontend cho email đặt lại mật khẩu
SMTP_PASSWORD=
SMTP_FROM=noreply@budgetly.app
FRONTEND_URL=https://budgetly.example.com
```

### 2.2. Tệp `.env` trong Core Backend (`/server/.env`):
```env
DATABASE_URL=postgresql+psycopg2://budgetly_user:budgetly_secure_password_2026@localhost:5432/budgetly_db
SECRET_KEY=super_secret_jwt_key_budgetly_2026_change_in_prod
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_DAYS=30
AI_ENGINE_URL=http://localhost:8001
```

> **Lưu ý:** `ACCESS_TOKEN_EXPIRE_DAYS` (mặc định `30`) quy định thời hạn phiên đăng nhập JWT. Biến cũ `ACCESS_TOKEN_EXPIRE_MINUTES` vẫn được đọc để tương thích ngược, nhưng `ACCESS_TOKEN_EXPIRE_DAYS` được ưu tiên nếu cả hai cùng tồn tại.

### 2.3. Tệp `.env` trong AI Engine (`/ai_engine/.env`):
```env
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_MODEL=gemini-3.8-flash
```

---

## 3. Khởi chạy bằng Docker Compose (Khuyên dùng)

Đây là cách nhanh và ổn định nhất để chạy đồng bộ PostgreSQL, Core Backend, AI Engine, pgAdmin và Next.js Client.

### 3.1. Các bước thực hiện:
```bash
# Bước 1: Clone mã nguồn dự án
git clone https://github.com/pie-12/budgetly.git
cd budgetly

# Bước 2: Tạo tệp .env từ mẫu
cp .env.example .env

# Bước 3: Build và khởi chạy toàn bộ container ở chế độ nền
docker compose up --build -d

# Bước 4: Kiểm tra trạng thái các container đang chạy
docker compose ps
```

### 3.2. Kiểm tra các URL truy cập:
- **Ứng dụng Web Frontend:** [http://localhost:3000](http://localhost:3000)
- **Swagger Docs của Core Backend:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Swagger Docs của AI Engine:** [http://localhost:8001/docs](http://localhost:8001/docs)

### 3.3. Kiểm tra Health & Trạng thái Hệ thống:
Core Backend cung cấp `GET /api/v1/health` kiểm tra trực tiếp kết nối cơ sở dữ liệu (`postgresql` hoặc `sqlite` fallback) và trả mã `503 Service Unavailable` nếu mất kết nối DB, cùng `GET /api/v1/system/status` trả cờ bảo trì công khai (`maintenance_mode`).

```bash
curl http://localhost:8000/api/v1/health
```
```json
{
  "status": "ok",
  "service": "budgetly-core",
  "version": "1.0.0",
  "database": {
    "status": "connected",
    "dialect": "postgresql",
    "fallback": false
  }
}
```

---

## 4. Khởi chạy Thủ công (Môi trường Phát triển Local)

### Bước 4.1: Khởi chạy PostgreSQL
Khởi chạy PostgreSQL trên cổng `5432` và tạo cơ sở dữ liệu `budgetly_db`.

### Bước 4.2: Khởi chạy Core Backend (`FastAPI`)
```bash
cd server

# Tạo và kích hoạt môi trường ảo Python
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# Cài đặt thư viện phụ thuộc
pip install -r requirements.txt

# Chạy Database Migration (Alembic) từ thư mục gốc dự án
# - Với CSDL mới hoàn toàn:
alembic -c server/alembic.ini upgrade head

# - Với CSDL đã có sẵn dữ liệu được tạo trước đó bởi `init_db()` / `create_all()`:
#   Đánh dấu baseline đã tồn tại trước khi chạy các migration mới (ví dụ `0002_add_user_2fa`):
alembic -c server/alembic.ini stamp 0001
alembic -c server/alembic.ini upgrade head
#   (Hoặc nếu schema đã được `ensure_added_columns()` đồng bộ đầy đủ với `head`, dùng:)
# alembic -c server/alembic.ini stamp head

# Khởi chạy Uvicorn Server (từ thư mục gốc dự án)
uvicorn server.main:app --reload --port 8000
```

### Bước 4.3: Khởi chạy AI Engine (`FastAPI`)
```bash
cd ai_engine

python -m venv venv
source venv/bin/activate # Hoặc venv\Scripts\activate

pip install -r requirements.txt

uvicorn main:app --app-dir src --reload --port 8001
```

### Bước 4.4: Khởi chạy Client Frontend (`Next.js`)
```bash
cd client

npm install
npm run dev
```

---

## 5. Xử lý Sự cố Thường gặp (`Troubleshooting`)

### 1. Lỗi kết nối Cơ sở dữ liệu (`ConnectionRefusedError`)
- **Nguyên nhân:** PostgreSQL chưa khởi chạy hoặc thông tin tài khoản/mật khẩu trong `.env` không khớp.
- **Cách khắc phục:** Kiểm tra log container bằng `docker compose logs postgres` hoặc xác nhận cổng `5432` đang lắng nghe.

### 2. AI OCR trả về dữ liệu mẫu (`source: "local"` hoặc `engine: "demo"`)
- **Nguyên nhân:** Thiếu `GEMINI_API_KEY` trong `ai_engine/.env` hoặc mô hình free-tier đang quá tải (`HTTP 503`).
- **Cách khắc phục:** Kiểm tra lại `GEMINI_API_KEY` trong `ai_engine/.env` và khởi động lại service `ai_engine`.

### 3. Lỗi CORS khi gọi từ Trình duyệt
- **Nguyên nhân:** Client gọi từ origin khác chưa được cấu hình trong `CORSMiddleware`.
- **Cách khắc phục:** Kiểm tra danh sách `allow_origins` trong `server/main.py` và biến `NEXT_PUBLIC_API_URL` của `client/`.

---

## 6. Quy trình CI Tự động (`.github/workflows/ci.yml`)

Mỗi lần `push` hoặc mở `Pull Request` lên `main` / `dev` (và các nhánh `feat-*`), GitHub Actions tự động chạy song song 2 job kiểm tra:
- **Backend Unit Tests (`backend`):** Cài đặt `server/requirements.txt` trên Python 3.11, kiểm tra import `server.main` và chạy `python -m unittest discover -s server/tests -t .`.
- **Frontend Checks (`frontend`):** Cài đặt `client/package-lock.json` trên Node.js 20 và chạy lần lượt `npx tsc --noEmit`, `npm run lint`, `npm run build`.

---

## 7. Triển khai lên Internet Miễn phí (GitHub + Supabase + Render + Vercel)

Mô hình triển khai đề xuất chạy hoàn toàn trên cloud với chi phí `$0/tháng`:
- **Database:** Supabase PostgreSQL (Free 500MB, chạy liên tục, chỉ tạm ngủ nếu 7 ngày không có truy vấn).
- **Backend (`server/`) & AI Engine (`ai_engine/`):** Render Web Services (Free Tier, cấu hình sẵn trong `render.yaml`).
- **Frontend (`client/`):** Vercel (Free Hobby, HTTPS tự động, hỗ trợ cài lên iPhone như ứng dụng PWA).

### Bước 7.1: Tạo Cloud Database trên Supabase
1. Tạo project mới trên [supabase.com](https://supabase.com) và lưu lại mật khẩu Database.
2. Vào **Connect → Connection String → Method: Session pooler** (cổng `5432`, hỗ trợ IPv4 cho Render — **không** dùng Direct Connection IPv6).
3. Sao chép chuỗi kết nối dạng:
   ```text
   postgresql://postgres.<project-ref>:<DB_PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
   ```

### Bước 7.2: Deploy Backend & AI Engine lên Render
1. Đẩy mã nguồn mới nhất lên GitHub (`git push origin main`).
2. Đăng nhập [render.com](https://render.com) bằng GitHub → **New + → Blueprint** → chọn repository `pie-12/budgetly` (Render tự đọc tệp `render.yaml`).
3. Điền các biến môi trường còn trống:
   - Trên **`budgetly-ai`**: `GEMINI_API_KEY` (nếu muốn quét hóa đơn thật bằng Gemini Vision).
   - Trên **`budgetly-api`**:
     - `DATABASE_URL`: chuỗi **Session pooler** từ Supabase ở Bước 7.1.
     - `AI_ENGINE_URL`: URL công khai của service `budgetly-ai` (ví dụ `https://budgetly-ai.onrender.com`).
     - `FRONTEND_URL` và `CORS_ORIGINS`: cập nhật sau khi có domain Vercel ở Bước 7.3 (ví dụ `https://budgetly.vercel.app`).
4. Kiểm tra health check:
   - `https://<budgetly-api>.onrender.com/api/v1/health` → `database.dialect = "postgresql"`, `database.fallback = false`.
   - `https://<budgetly-ai>.onrender.com/api/v1/ai/health` → `status = "ok"`.

### Bước 7.3: Deploy Frontend lên Vercel
1. Đăng nhập [vercel.com](https://vercel.com) bằng GitHub → **Add New → Project** → chọn `pie-12/budgetly`.
2. Thiết lập **Root Directory** là `client`.
3. Thêm Environment Variable:
   - `NEXT_PUBLIC_API_URL` = `https://<budgetly-api>.onrender.com/api/v1`
4. Nhấn **Deploy**, sau đó quay lại Render cập nhật `FRONTEND_URL` và `CORS_ORIGINS` trên `budgetly-api` bằng domain `https://<ten-du-an>.vercel.app` (không có `/` ở cuối).
5. **Lưu ý bảo mật:** Mở website lần đầu, đăng nhập `admin@budgetly.app` (`123456`) và đổi mật khẩu + bật 2FA ngay tại `/settings`.

### Bước 7.4: Cài đặt Budgetly như Ứng dụng trên iPhone (Add to Home Screen)
1. Mở trình duyệt **Safari** trên iPhone (bắt buộc dùng Safari, không dùng trình duyệt mở trong Zalo/Facebook).
2. Truy cập địa chỉ `https://<ten-du-an>.vercel.app`.
3. Chạm nút **Chia sẻ (Share)** (hình ô vuông có mũi tên hướng lên ở thanh dưới cùng).
4. Cuộn xuống và chọn **Thêm vào MH chính (Add to Home Screen)** → kiểm tra tên **Budgetly** và icon → nhấn **Thêm (Add)**.
5. Mở biểu tượng **Budgetly** ngay trên màn hình chính iPhone: ứng dụng sẽ chạy toàn màn hình không có thanh địa chỉ Safari và hỗ trợ thanh điều hướng dưới cùng chuẩn safe-area.
