"""Gemini & Tesseract adapter for Vietnamese receipt OCR and structured AI JSON.

For receipt OCR, we first extract text from the image using the installed
``pytesseract`` + ``Pillow`` libraries, then send the full extracted text to
the Google Gemini API to identify merchant, date, total amount, items,
suggested category, and suggested wallet (matching the user's DB wallets).
When Tesseract yields empty text and a Gemini key is configured, we fall back
to Gemini Vision directly.

Configuration (``ai_engine/.env`` or root ``.env``, git-ignored):
    GEMINI_API_KEY=...
    GEMINI_MODEL=gemini-2.5-flash-lite
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import unicodedata
import urllib.error
import urllib.request
from datetime import datetime

ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
DEFAULT_MODEL = "gemini-3.5-flash-lite"
# Free-tier models can get saturated (HTTP 503 / rate-limited) or unavailable,
# so the adapter walks a short list of real Gemini models and returns the first
# valid JSON answer.
MODEL_FALLBACKS = (
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
)
TIMEOUT_SECONDS = 25
TEXT_TIMEOUT_SECONDS = 12

PROMPT = """Bạn là hệ thống OCR hoá đơn tiếng Việt. Đọc ảnh và chỉ trả về JSON với đúng các khoá:
- "merchant": tên cửa hàng/đơn vị bán, hoặc null nếu không đọc được.
- "date": ngày trên hoá đơn theo dạng YYYY-MM-DD, hoặc null nếu không thấy/không chắc.
- "total_amount": tổng tiền thanh toán cuối cùng, số VND thuần không dấu phân cách
  (ví dụ 275.000 VNĐ -> 275000), hoặc null nếu không thấy.
- "items": mảng tên các mặt hàng đọc được, mảng rỗng nếu không có.
- "suggested_category": tên danh mục chi tiêu phù hợp nhất từ danh sách danh mục được cung cấp (hoặc "Food & Dining").
- "suggested_wallet": tên ví phù hợp nhất từ danh sách ví được cung cấp nếu hoá đơn có ghi hình thức thanh toán (ví dụ Tiền mặt -> ví tiền mặt, Chuyển khoản/ATM/Thẻ -> ví ngân hàng), hoặc null nếu không rõ.
- "confidence": số thực 0.0-1.0 phản ánh độ rõ của ảnh và độ đầy đủ của dữ liệu.

Quy tắc: không suy diễn, không bịa số; ưu tiên dòng "Tổng cộng"/"Thành tiền".
Chỉ trả JSON, không kèm giải thích."""


# --------------------------------------------------------------------- config
def _load_env_file(env_path: str) -> None:
    if not os.path.exists(env_path):
        return
    with open(env_path, encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            env_key = key.strip()
            cleaned_val = value.strip().strip('"').strip("'")
            if cleaned_val and not os.environ.get(env_key, "").strip():
                os.environ[env_key] = cleaned_val


def load_env(path: str | None = None) -> None:
    """Load ``KEY=value`` lines from ``ai_engine/.env`` and repo root ``.env``."""
    if path:
        _load_env_file(path)
        return
    base_dir = os.path.dirname(os.path.dirname(__file__))
    _load_env_file(os.path.join(base_dir, ".env"))
    _load_env_file(os.path.join(os.path.dirname(base_dir), ".env"))


def api_key() -> str | None:
    load_env()
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    return key or None


def model_name() -> str:
    load_env()
    return os.environ.get("GEMINI_MODEL", "").strip() or DEFAULT_MODEL


def is_configured() -> bool:
    return api_key() is not None


def candidate_models() -> list[str]:
    """Configured model first, then the fallbacks, without duplicates."""
    ordered = [model_name(), *MODEL_FALLBACKS]
    seen: set[str] = set()
    result: list[str] = []
    for model in ordered:
        if model and model not in seen:
            seen.add(model)
            result.append(model)
    return result


# --------------------------------------------------------------------- helpers
def _strip_diacritics(text: str) -> str:
    normalized = unicodedata.normalize("NFD", str(text))
    without_marks = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    return without_marks.replace("đ", "d").replace("Đ", "D")


def _normalize_text(text: str) -> str:
    return " ".join(_strip_diacritics(text).lower().split())


def match_choice(candidate: str | None, options: list[str] | None) -> str | None:
    """Match a model-returned option against exact user options."""
    if not candidate or not options:
        return None
    clean_candidate = _normalize_text(candidate)
    if not clean_candidate:
        return None
    for opt in options:
        if _normalize_text(opt) == clean_candidate:
            return opt
    for opt in options:
        norm_opt = _normalize_text(opt)
        if clean_candidate in norm_opt or norm_opt in clean_candidate:
            return opt
    return None


# --------------------------------------------------------------------- parsing
def _parse_amount(value) -> float | None:
    """Turn 275.000 / "275,000 VNĐ" / 275000.0 into 275000.0."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value) if value > 0 else None

    cleaned = re.sub(r"[^\d,.-]", "", str(value))
    if not cleaned:
        return None
    if "," in cleaned and "." in cleaned:
        # Last separator is the decimal marker.
        decimal_sep = "," if cleaned.rfind(",") > cleaned.rfind(".") else "."
        cleaned = cleaned.replace("." if decimal_sep == "," else ",", "")
        cleaned = cleaned.replace(decimal_sep, ".")
    elif "," in cleaned:
        head, _, tail = cleaned.partition(",")
        cleaned = cleaned.replace(",", "") if len(tail) == 3 else f"{head}.{tail}"
    elif "." in cleaned and len(cleaned.rsplit(".", 1)[1]) == 3:
        cleaned = cleaned.replace(".", "")

    try:
        amount = float(cleaned)
    except ValueError:
        return None
    return amount if amount > 0 else None


def _parse_date(value) -> str | None:
    """Accept ISO dates and the Vietnamese DD/MM/YYYY form, normalise to ISO."""
    if not value or not isinstance(value, str):
        return None
    text = value.strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(text, fmt).date().isoformat()
        except ValueError:
            continue
    return None


def _parse_items(value) -> list[str]:
    if not isinstance(value, list):
        return []
    items: list[str] = []
    for entry in value:
        if isinstance(entry, str):
            name = entry.strip()
        elif isinstance(entry, dict):
            name = str(entry.get("name") or entry.get("description") or "").strip()
        else:
            name = ""
        if name:
            items.append(name)
    return items


def normalize(raw) -> dict | None:
    """Validate and normalise the model payload; ``None`` when nothing usable came back."""
    if not isinstance(raw, dict):
        return None

    merchant = raw.get("merchant")
    merchant = merchant.strip() if isinstance(merchant, str) and merchant.strip() else None

    total = _parse_amount(raw.get("total_amount"))
    date = _parse_date(raw.get("date"))
    items = _parse_items(raw.get("items"))

    try:
        confidence = float(raw.get("confidence", 0.5))
    except (TypeError, ValueError):
        confidence = 0.5
    confidence = min(max(confidence, 0.0), 1.0)

    if merchant is None and total is None:
        return None

    result = {
        "merchant": merchant,
        "date": date,
        "total_amount": total,
        "items": items,
        "confidence": round(confidence, 2),
    }

    suggested_cat = raw.get("suggested_category") or raw.get("category")
    if isinstance(suggested_cat, str) and suggested_cat.strip():
        result["category"] = suggested_cat.strip()

    suggested_wallet = raw.get("suggested_wallet")
    if isinstance(suggested_wallet, str) and suggested_wallet.strip():
        result["suggested_wallet"] = suggested_wallet.strip()

    return result


def extract_json(text: str) -> dict | None:
    """Parse a JSON object out of the model text, tolerating code fences."""
    if not text:
        return None
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```[a-zA-Z]*\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    start, end = cleaned.find("{"), cleaned.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        return json.loads(cleaned[start:end + 1])
    except ValueError:
        return None


# --------------------------------------------------------------------- request
def _post(payload: dict, model: str, timeout: int | None = None) -> dict | None:
    key = api_key()
    if not key:
        return None

    url = ENDPOINT.format(model=model, key=key)
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout or TIMEOUT_SECONDS) as response:
            return json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return None


def generate_json(prompt: str, timeout: int = TEXT_TIMEOUT_SECONDS) -> tuple[dict | None, str | None]:
    """Send a text prompt to Google Gemini and parse a JSON object response."""
    if not prompt or not api_key():
        return None, None

    payload = {
        "contents": [{
            "role": "user",
            "parts": [{"text": prompt}],
        }],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.0},
    }

    for model in candidate_models():
        body = _post(payload, model, timeout=timeout)
        if not body:
            continue

        try:
            parts = body["candidates"][0]["content"]["parts"]
        except (KeyError, IndexError, TypeError):
            continue

        text = "".join(part.get("text", "") for part in parts if isinstance(part, dict))
        parsed = extract_json(text)
        if isinstance(parsed, dict):
            return parsed, model

    return None, None


# --------------------------------------------------------------------- Tesseract OCR + Gemini analysis
def extract_text_with_tesseract(image_bytes: bytes) -> str:
    """Use pytesseract + Pillow to extract raw text from a receipt image."""
    if not image_bytes:
        return ""
    try:
        import pytesseract
        from PIL import Image, ImageOps
    except ImportError:
        return ""

    tesseract_cmd = os.environ.get("TESSERACT_CMD", "").strip()
    if tesseract_cmd and os.path.exists(tesseract_cmd):
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            # Upscale small receipts so small font totals remain legible.
            if img.width < 1100:
                scale = min(2.5, 1100 / max(img.width, 1))
                img = img.resize(
                    (max(1, int(img.width * scale)), max(1, int(img.height * scale))),
                    Image.Resampling.LANCZOS,
                )
            gray = ImageOps.grayscale(img)
            enhanced = ImageOps.autocontrast(gray, cutoff=1)

            for lang in ("vie+eng", "eng", None):
                try:
                    kwargs = {"config": "--psm 6"}
                    if lang:
                        kwargs["lang"] = lang
                    text = pytesseract.image_to_string(enhanced, **kwargs)
                    if text and text.strip():
                        return text.strip()
                except Exception:
                    continue
    except Exception:
        return ""

    return ""


def _build_context_suffix(
    wallets: list[str] | None = None,
    categories: list[dict] | None = None,
) -> str:
    wallet_names = [w for w in (wallets or []) if isinstance(w, str) and w.strip()]
    cat_names = []
    for c in categories or []:
        if isinstance(c, dict) and c.get("name"):
            c_type = str(c.get("type") or "EXPENSE").upper()
            if c_type == "EXPENSE":
                cat_names.append(str(c["name"]).strip())
        elif isinstance(c, str) and c.strip():
            cat_names.append(c.strip())

    parts = []
    if cat_names:
        parts.append(f"Danh mục chi tiêu hiện có của người dùng: {json.dumps(cat_names, ensure_ascii=False)}")
    if wallet_names:
        parts.append(f"Danh sách ví thanh toán hiện có của người dùng: {json.dumps(wallet_names, ensure_ascii=False)}")
    return "\n".join(parts)


def analyze_receipt_text_with_gemini(
    raw_text: str,
    wallets: list[str] | None = None,
    categories: list[dict] | None = None,
) -> dict | None:
    """Send Tesseract-extracted receipt text to Google Gemini for structured parsing."""
    if not raw_text or not api_key():
        return None

    context = _build_context_suffix(wallets, categories)
    prompt = f"""Bạn là trợ lý phân tích hoá đơn tài chính tiếng Việt.
Dưới đây là toàn bộ nội dung văn bản thô được tách từ ảnh hoá đơn bằng OCR:
---
{raw_text}
---
{context}

Hãy phân tích và trả về DUY NHẤT một JSON object với các khoá:
- "merchant": tên cửa hàng/đơn vị bán ngắn gọn rõ ràng, hoặc null nếu không rõ.
- "date": ngày trên hoá đơn định dạng YYYY-MM-DD, hoặc null nếu không có.
- "total_amount": tổng số tiền thanh toán cuối cùng dạng số VND (ví dụ 275.000 -> 275000). Ưu tiên dòng "Tổng cộng", "Thành tiền", "Tổng thanh toán", "Total".
- "items": mảng chuỗi tên các mặt hàng chính trên hoá đơn (tối đa 12 mục).
- "suggested_category": chọn ĐÚNG MỘT tên danh mục phù hợp nhất từ danh sách danh mục hiện có (nếu không có danh sách thì chọn trong ["Food & Dining", "Shopping", "Transportation", "Utilities", "Entertainment", "Healthcare", "Miscellaneous"]).
- "suggested_wallet": chọn ĐÚNG MỘT tên ví phù hợp nhất từ danh sách ví của người dùng dựa trên phương thức thanh toán trên hoá đơn (ví dụ "Tiền mặt" -> ví tiền mặt; "Chuyển khoản", "QR", "ATM", "Thẻ", "Bank" -> ví ngân hàng/tài khoản; "MoMo" -> MoMo), hoặc null nếu hoá đơn không đề cập nguồn tiền.
- "confidence": số thực 0.0-1.0 phản ánh mức độ đầy đủ và chắc chắn của dữ liệu đọc được.

Chỉ trả về JSON hợp lệ, không thêm markdown hay giải thích."""

    parsed, model = generate_json(prompt, timeout=TIMEOUT_SECONDS)
    if not parsed:
        return None
    result = normalize(parsed)
    if not result:
        return None

    # Enforce exact user category & wallet match when options were supplied.
    expense_cats = [
        c["name"] for c in (categories or [])
        if isinstance(c, dict) and c.get("name") and str(c.get("type", "EXPENSE")).upper() == "EXPENSE"
    ]
    matched_cat = match_choice(result.get("category"), expense_cats)
    if matched_cat:
        result["category"] = matched_cat
    elif not result.get("category"):
        result["category"] = "Food & Dining"

    matched_wallet = match_choice(result.get("suggested_wallet"), wallets)
    result["suggested_wallet"] = matched_wallet
    if model:
        result["model"] = model
    result["raw_text"] = raw_text
    return result


def parse_receipt_text_locally(
    raw_text: str,
    wallets: list[str] | None = None,
    categories: list[dict] | None = None,
) -> dict | None:
    """Deterministic fallback parser for Tesseract raw text when Gemini is unavailable."""
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
    if not lines:
        return None

    # Merchant: first non-phone/non-address/non-date header line.
    merchant = None
    for line in lines[:5]:
        folded = _normalize_text(line)
        if any(tok in folded for tok in ("ngay", "gio", "sdt", "dt:", "tel", "dia chi", "hoa don")):
            continue
        if len(re.sub(r"[^a-zA-ZÀ-ỹ]", "", line)) >= 3:
            merchant = line[:80]
            break

    # Date extraction.
    parsed_date = None
    date_match = re.search(r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2})\b", raw_text)
    if date_match:
        token = date_match.group(1)
        for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%Y/%m/%d", "%d/%m/%y", "%d-%m-%y"):
            try:
                parsed_date = datetime.strptime(token, fmt).date().isoformat()
                break
            except ValueError:
                continue

    # Amount extraction: prioritize total lines.
    total_amount = None
    total_keywords = ("tong cong", "thanh tien", "tong thanh toan", "tong tien", "total", "grand total", "phai tra")
    amount_candidates: list[float] = []
    for line in lines:
        folded = _normalize_text(line)
        nums = re.findall(r"\d{1,3}(?:[.,]\d{3})+|\d{4,9}", line)
        parsed_nums = [v for n in nums if (v := _parse_amount(n)) is not None and 1000 <= v <= 500_000_000]
        if not parsed_nums:
            continue
        if any(k in folded for k in total_keywords):
            total_amount = max(parsed_nums)
            break
        amount_candidates.extend(parsed_nums)

    if total_amount is None and amount_candidates:
        total_amount = max(amount_candidates)

    if merchant is None and total_amount is None:
        return None

    # Items: lines that contain a price and are not totals/metadata.
    items: list[str] = []
    skip_words = (*total_keywords, "ngay", "gio", "thanh toan", "tien mat", "chuyen khoan", "cam on", "giam gia", "thue", "vat")
    for line in lines:
        folded = _normalize_text(line)
        if any(w in folded for w in skip_words):
            continue
        if re.search(r"\d{1,3}(?:[.,]\d{3})+|\d{4,}", line):
            name_part = re.sub(r"\s*\d[\d.,]*\s*(?:vnd|vnđ|đ|d)?\s*$", "", line, flags=re.IGNORECASE).strip(" -:")
            if len(name_part) >= 2 and name_part != merchant:
                items.append(name_part)
    items = items[:12]

    # Simple category inference.
    folded_all = _normalize_text(raw_text)
    category = "Miscellaneous"
    if any(k in folded_all for k in ("ca phe", "cafe", "tra sua", "com", "pho", "bun", "nha hang", "an uong", "sieu thi", "winmart", "bach hoa", "food", "milk", "sua")):
        category = "Food & Dining"
    elif any(k in folded_all for k in ("nha sach", "sach", "but", "shopee", "lazada", "quan ao", "thoi trang", "shop")):
        category = "Shopping"
    elif any(k in folded_all for k in ("xang", "grab", "be", "taxi", "gui xe")):
        category = "Transportation"
    elif any(k in folded_all for k in ("dien", "nuoc", "internet", "wifi")):
        category = "Utilities"
    elif any(k in folded_all for k in ("thuoc", "nha thuoc", "benh vien", "kham")):
        category = "Healthcare"

    expense_cats = [
        c["name"] for c in (categories or [])
        if isinstance(c, dict) and c.get("name") and str(c.get("type", "EXPENSE")).upper() == "EXPENSE"
    ]
    matched_cat = match_choice(category, expense_cats) or category

    # Simple wallet inference.
    suggested_wallet = None
    if wallets:
        matched_wallet = match_choice(raw_text, wallets)
        if matched_wallet:
            suggested_wallet = matched_wallet
        elif any(k in folded_all for k in ("tien mat", "cash")):
            suggested_wallet = next((w for w in wallets if any(t in _normalize_text(w) for t in ("tien mat", "cash"))), None)
        elif any(k in folded_all for k in ("chuyen khoan", "ngan hang", "bank", "vietcombank", "techcombank", "mb", "acb", "the ", "atm", "qr")):
            suggested_wallet = next((w for w in wallets if any(t in _normalize_text(w) for t in ("tai khoan", "ngan hang", "bank", "atm", "the"))), None)
        elif "momo" in folded_all:
            suggested_wallet = next((w for w in wallets if "momo" in _normalize_text(w)), None)

    return {
        "merchant": merchant,
        "date": parsed_date,
        "total_amount": total_amount or 0.0,
        "items": items,
        "confidence": 0.72 if total_amount else 0.5,
        "category": matched_cat,
        "suggested_wallet": suggested_wallet,
        "raw_text": raw_text,
    }


def _payload(
    image_bytes: bytes,
    mime_type: str,
    wallets: list[str] | None = None,
    categories: list[dict] | None = None,
) -> dict:
    context = _build_context_suffix(wallets, categories)
    full_prompt = f"{PROMPT}\n\n{context}" if context else PROMPT
    return {
        "contents": [{
            "role": "user",
            "parts": [
                {"text": full_prompt},
                {"inline_data": {"mime_type": mime_type, "data": base64.b64encode(image_bytes).decode("ascii")}},
            ],
        }],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.0},
    }


def extract_receipt(
    image_bytes: bytes,
    mime_type: str = "image/jpeg",
    wallets: list[str] | None = None,
    categories: list[dict] | None = None,
) -> dict | None:
    """Extract receipt data: first via Tesseract text + Gemini analysis, with Vision/local fallbacks."""
    if not image_bytes:
        return None

    # Step 1: Extract raw text using installed Tesseract OCR.
    raw_text = extract_text_with_tesseract(image_bytes)

    # Step 2: Send extracted raw text to Google Gemini API for structured analysis.
    if raw_text and len(raw_text.strip()) >= 8:
        if api_key():
            gemini_from_text = analyze_receipt_text_with_gemini(raw_text, wallets=wallets, categories=categories)
            if gemini_from_text:
                gemini_from_text["engine"] = "tesseract+gemini"
                return gemini_from_text

        local_from_text = parse_receipt_text_locally(raw_text, wallets=wallets, categories=categories)
        if local_from_text:
            local_from_text["engine"] = "tesseract"
            return local_from_text

    # Step 3: Fallback to Gemini Vision directly when Tesseract yielded no usable text.
    if not api_key():
        return None

    payload = _payload(image_bytes, mime_type, wallets=wallets, categories=categories)
    expense_cats = [
        c["name"] for c in (categories or [])
        if isinstance(c, dict) and c.get("name") and str(c.get("type", "EXPENSE")).upper() == "EXPENSE"
    ]

    for model in candidate_models():
        body = _post(payload, model)
        if not body:
            continue

        try:
            parts = body["candidates"][0]["content"]["parts"]
        except (KeyError, IndexError, TypeError):
            continue

        text = "".join(part.get("text", "") for part in parts if isinstance(part, dict))
        result = normalize(extract_json(text))
        if result:
            result["model"] = model
            result["engine"] = "gemini-vision"
            matched_cat = match_choice(result.get("category"), expense_cats)
            if matched_cat:
                result["category"] = matched_cat
            elif not result.get("category"):
                result["category"] = "Food & Dining"
            result["suggested_wallet"] = match_choice(result.get("suggested_wallet"), wallets)
            return result

    return None
