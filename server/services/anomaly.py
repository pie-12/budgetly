"""Z-score anomaly detection over monthly category totals.

The rules are deliberately conservative: a category needs a few months of
history and a non-flat baseline before a spike can be flagged, otherwise every
new category would look "anomalous".
"""

from __future__ import annotations

import statistics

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
    """Flag categories whose latest month is a high outlier.

    ``series_by_category`` maps a category name to totals ordered oldest →
    newest; the last element is the month under review. Only overspending is
    reported because that is what the warning is for.
    """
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
