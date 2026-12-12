"""Wallet helpers shared by the wallet routes and the NLP parser.

Name matching is diacritic-insensitive so "vi tien mat" still finds "Ví tiền
mặt" in a free-form sentence, and transfer validation lives here so the rules
can be unit tested without a database.
"""

from __future__ import annotations

import re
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


def match_wallet_smart(text: str, wallets):
    """Match a wallet by exact name, semantic payment-method hint, or token overlap."""
    exact = match_wallet(text, wallets)
    if exact is not None:
        return exact
    if not text or not wallets:
        return None

    folded = normalize_wallet_name(text)

    bank_hints = (
        "tai khoan", "chuyen khoan", "ngan hang", "bank", "atm", "the ",
        "vietcombank", "vcb", "techcombank", "tcb", "mb", "acb", "bidv", "tpbank", "vpbank",
    )
    cash_hints = ("tien mat", "vi mat", "cash")
    ewallet_hints = ("momo", "zalopay", "vnpay", "shopeepay", "viettelpay", "vi dien tu")

    if any(hint in folded for hint in bank_hints):
        for wallet in wallets:
            nw = normalize_wallet_name(getattr(wallet, "name", "") or "")
            if any(k in nw for k in ("tai khoan", "ngan hang", "bank", "atm", "the", "vcb", "tcb", "mb", "acb", "bidv", "tpbank", "vpbank")):
                return wallet

    if any(hint in folded for hint in cash_hints):
        for wallet in wallets:
            nw = normalize_wallet_name(getattr(wallet, "name", "") or "")
            if any(k in nw for k in ("tien mat", "cash")):
                return wallet

    if any(hint in folded for hint in ewallet_hints):
        for wallet in wallets:
            nw = normalize_wallet_name(getattr(wallet, "name", "") or "")
            for hint in ewallet_hints:
                if hint in folded and hint in nw:
                    return wallet
        for wallet in wallets:
            nw = normalize_wallet_name(getattr(wallet, "name", "") or "")
            if any(k in nw for k in ("momo", "zalopay", "vnpay", "dien tu")):
                return wallet

    text_tokens = set(re.findall(r"[a-z0-9]{2,}", folded))
    best = None
    best_score = 0
    for wallet in wallets:
        nw = normalize_wallet_name(getattr(wallet, "name", "") or "")
        w_tokens = [tok for tok in re.findall(r"[a-z0-9]{2,}", nw) if tok not in ("vi", "the")]
        score = sum(1 for tok in w_tokens if tok in text_tokens)
        if score > best_score:
            best = wallet
            best_score = score

    return best if best_score > 0 else None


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
