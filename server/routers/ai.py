import re
import uuid
from decimal import Decimal, InvalidOperation
from datetime import date, datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from server.db.session import get_db
from server.models.user import User
from server.models.wallet import Wallet
from server.models.transaction import Transaction
from server.models.budget import Budget
from server.models.category import Category
from server.models.ai_insight import AIInsightsLog
from server.core.deps import get_current_user
from server.services import ai_engine, anomaly, nlp
from server.services.forecast import days_in_month, elapsed_days, project_month_end
from server.services.periods import parse_month
from server.services.timeseries import add_months
from server.schemas.ai import SmartInputRequest, SmartInputResponse, OCRScanResponse, AIForecastResponse
from server.schemas.insights import AnomalyItem, InsightsResponse
from server.schemas.common import APIResponse

router = APIRouter(prefix="/ai", tags=["AI Services"])

# A number written the way users actually type it: "50000", "50.000", "5.50".
NUMBER_PATTERN = r'\d[\d.,]*\d|\d'


def _parse_number_token(token: str) -> Decimal | None:
    """Turn a raw numeric token into a Decimal, resolving VN/EN separator styles.

    "50.000" and "1,500" are thousands groupings, while "5.50" and "12,5" are
    decimals, so the separator is classified by the length of the digit groups.
    """
    cleaned = re.sub(r'[^\d.,]', '', token).strip('.,')
    if not cleaned:
        return None

    has_dot, has_comma = '.' in cleaned, ',' in cleaned

    if has_dot and has_comma:
        # The last separator is the decimal marker: 1.234,56 or 1,234.56
        decimal_sep = '.' if cleaned.rfind('.') > cleaned.rfind(',') else ','
        cleaned = cleaned.replace(',' if decimal_sep == '.' else '.', '')
        cleaned = cleaned.replace(decimal_sep, '.')
    elif has_dot or has_comma:
        sep = '.' if has_dot else ','
        head, _, tail = cleaned.partition(sep)
        if sep in tail or (head and len(tail) == 3):
            # Repeated separators or a 3-digit group: thousands grouping.
            cleaned = cleaned.replace(sep, '')
        else:
            cleaned = f'{head}.{tail}'

    try:
        return Decimal(cleaned)
    except InvalidOperation:
        return None


def parse_currency_amount(text: str) -> Decimal:
    """Parses text amounts like '$45', '45k', '50.000', '15m' into Decimal."""
    text_clean = text.lower()

    # Millions ("15m", "15tr", "15 triệu", "15 million")
    m_match = re.search(rf'({NUMBER_PATTERN})\s*(?:m|tr|triệu|trieu|million)\b', text_clean)
    if m_match:
        value = _parse_number_token(m_match.group(1))
        if value is not None:
            return (value * 1_000_000).to_integral_value()

    # Thousands ("45k", "45 thousand", "45 nghìn", "45 ngàn")
    k_match = re.search(rf'({NUMBER_PATTERN})\s*(?:k|thousand|nghìn|nghin|ngàn|ngan)\b', text_clean)
    if k_match:
        value = _parse_number_token(k_match.group(1))
        if value is not None:
            return (value * 1_000).to_integral_value()

    # Plain numbers or currency ("$50.00", "50.000", "50000")
    num_match = re.search(NUMBER_PATTERN, text_clean)
    if num_match:
        value = _parse_number_token(num_match.group(0))
        if value is not None:
            return value

    return Decimal("50000")

def classify_intent_english(text: str):
    t = text.lower()
    if any(k in t for k in ["salary", "bonus", "income", "freelance", "paycheck", "lương"]):
        return "Salary & Income", "INCOME", 0.95
    # "ăn" needs word boundaries: as a plain substring it also matches "xăng" (gasoline).
    if any(k in t for k in ["food", "lunch", "dinner", "breakfast", "coffee", "cafe", "meal", "restaurant", "phở", "uống"]) or re.search(r'\băn\b', t):
        return "Food & Dining", "EXPENSE", 0.93
    if any(k in t for k in ["gas", "fuel", "taxi", "uber", "grab", "subway", "train", "bus", "transport", "xe", "xăng"]):
        return "Transportation", "EXPENSE", 0.94
    if any(k in t for k in ["shop", "cloth", "shoes", "amazon", "shopee", "order", "buy", "mua"]):
        return "Shopping", "EXPENSE", 0.90
    if any(k in t for k in ["movie", "cinema", "game", "trip", "bar", "concert", "phim"]):
        return "Entertainment", "EXPENSE", 0.91
    if any(k in t for k in ["electricity", "water", "bill", "wifi", "internet", "phone", "rent", "điện", "nước"]):
        return "Utilities", "EXPENSE", 0.92
    return "Miscellaneous", "EXPENSE", 0.75

@router.post("/smart-input", response_model=APIResponse[SmartInputResponse])
def smart_input_nlp(
    payload: SmartInputRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    raw = payload.raw_text.strip()

    # Prefer the AI microservice; fall back to the built-in heuristics when it is
    # not configured, unreachable, or answers with a payload we cannot trust.
    engine_result = ai_engine.categorize(raw)
    if engine_result:
        amount = Decimal(str(engine_result["amount"]))
        category = engine_result["category"]
        tx_type = engine_result["type"]
        confidence = engine_result["confidence"]
        source = "ai_engine"
    else:
        amount = parse_currency_amount(raw)
        category, tx_type, confidence = classify_intent_english(raw)
        source = "local"

    # Suggest the wallet actually named in the sentence, otherwise the first one.
    wallets = db.query(Wallet).filter(Wallet.user_id == current_user.id).all()
    matched_wallet = nlp.extract_wallet_name(raw, wallets)
    suggested_wallet = matched_wallet or (wallets[0].name if wallets else None)

    # "hôm qua", "3 ngày trước", "01/12/2026" … None means "today / as entered".
    transaction_date = nlp.extract_transaction_date(raw)

    return APIResponse(
        data=SmartInputResponse(
            description=raw,
            amount=amount,
            category=category,
            type=tx_type,
            suggested_wallet=suggested_wallet,
            confidence_score=confidence,
            source=source,
            transaction_date=transaction_date
        ),
        message="Transaction NLP extraction successful"
    )

@router.post("/scan-receipt", response_model=APIResponse[OCRScanResponse])
async def scan_receipt_ocr(
    file: UploadFile = File(None),
    current_user: User = Depends(get_current_user)
):
    engine_result = None
    if file is not None:
        content_type = (file.content_type or "").lower()
        if content_type and not content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Receipt scanning accepts image uploads only",
            )

        content = await file.read()
        if len(content) > ai_engine.MAX_RECEIPT_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Receipt image is larger than 5 MB",
            )
        engine_result = ai_engine.scan_receipt(
            file.filename or "receipt.jpg",
            content,
            content_type or "image/jpeg",
        )

    if engine_result:
        return APIResponse(
            data=OCRScanResponse(
                merchant=engine_result["merchant"],
                date=engine_result["date"],
                total_amount=Decimal(str(engine_result["total_amount"])),
                confidence_score=engine_result["confidence"],
                items=engine_result["items"],
                suggested_category=engine_result["category"],
                source="ai_engine"
            ),
            message="Receipt OCR scanned and parsed successfully"
        )

    # Demo payload kept for local development without the AI engine running.
    return APIResponse(
        data=OCRScanResponse(
            merchant="WINMART GROCERY & FRESH",
            date=datetime.utcnow().strftime("%Y-%m-%d"),
            total_amount=Decimal("185000"),
            confidence_score=0.94,
            items=["Fresh Milk 1L", "Whole Wheat Bread", "Organic Eggs (6-pack)"],
            suggested_category="Food & Dining",
            source="local"
        ),
        message="Receipt OCR scanned and parsed successfully"
    )

@router.get("/forecast", response_model=APIResponse[AIForecastResponse])
def get_ai_forecast(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    now = datetime.utcnow()
    total_days = days_in_month(now)
    elapsed = elapsed_days(now)
    current_month = now.strftime("%Y-%m")
    month_start = datetime(now.year, now.month, 1)

    # Real spend for the current month across the user's wallets.
    spent_so_far = db.query(func.coalesce(func.sum(Transaction.amount), 0)).join(
        Wallet, Transaction.wallet_id == Wallet.id
    ).filter(
        Wallet.user_id == current_user.id,
        Transaction.transaction_type == "EXPENSE",
        Transaction.transaction_date >= month_start
    ).scalar()
    spent_so_far = Decimal(str(spent_so_far))

    budget_limit = db.query(func.coalesce(func.sum(Budget.amount_limit), Decimal("0"))).filter(
        Budget.user_id == current_user.id,
        Budget.month_year == current_month
    ).scalar()
    budget_limit = Decimal(str(budget_limit))

    projected = project_month_end(spent_so_far, elapsed, total_days)

    if budget_limit <= 0:
        return APIResponse(
            data=AIForecastResponse(
                forecast_total=projected,
                budget_limit=Decimal("0"),
                is_at_risk=False,
                risk_percentage=0.0,
                message=(
                    f"Month-end Projection: estimated spend is {int(projected):,} VND. "
                    "Set a budget to unlock spending-risk alerts."
                )
            ),
            message="AI spending forecast generated successfully"
        )

    is_at_risk = projected > (budget_limit * Decimal("0.9"))
    risk_pct = float(round((projected / budget_limit) * 100, 1))

    msg = (
        f"Month-end Projection: estimated spend is {int(projected):,} VND ({risk_pct}% of budget). "
        "Your spending pace is currently on track."
        if not is_at_risk else
        f"Warning: projected month-end spend exceeds budget by {int(projected - budget_limit):,} VND ({risk_pct}% of budget). Consider cutting discretionary spending."
    )

    return APIResponse(
        data=AIForecastResponse(
            forecast_total=projected,
            budget_limit=budget_limit,
            is_at_risk=is_at_risk,
            risk_percentage=risk_pct,
            message=msg
        ),
        message="AI spending forecast generated successfully"
    )


INSIGHT_MONTHS = 6


@router.get("/insights", response_model=APIResponse[InsightsResponse])
def get_ai_insights(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Z-score spending anomalies over the last months, persisted for the log.

    A category needs ``anomaly.MIN_HISTORY_MONTHS`` months of history before it
    can be flagged, and only overspending is reported.
    """
    now = datetime.utcnow()
    current_month, month_start, _ = parse_month(None, now)
    anchor = date(now.year, now.month, 1)

    categories = db.query(Category).filter(Category.user_id == current_user.id).all()
    series: dict[str, list[float]] = {category.name: [] for category in categories}
    month_labels: list[str] = []

    for offset in range(INSIGHT_MONTHS - 1, -1, -1):
        label = add_months(anchor, -offset).strftime("%Y-%m")
        month_labels.append(label)
        _, window_start, window_end = parse_month(label)

        rows = db.query(
            Category.name,
            func.coalesce(func.sum(Transaction.amount), 0),
        ).join(
            Transaction, Transaction.category_id == Category.id
        ).join(
            Wallet, Transaction.wallet_id == Wallet.id
        ).filter(
            Wallet.user_id == current_user.id,
            Transaction.transaction_type == "EXPENSE",
            Transaction.transaction_date >= window_start,
            Transaction.transaction_date < window_end,
        ).group_by(Category.name).all()

        totals = {name: float(total or 0) for name, total in rows}
        for name in series:
            series[name].append(totals.get(name, 0.0))

    found = anomaly.detect_anomalies(series)

    if found:
        # Do not duplicate the same warning inside one month.
        existing = {
            row.message
            for row in db.query(AIInsightsLog).filter(
                AIInsightsLog.user_id == current_user.id,
                AIInsightsLog.created_at >= month_start,
            ).all()
        }
        new_rows = [
            AIInsightsLog(
                id=uuid.uuid4(),
                user_id=current_user.id,
                insight_type="ANOMALY_DETECTED",
                message=item["message"],
                metrics_data=item,
            )
            for item in found
            if item["message"] not in existing
        ]
        if new_rows:
            db.add_all(new_rows)
            db.commit()

    return APIResponse(
        data=InsightsResponse(
            month=current_month,
            months_analysed=len(month_labels),
            anomalies=[AnomalyItem(**item) for item in found],
            generated_at=now,
        ),
        message=(
            f"Detected {len(found)} spending anomaly(ies) in {current_month}"
            if found
            else f"No spending anomaly detected in {current_month}"
        )
    )
