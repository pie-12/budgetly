"""Ledger maths shared by the transaction endpoints.

Wallet balances are the one place where a rounding or sign mistake is
expensive, so the arithmetic lives here and is unit tested instead of being
inlined in the router.
"""

from __future__ import annotations

from decimal import Decimal

MAX_PAGE_SIZE = 200


def signed_delta(transaction_type: str, amount) -> Decimal:
    """Signed effect of a transaction on its wallet balance."""
    value = Decimal(str(amount))
    return -value if str(transaction_type).upper() == "EXPENSE" else value


def apply_balance_change(wallet, transaction_type: str, amount, *, reverse: bool = False) -> None:
    """Apply (or undo) a transaction's effect on ``wallet.balance``."""
    delta = signed_delta(transaction_type, amount)
    if reverse:
        delta = -delta
    current = wallet.balance if wallet.balance is not None else Decimal("0")
    wallet.balance = Decimal(str(current)) + delta


def normalize_pagination(page: int | None, page_size: int | None) -> tuple[int, int]:
    """Return a safe ``(page, page_size)`` pair for arbitrary client input."""
    safe_page = max(int(page if page is not None else 1), 1)
    safe_size = int(page_size if page_size is not None else 50)
    safe_size = min(max(safe_size, 1), MAX_PAGE_SIZE)
    return safe_page, safe_size


def pagination_meta(total: int, page: int, page_size: int) -> dict:
    """Envelope metadata the client can use to render page controls."""
    pages = (total + page_size - 1) // page_size if page_size else 0
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
        "has_next": page < pages,
        "has_previous": page > 1,
    }
