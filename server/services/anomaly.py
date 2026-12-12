"""Anomaly detection helpers for monthly series and weekly spending analysis."""

from __future__ import annotations

import statistics
from datetime import date, timedelta

DEFAULT_THRESHOLD = 2.0
MIN_HISTORY_MONTHS = 3


def z_score(current: float, history: list[float]) -> float | None:
    """How many standard deviations ``current`` sits above the history mean."""
    if len(history) < 2:
        return None
    mean = statistics.fmean(history)
    try:
        deviation = statistics.stdev(history)
    except statistics.StatisticsError:
        return None
    if deviation == 0:
        return None
    return (current - mean) / deviation


def detect_anomalies(
    series_by_category: dict[str, list[float]],
    threshold: float = DEFAULT_THRESHOLD,
    min_history: int = MIN_HISTORY_MONTHS,
) -> list[dict]:
    """Flag categories whose latest month is a high outlier."""
    anomalies: list[dict] = []

    for category, series in series_by_category.items():
        values = [float(value) for value in series]
        if len(values) < min_history + 1:
            continue

        history = values[:-1]
        current = values[-1]
        score = z_score(current, history)
        if score is None or score < threshold:
            continue

        average = statistics.fmean(history)
        anomalies.append({
            "category": category,
            "current_total": round(current, 2),
            "average": round(average, 2),
            "z_score": round(score, 2),
            "message": (
                f"Spending on {category} is {current:,.0f} VND this month, "
                f"{score:.1f} standard deviations above the {average:,.0f} VND average."
            ),
        })

    anomalies.sort(key=lambda item: item["z_score"], reverse=True)
    return anomalies


def week_bounds(anchor: date) -> tuple[date, date]:
    """Return (Monday, Sunday) of the ISO week containing ``anchor``."""
    monday = anchor - timedelta(days=anchor.weekday())
    sunday = monday + timedelta(days=6)
    return monday, sunday


def detect_weekly_anomalies(
    current_transactions: list[dict],
    current_by_category: dict[str, float],
    previous_by_category: dict[str, float],
    trailing_series_by_category: dict[str, list[float]],
    current_week_total: float,
    previous_week_total: float,
) -> dict:
    """Compare current week's spending & transactions against previous week and trailing weeks."""
    anomalies: list[dict] = []

    # 1. Category-level weekly spike vs previous week / trailing weeks
    for category, cur_val in current_by_category.items():
        if cur_val <= 0:
            continue
        prev_val = float(previous_by_category.get(category, 0.0))
        trailing = [float(v) for v in trailing_series_by_category.get(category, [])]
        avg_val = statistics.fmean(trailing) if trailing else prev_val
        baseline = prev_val if prev_val > 0 else avg_val

        score = z_score(cur_val, trailing) if len(trailing) >= 2 else None
        is_z_spike = score is not None and score >= 1.5 and (cur_val - baseline) >= 50_000
        is_wow_spike = prev_val > 0 and cur_val >= prev_val * 1.5 and (cur_val - prev_val) >= 100_000
        is_new_spike = prev_val == 0 and avg_val == 0 and cur_val >= 500_000

        if is_z_spike or is_wow_spike or is_new_spike:
            computed_score = (
                round(score, 2)
                if score is not None
                else round(min(5.0, max(1.5, cur_val / max(baseline, 100_000))), 2)
            )
            if prev_val > 0:
                pct = ((cur_val - prev_val) / prev_val) * 100
                msg_en = (
                    f"{category} spending reached {cur_val:,.0f} VND this week, "
                    f"up {pct:.0f}% vs last week ({prev_val:,.0f} VND)."
                )
                msg_vi = (
                    f"Chi tiêu {category} tuần này đạt {cur_val:,.0f} ₫, "
                    f"tăng {pct:.0f}% so với tuần trước ({prev_val:,.0f} ₫)."
                )
            else:
                msg_en = (
                    f"{category} surged to {cur_val:,.0f} VND this week "
                    f"(0 VND last week)."
                )
                msg_vi = (
                    f"Phát sinh khoản chi {category} đột biến {cur_val:,.0f} ₫ trong tuần này "
                    f"(tuần trước không chi)."
                )

            anomalies.append({
                "category": category,
                "kind": "category_spike",
                "current_total": round(cur_val, 2),
                "average": round(baseline, 2),
                "z_score": computed_score,
                "transaction_description": None,
                "transaction_date": None,
                "message": msg_en,
                "message_vi": msg_vi,
            })

    # 2. Individual unusual transaction outliers inside the current week
    tx_amounts = [float(tx["amount"]) for tx in current_transactions if float(tx.get("amount", 0)) > 0]
    if len(tx_amounts) >= 3:
        median_tx = statistics.median(tx_amounts)
        for tx in sorted(current_transactions, key=lambda item: float(item["amount"]), reverse=True):
            amt = float(tx["amount"])
            if amt >= max(250_000, median_tx * 2.5):
                ratio = round(amt / max(median_tx, 1), 2)
                desc = tx.get("description") or tx.get("category") or "Transaction"
                cat = tx.get("category") or "Miscellaneous"
                tx_date = tx.get("date")
                anomalies.append({
                    "category": cat,
                    "kind": "unusual_transaction",
                    "current_total": round(amt, 2),
                    "average": round(median_tx, 2),
                    "z_score": ratio,
                    "transaction_description": desc,
                    "transaction_date": tx_date,
                    "message": (
                        f'Unusual transaction "{desc}" ({amt:,.0f} VND) is '
                        f"{ratio:.1f}x your typical weekly transaction ({median_tx:,.0f} VND)."
                    ),
                    "message_vi": (
                        f'Giao dịch bất thường "{desc}" ({amt:,.0f} ₫) gấp '
                        f"{ratio:.1f} lần mức chi trung vị mỗi giao dịch trong tuần ({median_tx:,.0f} ₫)."
                    ),
                })
                if len(anomalies) >= 5:
                    break

    anomalies.sort(key=lambda item: item["z_score"], reverse=True)
    anomalies = anomalies[:5]

    if previous_week_total > 0:
        pct_change = ((current_week_total - previous_week_total) / previous_week_total) * 100
        direction_vi = "tăng" if pct_change >= 0 else "giảm"
        direction_en = "up" if pct_change >= 0 else "down"
        summary_vi = (
            f"Tổng chi tuần này là {current_week_total:,.0f} ₫, {direction_vi} {abs(pct_change):.1f}% "
            f"so với tuần trước ({previous_week_total:,.0f} ₫)."
        )
        summary_en = (
            f"Total spending this week is {current_week_total:,.0f} VND, {direction_en} {abs(pct_change):.1f}% "
            f"compared to last week ({previous_week_total:,.0f} VND)."
        )
    elif current_week_total > 0:
        summary_vi = f"Tổng chi tuần này là {current_week_total:,.0f} ₫ (tuần trước chưa ghi nhận chi tiêu)."
        summary_en = f"Total spending this week is {current_week_total:,.0f} VND (no expenses recorded last week)."
    else:
        summary_vi = "Chưa ghi nhận khoản chi tiêu nào trong tuần này."
        summary_en = "No expenses recorded so far this week."

    return {
        "summary_vi": summary_vi,
        "summary_en": summary_en,
        "anomalies": anomalies,
    }
