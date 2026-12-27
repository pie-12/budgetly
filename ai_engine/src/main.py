import json
import re
import unicodedata
from datetime import datetime
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List, Dict, Any

# The module is executed with ``--app-dir ai_engine/src``, so it is importable as
# a top-level module; the relative form keeps it usable when imported in tests.
try:
    from ocr import (
        _parse_amount,
        _parse_date,
        extract_receipt,
        generate_json,
        is_configured as is_gemini_configured,
        match_choice,
    )
except ImportError:  # pragma: no cover - only hit when imported as a package
    from .ocr import (
        _parse_amount,
        _parse_date,
        extract_receipt,
        generate_json,
        is_configured as is_gemini_configured,
        match_choice,
    )

app = FastAPI(
    title="Budgetly AI Microservice Engine",
    version="1.1.0",
    description="Dedicated AI service for Gemini NLP smart parsing, Tesseract+Gemini Receipt OCR, and Weekly AI Insights"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CategoryOption(BaseModel):
    name: str
    type: str = "EXPENSE"


class TextPayload(BaseModel):
    description: str
    wallets: Optional[List[str]] = None
    categories: Optional[List[CategoryOption]] = None
    today: Optional[str] = None


class WeeklyTxPayload(BaseModel):
    description: str
    amount: float
    category: str
    date: str
    wallet: Optional[str] = None


class WeeklyInsightsPayload(BaseModel):
    week_start: str
    week_end: str
    previous_week_start: str
    previous_week_end: str
    current_week_total: float
    previous_week_total: float
    current_by_category: Dict[str, float]
    previous_by_category: Dict[str, float]
    trailing_avg_by_category: Dict[str, float] = {}
    transactions: List[WeeklyTxPayload] = []


class OCRResult(BaseModel):
    merchant: Optional[str]
    date: Optional[str]
    total_amount: float
    confidence: float
    category: str
    items: List[str]
    suggested_wallet: Optional[str] = None


def _strip_diacritics(text: str) -> str:
    normalized = unicodedata.normalize("NFD", str(text))
    without_marks = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    return without_marks.replace("đ", "d").replace("Đ", "D")


def _fold(text: str) -> str:
    return " ".join(_strip_diacritics(text).lower().split())


def parse_vietnamese_amount(text: str) -> float:
    text_clean = text.lower()
    tr_match = re.search(r'(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|trieu|m)\b', text_clean)
    if tr_match:
        return float(tr_match.group(1).replace(',', '.')) * 1_000_000

    k_match = re.search(r'(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|nghin|ngàn|ngan)\b', text_clean)
    if k_match:
        return float(k_match.group(1).replace(',', '.')) * 1_000

    num_match = re.search(r'\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{4,9}\b', text_clean)
    if num_match:
        return float(re.sub(r'[.,]', '', num_match.group(0)))

    return 50000.0


def classify_vietnamese_intent(text: str):
    t = text.lower()
    folded = _fold(text)
    if any(k in folded for k in ("luong", "thuong", "thu nhap", "chuyen khoan den", "salary", "bonus", "income")):
        return "Salary & Income", "INCOME", 0.95
    if any(k in folded for k in ("pho", "com", "an trua", "an toi", "an sang", "uong", "ca phe", "cafe", "tra sua", "banh", "bun", "nhau", "lunch", "dinner", "coffee")) or re.search(r'\ban\b', folded):
        return "Food & Dining", "EXPENSE", 0.93
    if any(k in folded for k in ("xang", "xe", "grab", "be", "taxi", "gui xe", "fuel", "gas")):
        return "Transportation", "EXPENSE", 0.94
    if any(k in folded for k in ("mua", "shopee", "lazada", "quan ao", "ao", "giay", "tiki", "shopping")):
        return "Shopping", "EXPENSE", 0.91
    if any(k in folded for k in ("phim", "cgv", "game", "du lich", "movie", "netflix")):
        return "Entertainment", "EXPENSE", 0.89
    if any(k in folded for k in ("dien", "nuoc", "wifi", "tien nha", "internet", "bill", "electricity")):
        return "Utilities", "EXPENSE", 0.92
    if any(k in folded for k in ("thuoc", "kham", "benh vien", "nha khoa", "gym")):
        return "Healthcare", "EXPENSE", 0.90
    if "ăn" in t:
        return "Food & Dining", "EXPENSE", 0.90
    return "Miscellaneous", "EXPENSE", 0.75


def _local_match_wallet(text: str, wallets: Optional[List[str]]) -> Optional[str]:
    if not text or not wallets:
        return None
    folded = _fold(text)

    # 1. Direct full name match (longest wins)
    best_exact = None
    best_len = 0
    for w in wallets:
        nw = _fold(w)
        if nw and f" {nw} " in f" {folded} " and len(nw) > best_len:
            best_exact = w
            best_len = len(nw)
    if best_exact:
        return best_exact

    # 2. Semantic bank/cash/ewallet hints
    bank_hints = ("tai khoan", "tk ", "chuyen khoan", "ck ", "ngan hang", "bank", "atm", "the ", "vietcombank", "vcb", "techcombank", "tcb", "mb", "acb", "bidv", "tpbank", "vpbank")
    cash_hints = ("tien mat", "vi mat", "cash")
    ewallet_hints = ("momo", "zalopay", "vnpay", "shopeepay", "viettelpay", "vi dien tu")

    if any(h in folded for h in bank_hints):
        for w in wallets:
            nw = _fold(w)
            if any(k in nw for k in ("tai khoan", "ngan hang", "bank", "atm", "the", "vcb", "tcb", "mb", "acb", "bidv", "tpbank", "vpbank")):
                return w
    if any(h in folded for h in cash_hints):
        for w in wallets:
            nw = _fold(w)
            if any(k in nw for k in ("tien mat", "cash")):
                return w
    if any(h in folded for h in ewallet_hints):
        for w in wallets:
            nw = _fold(w)
            for h in ewallet_hints:
                if h in folded and h in nw:
                    return w
        for w in wallets:
            nw = _fold(w)
            if any(k in nw for k in ("momo", "zalopay", "vnpay", "dien tu")):
                return w

    # 3. Partial meaningful token overlap (tokens >= 3 chars)
    text_tokens = set(re.findall(r"[a-z0-9]{2,}", folded))
    best_overlap = None
    best_score = 0
    for w in wallets:
        w_tokens = [t for t in re.findall(r"[a-z0-9]{2,}", _fold(w)) if t not in ("vi", "the")]
        score = sum(1 for t in w_tokens if t in text_tokens)
        if score > best_score:
            best_score = score
            best_overlap = w
    return best_overlap if best_score > 0 else None


def _categorize_with_gemini(payload: TextPayload) -> Optional[dict]:
    if not is_gemini_configured():
        return None

    wallet_names = [w for w in (payload.wallets or []) if isinstance(w, str) and w.strip()]
    cat_items = [
        {"name": c.name, "type": c.type.upper()}
        for c in (payload.categories or [])
        if c.name.strip()
    ]
    today_str = payload.today or datetime.utcnow().date().isoformat()

    cats_block = (
        f"Danh sách danh mục trong DB người dùng: {json.dumps(cat_items, ensure_ascii=False)}"
        if cat_items
        else 'Danh mục mặc định: ["Food & Dining", "Transportation", "Shopping", "Utilities", "Entertainment", "Healthcare", "Salary & Income", "Miscellaneous"]'
    )
    wallets_block = (
        f"Danh sách ví trong DB người dùng: {json.dumps(wallet_names, ensure_ascii=False)}"
        if wallet_names
        else "Không có danh sách ví cụ thể."
    )

    prompt = f"""Bạn là trợ lý phân tích giao dịch tài chính tiếng Việt & tiếng Anh.
Ngày hôm nay là: {today_str}
Câu nhập của người dùng: "{payload.description.strip()}"
{cats_block}
{wallets_block}

Hãy trích xuất thông tin giao dịch và trả về DUY NHẤT một JSON object gồm:
- "description": mô tả ngắn gọn giao dịch (giữ nguyên ngữ nghĩa tự nhiên của người dùng).
- "amount": số tiền dạng số (ví dụ "25k" -> 25000, "1.5tr" -> 1500000, "50.000" -> 50000). Nếu thực sự không có số tiền, trả null.
- "type": "INCOME" (nếu là thu nhập, nhận lương, thưởng, được chuyển tiền) hoặc "EXPENSE" (nếu là chi tiêu, mua sắm, ăn uống, thanh toán).
- "category": chọn ĐÚNG MỘT tên danh mục khớp nhất từ danh sách danh mục đã cho và đúng với "type".
- "suggested_wallet": chọn ĐÚNG MỘT tên ví phù hợp nhất từ danh sách ví trong DB của người dùng dựa vào ngữ cảnh (ví dụ: "bằng tài khoản", "chuyển khoản", "ngân hàng", "bank", "ATM", "thẻ" -> chọn ví ngân hàng/tài khoản tương ứng; "tiền mặt" -> chọn ví tiền mặt; "MoMo" -> chọn MoMo). Nếu người dùng không đề cập nguồn tiền nào, trả null.
- "transaction_date": ngày giao dịch dạng YYYY-MM-DD nếu người dùng có nhắc ngày (ví dụ "hôm qua", "3 ngày trước", "01/12"), ngược lại trả null.
- "confidence": số thực 0.0-1.0 phản ánh độ rõ ràng của câu nhập.

Chỉ trả về JSON hợp lệ, không kèm giải thích."""

    parsed, model = generate_json(prompt, timeout=10)
    if not isinstance(parsed, dict):
        return None

    amount = _parse_amount(parsed.get("amount"))
    if amount is None or amount <= 0:
        return None

    tx_type = str(parsed.get("type") or "EXPENSE").strip().upper()
    if tx_type not in ("INCOME", "EXPENSE"):
        tx_type = "EXPENSE"

    allowed_cats = [c["name"] for c in cat_items if c["type"] == tx_type] or [c["name"] for c in cat_items]
    raw_cat = parsed.get("category")
    matched_cat = match_choice(str(raw_cat) if raw_cat else None, allowed_cats)
    if not matched_cat:
        if isinstance(raw_cat, str) and raw_cat.strip() and not allowed_cats:
            matched_cat = raw_cat.strip()
        else:
            matched_cat, _, _ = classify_vietnamese_intent(payload.description)
            matched_cat = match_choice(matched_cat, allowed_cats) or matched_cat

    matched_wallet = match_choice(
        str(parsed.get("suggested_wallet")) if parsed.get("suggested_wallet") else None,
        wallet_names,
    )
    if not matched_wallet and wallet_names:
        matched_wallet = _local_match_wallet(payload.description, wallet_names)

    tx_date = _parse_date(parsed.get("transaction_date"))

    try:
        confidence = float(parsed.get("confidence", 0.9))
    except (TypeError, ValueError):
        confidence = 0.9
    confidence = round(min(max(confidence, 0.0), 1.0), 2)

    desc = parsed.get("description")
    desc_clean = desc.strip() if isinstance(desc, str) and desc.strip() else payload.description.strip()

    return {
        "description": desc_clean,
        "amount": amount,
        "category": matched_cat,
        "type": tx_type,
        "suggested_wallet": matched_wallet,
        "transaction_date": tx_date,
        "confidence": confidence,
        "engine": "gemini",
        "model": model,
    }


@app.api_route("/api/v1/ai/health", methods=["GET", "HEAD"])
def health_check():
    return {
        "status": "ok",
        "service": "budgetly-ai-engine",
        "gemini_configured": is_gemini_configured(),
        "models": {
            "nlp_classifier": "gemini" if is_gemini_configured() else "local-fallback",
            "ocr_engine": "tesseract+gemini" if is_gemini_configured() else "tesseract",
            "insights_engine": "gemini" if is_gemini_configured() else "statistical-weekly",
        }
    }


@app.post("/api/v1/ai/categorize")
def categorize_transaction(payload: TextPayload):
    text = payload.description.strip()
    gemini_result = _categorize_with_gemini(payload)
    if gemini_result:
        return {
            "success": True,
            "data": gemini_result,
        }

    amount = parse_vietnamese_amount(text)
    category, tx_type, confidence = classify_vietnamese_intent(text)
    if payload.categories:
        cat_names = [c.name for c in payload.categories if c.type.upper() == tx_type] or [c.name for c in payload.categories]
        category = match_choice(category, cat_names) or category
    suggested_wallet = _local_match_wallet(text, payload.wallets)

    return {
        "success": True,
        "data": {
            "description": text,
            "amount": amount,
            "category": category,
            "type": tx_type,
            "suggested_wallet": suggested_wallet,
            "confidence": confidence,
            "engine": "local",
        }
    }


@app.post("/api/v1/ai/ocr-receipt")
async def ocr_receipt(
    file: UploadFile = File(None),
    wallets: Optional[str] = Form(None),
    categories: Optional[str] = Form(None),
):
    """Read a receipt by extracting text with Tesseract first, then analyzing with Gemini."""
    parsed_wallets: Optional[List[str]] = None
    parsed_categories: Optional[List[dict]] = None
    if wallets:
        try:
            loaded_w = json.loads(wallets)
            if isinstance(loaded_w, list):
                parsed_wallets = [str(w) for w in loaded_w if str(w).strip()]
        except ValueError:
            parsed_wallets = None
    if categories:
        try:
            loaded_c = json.loads(categories)
            if isinstance(loaded_c, list):
                parsed_categories = [c for c in loaded_c if isinstance(c, dict)]
        except ValueError:
            parsed_categories = None

    if file is not None:
        content = await file.read()
        extracted = extract_receipt(
            content,
            file.content_type or "image/jpeg",
            wallets=parsed_wallets,
            categories=parsed_categories,
        )
        if extracted:
            return {
                "success": True,
                "data": {
                    "merchant": extracted.get("merchant"),
                    "date": extracted.get("date"),
                    "total_amount": extracted.get("total_amount") or 0.0,
                    "confidence": extracted.get("confidence", 0.75),
                    "items": extracted.get("items") or [],
                    "category": extracted.get("category") or "Food & Dining",
                    "suggested_wallet": extracted.get("suggested_wallet"),
                    "raw_text": extracted.get("raw_text"),
                    "engine": extracted.get("engine") or "tesseract+gemini",
                },
            }

        return {
            "success": False,
            "message": "Could not extract receipt data from the image.",
        }

    return {
        "success": True,
        "data": {
            "merchant": "WINMART+ SUPERMARKET DA NANG",
            "date": datetime.utcnow().strftime("%Y-%m-%d"),
            "total_amount": 185000.0,
            "confidence": 0.94,
            "category": "Food & Dining",
            "items": ["TH True Milk 1L", "Sandwich bread", "German sausage"],
            "suggested_wallet": None,
            "engine": "demo",
        }
    }


@app.post("/api/v1/ai/weekly-insights")
def analyze_weekly_insights(payload: WeeklyInsightsPayload):
    """Use Google Gemini to analyze current week's transactions vs previous week."""
    if not is_gemini_configured():
        return {"success": False, "message": "GEMINI_API_KEY not configured"}

    tx_compact = [
        {
            "date": tx.date,
            "amount": round(tx.amount),
            "category": tx.category,
            "description": tx.description[:80],
            "wallet": tx.wallet or "",
        }
        for tx in payload.transactions[:120]
    ]

    prompt = f"""Bạn là chuyên gia phân tích tài chính cá nhân thông minh.
Hãy kiểm tra toàn bộ giao dịch chi tiêu trong tuần hiện tại ({payload.week_start} đến {payload.week_end}), so sánh với tuần trước ({payload.previous_week_start} đến {payload.previous_week_end}) và trung bình các tuần gần đây để phát hiện:
1. Danh mục có chi tiêu tăng bất thường so với tuần trước / trung bình.
2. Các giao dịch đơn lẻ bất thường (số tiền lớn đột biến, lặp lại bất thường, hoặc mua sắm bốc đồng).

Dữ liệu tổng hợp:
- Tổng chi tuần này: {payload.current_week_total:,.0f} VND
- Tổng chi tuần trước: {payload.previous_week_total:,.0f} VND
- Chi theo danh mục tuần này: {json.dumps(payload.current_by_category, ensure_ascii=False)}
- Chi theo danh mục tuần trước: {json.dumps(payload.previous_by_category, ensure_ascii=False)}
- Trung bình các tuần trước theo danh mục: {json.dumps(payload.trailing_avg_by_category, ensure_ascii=False)}
- Toàn bộ giao dịch chi tiêu tuần này: {json.dumps(tx_compact, ensure_ascii=False)}

Trả về DUY NHẤT một JSON object với cấu trúc:
{{
  "summary_vi": "Nhận xét ngắn gọn 1-2 câu bằng tiếng Việt so sánh chi tiêu tuần này với tuần trước.",
  "summary_en": "Concise 1-2 sentence English summary comparing this week vs last week.",
  "anomalies": [
    {{
      "category": "Tên danh mục (khớp danh mục trong dữ liệu)",
      "kind": "category_spike" hoặc "unusual_transaction",
      "current_total": số tiền tuần này hoặc số tiền giao dịch bất thường (số nguyên VND),
      "average": số tiền tuần trước hoặc mức trung bình để so sánh (số nguyên VND),
      "z_score": mức độ bất thường ước lượng (ví dụ 2.1, tối thiểu 1.2),
      "transaction_description": "Mô tả giao dịch nếu kind là unusual_transaction, ngược lại null",
      "transaction_date": "YYYY-MM-DD nếu có, ngược lại null",
      "message": "Giải thích ngắn gọn bằng tiếng Anh",
      "message_vi": "Giải thích ngắn gọn bằng tiếng Việt và gợi ý điều chỉnh"
    }}
  ]
}}

Quy tắc: Chỉ báo cáo các điểm thực sự bất thường dựa trên số liệu thực tế đã cho (tối đa 5 mục). Nếu chi tiêu tuần này bình thường hoặc giảm hợp lý, trả về "anomalies": []. Không bịa số liệu."""

    parsed, model = generate_json(prompt, timeout=15)
    if not isinstance(parsed, dict):
        return {"success": False, "message": "Gemini weekly insights failed"}

    raw_anomalies = parsed.get("anomalies")
    cleaned_anomalies: List[Dict[str, Any]] = []
    if isinstance(raw_anomalies, list):
        for item in raw_anomalies[:5]:
            if not isinstance(item, dict):
                continue
            category = str(item.get("category") or "Miscellaneous").strip()
            kind = str(item.get("kind") or "category_spike").strip()
            if kind not in ("category_spike", "unusual_transaction"):
                kind = "category_spike"
            current_total = _parse_amount(item.get("current_total")) or 0.0
            if current_total <= 0:
                continue
            average_raw = item.get("average")
            try:
                average = max(0.0, float(average_raw)) if average_raw is not None else 0.0
            except (TypeError, ValueError):
                average = 0.0
            try:
                z_val = float(item.get("z_score", 2.0))
            except (TypeError, ValueError):
                z_val = 2.0
            msg_en = str(item.get("message") or "").strip()
            msg_vi = str(item.get("message_vi") or "").strip()
            if not msg_en and not msg_vi:
                continue
            cleaned_anomalies.append({
                "category": category,
                "kind": kind,
                "current_total": round(current_total, 2),
                "average": round(average, 2),
                "z_score": round(max(z_val, 0.1), 2),
                "transaction_description": (
                    str(item["transaction_description"]).strip()
                    if item.get("transaction_description")
                    else None
                ),
                "transaction_date": _parse_date(item.get("transaction_date")),
                "message": msg_en or msg_vi,
                "message_vi": msg_vi or msg_en,
            })

    return {
        "success": True,
        "data": {
            "summary_vi": str(parsed.get("summary_vi") or "").strip() or None,
            "summary_en": str(parsed.get("summary_en") or "").strip() or None,
            "anomalies": cleaned_anomalies,
            "model": model,
            "engine": "gemini",
        },
    }
