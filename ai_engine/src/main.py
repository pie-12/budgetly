import re
from datetime import datetime
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List

# The module is executed with ``--app-dir ai_engine/src``, so it is importable as
# a top-level module; the relative form keeps it usable when imported in tests.
try:
    from ocr import extract_receipt
except ImportError:  # pragma: no cover - only hit when imported as a package
    from .ocr import extract_receipt

app = FastAPI(
    title="Budgetly AI Microservice Engine",
    version="1.0.0",
    description="Dedicated AI service for NLP smart parsing, Receipt OCR, and Financial Forecasting"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TextPayload(BaseModel):
    description: str

class OCRResult(BaseModel):
    merchant: Optional[str]
    date: Optional[str]
    total_amount: float
    confidence: float
    category: str
    items: List[str]

def parse_vietnamese_amount(text: str) -> float:
    text_clean = text.lower()
    tr_match = re.search(r'(\d+(?:[.,]\d+)?)\s*(?:tr|triệu)', text_clean)
    if tr_match:
        return float(tr_match.group(1).replace(',', '.')) * 1_000_000

    k_match = re.search(r'(\d+(?:[.,]\d+)?)\s*(?:k|nghìn|ngàn)', text_clean)
    if k_match:
        return float(k_match.group(1).replace(',', '.')) * 1_000

    num_match = re.search(r'\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{4,9}\b', text_clean)
    if num_match:
        return float(re.sub(r'[.,]', '', num_match.group(0)))

    return 50000.0

def classify_vietnamese_intent(text: str):
    t = text.lower()
    if any(k in t for k in ["lương", "thưởng", "thu nhập", "chuyển khoản đến"]):
        return "Salary & Income", "INCOME", 0.95
    if any(k in t for k in ["phở", "cơm", "ăn", "uống", "cà phê", "cafe", "trà sữa", "bánh"]):
        return "Food & Dining", "EXPENSE", 0.93
    if any(k in t for k in ["xăng", "xe", "grab", "be", "taxi", "gửi xe"]):
        return "Transportation", "EXPENSE", 0.94
    if any(k in t for k in ["mua", "shopee", "quần áo", "áo", "giày", "tiki"]):
        return "Shopping", "EXPENSE", 0.91
    if any(k in t for k in ["phim", "cgv", "game", "du lịch"]):
        return "Entertainment", "EXPENSE", 0.89
    if any(k in t for k in ["điện", "nước", "wifi", "tiền nhà", "internet"]):
        return "Utilities", "EXPENSE", 0.92
    return "Miscellaneous", "EXPENSE", 0.75

@app.get("/api/v1/ai/health")
def health_check():
    return {
        "status": "ok",
        "service": "budgetly-ai-engine",
        "models": {
            "nlp_classifier": "active",
            "ocr_engine": "ready",
            "forecast_engine": "active"
        }
    }

@app.post("/api/v1/ai/categorize")
def categorize_transaction(payload: TextPayload):
    text = payload.description.strip()
    amount = parse_vietnamese_amount(text)
    category, tx_type, confidence = classify_vietnamese_intent(text)

    return {
        "success": True,
        "data": {
            "description": text,
            "amount": amount,
            "category": category,
            "type": tx_type,
            "confidence": confidence
        }
    }

@app.post("/api/v1/ai/ocr-receipt")
async def ocr_receipt(file: UploadFile = File(None)):
    """Read a receipt with Gemini vision; fall back to the demo payload.

    The demo payload keeps the endpoint usable in a classroom demo without a
    key or network, and the Core API reports which source answered.
    """
    if file is not None:
        content = await file.read()
        extracted = extract_receipt(content, file.content_type or "image/jpeg")
        if extracted:
            return {
                "success": True,
                "data": {
                    **extracted,
                    "category": "Food & Dining",
                    "engine": "gemini",
                },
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
            "engine": "demo",
        }
    }
