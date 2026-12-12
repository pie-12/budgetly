"""Vietnamese date and wallet extraction for the Smart Input parser.

The keyword lists stay in Vietnamese on purpose: they describe what the user
types, not what the UI displays. Matching is diacritic-insensitive so "hom qua"
and "hôm qua" behave the same.
"""

from __future__ import annotations

import re
from datetime import datetime, timedelta

from server.services.wallets import strip_diacritics

RELATIVE_DAYS = {
    "hom nay": 0,
    "ngay hom nay": 0,
    "hom qua": -1,
    "ngay hom qua": -1,
    "hom kia": -2,
    "ngay hom kia": -2,
    "ngay mai": 1,
    "mai": 1,
}

_N_DAYS_AGO = re.compile(r"(\d{1,2})\s*ngay\s*(?:truoc|roi)\b")
_DATE_DMY = re.compile(r"\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b")


def _fold(text: str) -> str:
    return " ".join(strip_diacritics(text).lower().split())


def extract_transaction_date(text: str, now: datetime | None = None) -> datetime | None:
    """Return the moment a sentence refers to, or ``None`` when it has no date.

    Supports "hôm nay", "hôm qua", "hôm kia", "ngày mai", "3 ngày trước" and
    explicit ``dd/mm`` / ``dd/mm/yyyy``. The clock time is preserved from
    ``now`` so ordering inside a day stays stable.
    """
    if not text:
        return None

    reference = now or datetime.utcnow()
    folded = _fold(text)

    # Longest phrases first so "ngay hom qua" is not shadowed by "hom qua".
    for phrase in sorted(RELATIVE_DAYS, key=len, reverse=True):
        if re.search(rf"\b{re.escape(phrase)}\b", folded):
            return reference + timedelta(days=RELATIVE_DAYS[phrase])

    match = _N_DAYS_AGO.search(folded)
    if match:
        days = int(match.group(1))
        if 0 <= days <= 60:
            return reference - timedelta(days=days)

    match = _DATE_DMY.search(folded)
    if match:
        day, month = int(match.group(1)), int(match.group(2))
        year = int(match.group(3)) if match.group(3) else reference.year
        if year < 100:
            year += 2000
        try:
            return reference.replace(year=year, month=month, day=day)
        except ValueError:
            return None

    return None


def extract_wallet_name(text: str, wallets) -> str | None:
    """Name of the first wallet mentioned or semantically hinted in the sentence, if any."""
    from server.services.wallets import match_wallet_smart

    wallet = match_wallet_smart(text or "", wallets)
    return getattr(wallet, "name", None) if wallet else None
