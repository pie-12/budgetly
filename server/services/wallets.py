"""Wallet helpers shared by the wallet routes and the NLP parser.

Name matching is diacritic-insensitive so "vi tien mat" still finds "Ví tiền
mặt" in a free-form sentence, and transfer validation lives here so the rules
can be unit tested without a database.
"""

from __future__ import annotations

import unicodedata
from decimal import Decimal


def strip_diacritics(text: str) -> str:
    """Fold Vietnamese diacritics: "Ví tiền mặt" -> "Vi tien mat"."""
    normalized = unicodedata.normalize("NFD", str(text))
    without_marks = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    return without_marks.replace("đ", "d").replace("Đ", "D")


def normalize_wallet_name(name: str) -> str:
    return " ".join(strip_diacritics(name).lower().split())


def match_wallet(text: str, wallets):
    """Return the wallet whose name appears in ``text`` (longest match wins)."""
    haystack = " " + normalize_wallet_name(text) + " "
    best = None
    best_length = 0
    for wallet in wallets:
        needle = normalize_wallet_name(getattr(wallet, "name", "") or "")
        if not needle:
            continue
        if f" {needle} " in haystack and len(needle) > best_length:
            best = wallet
            best_length = len(needle)
    return best


def validate_transfer(amount, source_balance, *, same_wallet: bool = False) -> Decimal:
    """Validate a transfer and return the amount to move.

    Raises ``ValueError`` with a user-facing message; the router turns it into a
    400 so the client never sees a half-applied transfer.
    """
    value = Decimal(str(amount))
    if same_wallet:
        raise ValueError("Source and destination wallets must be different")
    if value <= 0:
        raise ValueError("Transfer amount must be greater than zero")

    balance = Decimal(str(source_balance if source_balance is not None else 0))
    if value > balance:
        raise ValueError("Transfer amount exceeds the source wallet balance")
    return value
