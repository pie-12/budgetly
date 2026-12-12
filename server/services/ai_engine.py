"""Client for the dedicated AI microservice that lives in ``ai_engine/``.

The Core API keeps a deterministic local implementation of the NLP/weekly-insight
heuristics so the product keeps working when the microservice is not running.
When ``AI_ENGINE_URL`` is configured and the engine answers in time, its models
take precedence and the response reports ``source="ai_engine"``.

Every function here degrades to ``None`` instead of raising: a slow or broken
AI service must never take the financial CRUD API down with it.
"""

from __future__ import annotations

import json
import logging
import os
import urllib.error
import urllib.request
import uuid

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 10.0

#: Vision/OCR needs a wider budget than the text parser (model fallbacks, upload).
DEFAULT_OCR_TIMEOUT_SECONDS = 60.0

#: Receipt images above this size are rejected before they reach the engine.
MAX_RECEIPT_BYTES = 5 * 1024 * 1024


def engine_url() -> str | None:
    """Return the configured AI engine base URL, or ``None`` when disabled."""
    url = os.getenv("AI_ENGINE_URL", "").strip()
    return url.rstrip("/") or None


def is_enabled() -> bool:
    """Whether an AI engine endpoint is configured for this process."""
    return engine_url() is not None


def _timeout() -> float:
    raw = os.getenv("AI_ENGINE_TIMEOUT_SECONDS", "").strip()
    try:
        return float(raw) if raw else DEFAULT_TIMEOUT_SECONDS
    except ValueError:
        return DEFAULT_TIMEOUT_SECONDS


def _ocr_timeout() -> float:
    """Vision/OCR calls get a wider timeout budget."""
    raw = os.getenv("AI_ENGINE_OCR_TIMEOUT_SECONDS", "").strip()
    try:
        return float(raw) if raw else DEFAULT_OCR_TIMEOUT_SECONDS
    except ValueError:
        return DEFAULT_OCR_TIMEOUT_SECONDS


def _read_envelope(request: urllib.request.Request, timeout: float | None = None) -> dict | None:
    """POST ``request`` and unwrap the ``{"success": true, "data": {...}}`` body."""
    try:
        with urllib.request.urlopen(request, timeout=timeout or _timeout()) as response:
            raw = response.read().decode("utf-8", errors="replace")
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        logger.warning("AI engine request failed: %s", exc)
        return None

    try:
        body = json.loads(raw or "{}")
    except ValueError:
        logger.warning("AI engine returned invalid JSON")
        return None

    if not isinstance(body, dict) or not body.get("success"):
        logger.warning("AI engine rejected the request: %s", raw[:200])
        return None

    data = body.get("data")
    return data if isinstance(data, dict) else None


def _as_number(value) -> float | None:
    """Accept ``45000``/``45000.0``/``"45000"`` but reject booleans and garbage."""
    if isinstance(value, bool) or value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def categorize(
    text: str,
    wallets: list[str] | None = None,
    categories: list[dict] | None = None,
    today: str | None = None,
) -> dict | None:
    """Parse a free-form sentence with the AI engine's NLP model."""
    base = engine_url()
    if not base:
        return None

    payload: dict = {"description": text}
    if wallets is not None:
        payload["wallets"] = wallets
    if categories is not None:
        payload["categories"] = categories
    if today is not None:
        payload["today"] = today

    request = urllib.request.Request(
        f"{base}/api/v1/ai/categorize",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    data = _read_envelope(request)
    if not data:
        return None

    amount = _as_number(data.get("amount"))
    confidence = _as_number(data.get("confidence"))
    category = data.get("category")
    tx_type = data.get("type")

    if amount is None or confidence is None:
        logger.warning("AI engine categorize payload is missing a numeric field")
        return None
    if not isinstance(category, str) or not category.strip():
        return None
    if not isinstance(tx_type, str) or tx_type.strip().upper() not in {"INCOME", "EXPENSE"}:
        return None

    suggested_wallet = data.get("suggested_wallet")
    if isinstance(suggested_wallet, str):
        suggested_wallet = suggested_wallet.strip() or None
    else:
        suggested_wallet = None

    tx_date = data.get("transaction_date")
    if isinstance(tx_date, str):
        tx_date = tx_date.strip() or None
    else:
        tx_date = None

    return {
        "description": str(data.get("description") or text).strip(),
        "amount": amount,
        "category": category.strip(),
        "type": tx_type.strip().upper(),
        "suggested_wallet": suggested_wallet,
        "transaction_date": tx_date,
        "confidence": confidence,
    }


def scan_receipt(
    filename: str,
    content: bytes,
    content_type: str = "image/jpeg",
    wallets: list[str] | None = None,
    categories: list[dict] | None = None,
) -> dict | None:
    """Send a receipt image to the AI engine's OCR endpoint."""
    base = engine_url()
    if not base or not content:
        return None

    boundary = f"----budgetly{uuid.uuid4().hex}"
    chunks: list[bytes] = []

    if wallets is not None:
        chunks.append(
            (
                f"--{boundary}\r\n"
                'Content-Disposition: form-data; name="wallets"\r\n\r\n'
                f"{json.dumps(wallets, ensure_ascii=False)}\r\n"
            ).encode("utf-8")
        )
    if categories is not None:
        chunks.append(
            (
                f"--{boundary}\r\n"
                'Content-Disposition: form-data; name="categories"\r\n\r\n'
                f"{json.dumps(categories, ensure_ascii=False)}\r\n"
            ).encode("utf-8")
        )

    chunks.append(
        (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
            f"Content-Type: {content_type}\r\n\r\n"
        ).encode("utf-8")
    )
    chunks.append(content)
    chunks.append(f"\r\n--{boundary}--\r\n".encode("utf-8"))
    body = b"".join(chunks)

    request = urllib.request.Request(
        f"{base}/api/v1/ai/ocr-receipt",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    data = _read_envelope(request, timeout=_ocr_timeout())
    if not data:
        return None

    total = _as_number(data.get("total_amount"))
    confidence = _as_number(data.get("confidence"))
    if total is None or confidence is None:
        logger.warning("AI engine OCR payload is missing a numeric field")
        return None

    items = data.get("items")
    suggested_wallet = data.get("suggested_wallet")
    if isinstance(suggested_wallet, str):
        suggested_wallet = suggested_wallet.strip() or None
    else:
        suggested_wallet = None

    return {
        "merchant": data.get("merchant"),
        "date": data.get("date"),
        "total_amount": total,
        "confidence": confidence,
        "items": [str(item) for item in items] if isinstance(items, list) else [],
        "category": data.get("category") or "Food & Dining",
        "suggested_wallet": suggested_wallet,
        "raw_text": data.get("raw_text"),
    }


def analyze_weekly_insights(payload: dict) -> dict | None:
    """Send weekly transaction data to the AI engine for Gemini anomaly analysis."""
    base = engine_url()
    if not base:
        return None

    request = urllib.request.Request(
        f"{base}/api/v1/ai/weekly-insights",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    return _read_envelope(request, timeout=max(_timeout(), 15.0))
