"""Gemini vision adapter for Vietnamese receipt OCR.

Why REST instead of the SDK: the AI engine keeps its dependency list small and
stable, and a missing key or a network error simply degrades to the demo
payload that the Core API already knows how to fall back from.

Configuration (``ai_engine/.env``, git-ignored):
    GEMINI_API_KEY=...
    GEMINI_MODEL=gemini-2.5-flash
"""

from __future__ import annotations

import base64
import json
import os
import re
import urllib.error
import urllib.request
from datetime import datetime

ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
DEFAULT_MODEL = "gemini-3.8-flash"
# Free-tier models get saturated (HTTP 503 / long queues) fairly often, so the
# adapter walks a short list and returns the first answer that parses.
MODEL_FALLBACKS = (
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
    "gemini-3.7-flash",
    "gemini-flash-latest",
)
TIMEOUT_SECONDS = 25

PROMPT = """Bạn là hệ thống OCR hoá đơn tiếng Việt. Đọc ảnh và chỉ trả về JSON với đúng các khoá:
- "merchant": tên cửa hàng/đơn vị bán, hoặc null nếu không đọc được.
- "date": ngày trên hoá đơn theo dạng YYYY-MM-DD, hoặc null nếu không thấy/không chắc.
- "total_amount": tổng tiền thanh toán cuối cùng, số VND thuần không dấu phân cách
  (ví dụ 275.000 VNĐ -> 275000), hoặc null nếu không thấy.
- "items": mảng tên các mặt hàng đọc được, mảng rỗng nếu không có.
- "confidence": số thực 0.0-1.0 phản ánh độ rõ của ảnh và độ đầy đủ của dữ liệu.

Quy tắc: không suy diễn, không bịa số; ưu tiên dòng "Tổng cộng"/"Thành tiền".
Chỉ trả JSON, không kèm giải thích."""


# --------------------------------------------------------------------- config
def load_env(path: str | None = None) -> None:
    """Load ``KEY=value`` lines from ai_engine/.env without extra dependencies."""
    env_path = path or os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
    if not os.path.exists(env_path):
        return
    with open(env_path, encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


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

    return {
        "merchant": merchant,
        "date": date,
        "total_amount": total,
        "items": items,
        "confidence": round(confidence, 2),
    }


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
def _post(payload: dict, model: str) -> dict | None:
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
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            return json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return None


def _payload(image_bytes: bytes, mime_type: str) -> dict:
    return {
        "contents": [{
            "role": "user",
            "parts": [
                {"text": PROMPT},
                {"inline_data": {"mime_type": mime_type, "data": base64.b64encode(image_bytes).decode("ascii")}},
            ],
        }],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.0},
    }


def extract_receipt(image_bytes: bytes, mime_type: str = "image/jpeg") -> dict | None:
    """Read a receipt image with Gemini and return a normalised dict, or ``None``.

    Tries the configured model first, then the fallbacks, because a free-tier
    model can answer 503 during peak hours while another one still works.
    """
    if not image_bytes or not api_key():
        return None

    payload = _payload(image_bytes, mime_type)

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
            return result

    return None

