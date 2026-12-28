import re
import uuid
from decimal import Decimal, InvalidOperation
from datetime import date, datetime, time, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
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
from server.services.wallets import match_wallet_smart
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
    if any(k in t for k in ["salary", "bonus", "income", "freelance", "paycheck", "lương", "thưởng"]):
        return "Salary & Income", "INCOME", 0.95
    # "ăn" needs word boundaries: as a plain substring it also matches "xăng" (gasoline).
    if any(k in t for k in ["food", "lunch", "dinner", "breakfast", "coffee", "cafe", "meal", "restaurant", "phở", "uống", "cơm", "trưa", "trà sữa"]) or re.search(r'\băn\b', t):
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


def _user_categories(db: Session, user_id) -> list[Category]:
    from server.services.categories import ensure_user_system_categories

    ensure_user_system_categories(db, user_id)
    return db.query(Category).filter(Category.user_id == user_id).all()


def _parse_iso_datetime(date_str: str | None) -> datetime | None:
    if not date_str:
        return None
    try:
        parsed = date.fromisoformat(date_str[:10])
        return datetime.combine(parsed, datetime.utcnow().time())
    except ValueError:
        return None


@router.post("/smart-input", response_model=APIResponse[SmartInputResponse])
def smart_input_nlp(
    payload: SmartInputRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    raw = payload.raw_text.strip()
    wallets = db.query(Wallet).filter(Wallet.user_id == current_user.id).all()
    categories = _user_categories(db, current_user.id)

    wallet_names = [w.name for w in wallets]
    category_options = [{"name": c.name, "type": c.type} for c in categories]

    # Prefer the AI microservice (Google Gemini + user's DB wallets & categories);
    # fall back to local Vietnamese heuristics when disabled or unreachable.
    engine_result = ai_engine.categorize(
        raw,
        wallets=wallet_names,
        categories=category_options,
        today=date.today().isoformat(),
    )
    if engine_result:
        description = engine_result["description"]
        amount = Decimal(str(engine_result["amount"]))
        category = engine_result["category"]
        tx_type = engine_result["type"]
        confidence = engine_result["confidence"]
        engine_wallet = engine_result.get("suggested_wallet")
        engine_date = _parse_iso_datetime(engine_result.get("transaction_date"))
        source = "ai_engine"
    else:
        from server.services.categories import canonicalize_category_name

        description = raw
        amount = parse_currency_amount(raw)
        category, tx_type, confidence = classify_intent_english(raw)
        canonical = canonicalize_category_name(category)
        if any(c.name.casefold() == canonical.casefold() for c in categories):
            category = canonical
        engine_wallet = None
        engine_date = None
        source = "local"

    matched_wallet = None
    if engine_wallet:
        matched_wallet = match_wallet_smart(engine_wallet, wallets)
        if matched_wallet is None:
            matched_wallet = next(
                (w for w in wallets if w.name.strip().lower() == engine_wallet.strip().lower()),
                None,
            )

    if matched_wallet is None:
        matched_wallet = match_wallet_smart(raw, wallets)

    suggested_wallet = (
        matched_wallet.name
        if matched_wallet is not None
        else (wallets[0].name if wallets else None)
    )

    transaction_date = nlp.extract_transaction_date(raw) or engine_date

    return APIResponse(
        data=SmartInputResponse(
            description=description,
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
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    wallets = db.query(Wallet).filter(Wallet.user_id == current_user.id).all()
    categories = _user_categories(db, current_user.id)
    wallet_names = [w.name for w in wallets]
    category_options = [{"name": c.name, "type": c.type} for c in categories]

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
            wallets=wallet_names,
            categories=category_options,
        )

        if not engine_result:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Could not extract receipt data from the image. Please take a clearer photo or check AI configuration.",
            )

        suggested_wallet = engine_result.get("suggested_wallet")
        if not suggested_wallet and engine_result.get("raw_text") and wallets:
            matched_w = match_wallet_smart(engine_result["raw_text"], wallets)
            suggested_wallet = matched_w.name if matched_w else None

        return APIResponse(
            data=OCRScanResponse(
                merchant=engine_result["merchant"],
                date=engine_result["date"],
                total_amount=Decimal(str(engine_result["total_amount"])),
                confidence_score=engine_result["confidence"],
                items=engine_result["items"],
                suggested_category=engine_result["category"],
                suggested_wallet=suggested_wallet or (wallets[0].name if wallets else None),
                raw_text=engine_result.get("raw_text"),
                source="ai_engine"
            ),
            message="Receipt OCR scanned and parsed successfully"
        )

    # Demo payload only when called without an image file.
    return APIResponse(
        data=OCRScanResponse(
            merchant="WINMART GROCERY & FRESH",
            date=datetime.utcnow().strftime("%Y-%m-%d"),
            total_amount=Decimal("185000"),
            confidence_score=0.94,
            items=["Fresh Milk 1L", "Whole Wheat Bread", "Organic Eggs (6-pack)"],
            suggested_category="Food & Dining",
            suggested_wallet=wallets[0].name if wallets else None,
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


TRAILING_WEEKS = 4
WEEKLY_DAILY_CACHE_TYPE = "WEEKLY_INSIGHTS_DAILY_CACHE"


@router.get("/insights", response_model=APIResponse[InsightsResponse])
def get_ai_insights(
    anchor_date: Optional[date] = Query(
        default=None,
        description="Optional client local date (YYYY-MM-DD) for weekly bounds.",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Weekly spending anomaly detection: runs at most once per day per user and
    persists the daily snapshot in AIInsightsLog so subsequent Home/Analytics
    visits during the same day load from DB without spending extra AI tokens."""
    now = datetime.utcnow() + timedelta(hours=7)
    today = anchor_date or now.date()
    today_key = today.isoformat()

    cached_row = (
        db.query(AIInsightsLog)
        .filter(
            AIInsightsLog.user_id == current_user.id,
            AIInsightsLog.insight_type == WEEKLY_DAILY_CACHE_TYPE,
            AIInsightsLog.message == today_key,
        )
        .order_by(AIInsightsLog.created_at.desc())
        .first()
    )
    if cached_row and isinstance(cached_row.metrics_data, dict):
        try:
            cached_insights = InsightsResponse(**cached_row.metrics_data)
            return APIResponse(
                data=cached_insights,
                message=f"Loaded daily weekly spending insights from DB cache ({today_key})",
            )
        except Exception:
            # Invalid or legacy cache payload: fall through and refresh cleanly.
            pass

    cur_start, cur_end = anomaly.week_bounds(today)
    prev_start = cur_start - timedelta(days=7)
    prev_end = cur_start - timedelta(days=1)
    history_start = cur_start - timedelta(days=7 * TRAILING_WEEKS)

    cur_start_dt = datetime.combine(cur_start, time.min)
    cur_end_dt = datetime.combine(cur_end + timedelta(days=1), time.min)
    history_start_dt = datetime.combine(history_start, time.min)

    rows = db.query(
        Transaction.id,
        Transaction.amount,
        Transaction.description,
        Transaction.transaction_date,
        Category.name.label("category_name"),
        Wallet.name.label("wallet_name"),
    ).join(
        Wallet, Transaction.wallet_id == Wallet.id
    ).outerjoin(
        Category, Transaction.category_id == Category.id
    ).filter(
        Wallet.user_id == current_user.id,
        Transaction.transaction_type == "EXPENSE",
        Transaction.transaction_date >= history_start_dt,
        Transaction.transaction_date < cur_end_dt,
    ).order_by(Transaction.transaction_date.desc()).all()

    current_transactions: list[dict] = []
    current_by_category: dict[str, float] = {}
    previous_by_category: dict[str, float] = {}
    # week_index 0 = oldest trailing week, TRAILING_WEEKS - 1 = previous week
    trailing_buckets: dict[str, list[float]] = {}
    current_week_total = 0.0
    previous_week_total = 0.0

    for row in rows:
        tx_dt = row.transaction_date or now
        tx_d = tx_dt.date() if isinstance(tx_dt, datetime) else tx_dt
        amt = float(row.amount or 0)
        cat = row.category_name or "Miscellaneous"

        if cat not in trailing_buckets:
            trailing_buckets[cat] = [0.0] * TRAILING_WEEKS

        if cur_start <= tx_d <= cur_end:
            current_week_total += amt
            current_by_category[cat] = current_by_category.get(cat, 0.0) + amt
            current_transactions.append({
                "description": row.description or cat,
                "amount": round(amt, 2),
                "category": cat,
                "date": tx_d.isoformat(),
                "wallet": row.wallet_name,
            })
        elif prev_start <= tx_d <= prev_end:
            previous_week_total += amt
            previous_by_category[cat] = previous_by_category.get(cat, 0.0) + amt
            trailing_buckets[cat][TRAILING_WEEKS - 1] += amt
        elif history_start <= tx_d < prev_start:
            week_idx = (tx_d - history_start).days // 7
            if 0 <= week_idx < TRAILING_WEEKS - 1:
                trailing_buckets[cat][week_idx] += amt

    trailing_avg_by_category = {
        cat: round(sum(vals) / TRAILING_WEEKS, 2)
        for cat, vals in trailing_buckets.items()
        if sum(vals) > 0
    }

    change_pct = None
    if previous_week_total > 0:
        change_pct = round(((current_week_total - previous_week_total) / previous_week_total) * 100, 1)

    ai_payload = {
        "week_start": cur_start.isoformat(),
        "week_end": cur_end.isoformat(),
        "previous_week_start": prev_start.isoformat(),
        "previous_week_end": prev_end.isoformat(),
        "current_week_total": round(current_week_total, 2),
        "previous_week_total": round(previous_week_total, 2),
        "current_by_category": {k: round(v, 2) for k, v in current_by_category.items()},
        "previous_by_category": {k: round(v, 2) for k, v in previous_by_category.items()},
        "trailing_avg_by_category": trailing_avg_by_category,
        "transactions": current_transactions,
    }

    local_result = anomaly.detect_weekly_anomalies(
        current_transactions=current_transactions,
        current_by_category=current_by_category,
        previous_by_category=previous_by_category,
        trailing_series_by_category=trailing_buckets,
        current_week_total=current_week_total,
        previous_week_total=previous_week_total,
    )

    ai_result = ai_engine.analyze_weekly_insights(ai_payload) if current_transactions else None
    if ai_result and isinstance(ai_result.get("anomalies"), list):
        found = ai_result["anomalies"]
        summary_vi = ai_result.get("summary_vi") or local_result["summary_vi"]
        summary_en = ai_result.get("summary_en") or local_result["summary_en"]
        source = "ai_engine"
    else:
        found = local_result["anomalies"]
        summary_vi = local_result["summary_vi"]
        summary_en = local_result["summary_en"]
        source = "local"

    if found:
        existing = {
            row.message
            for row in db.query(AIInsightsLog).filter(
                AIInsightsLog.user_id == current_user.id,
                AIInsightsLog.insight_type == "WEEKLY_ANOMALY_DETECTED",
                AIInsightsLog.created_at >= cur_start_dt,
            ).all()
        }
        new_rows = [
            AIInsightsLog(
                id=uuid.uuid4(),
                user_id=current_user.id,
                insight_type="WEEKLY_ANOMALY_DETECTED",
                message=item["message"],
                metrics_data=item,
            )
            for item in found
            if item["message"] not in existing
        ]
        if new_rows:
            db.add_all(new_rows)
            db.commit()

    week_label = f"{cur_start.isoformat()}..{cur_end.isoformat()}"
    insights_data = InsightsResponse(
        period_type="weekly",
        month=week_label,
        months_analysed=TRAILING_WEEKS,
        week_start=cur_start.isoformat(),
        week_end=cur_end.isoformat(),
        previous_week_start=prev_start.isoformat(),
        previous_week_end=prev_end.isoformat(),
        current_week_total=round(current_week_total, 2),
        previous_week_total=round(previous_week_total, 2),
        change_percentage=change_pct,
        transactions_analysed=len(current_transactions),
        summary_vi=summary_vi,
        summary_en=summary_en,
        source=source,
        anomalies=[AnomalyItem(**item) for item in found],
        generated_at=now,
    )

    if current_transactions:
        snapshot = insights_data.model_dump(mode="json")
        if cached_row:
            cached_row.metrics_data = snapshot
            cached_row.created_at = now
        else:
            db.add(
                AIInsightsLog(
                    id=uuid.uuid4(),
                    user_id=current_user.id,
                    insight_type=WEEKLY_DAILY_CACHE_TYPE,
                    message=today_key,
                    metrics_data=snapshot,
                    is_read=True,
                )
            )
        db.commit()

    return APIResponse(
        data=insights_data,
        message=(
            f"Detected {len(found)} weekly spending anomaly(ies) ({week_label})"
            if found
            else f"No weekly spending anomaly detected ({week_label})"
        )
    )
