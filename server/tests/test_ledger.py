"""Tests for the wallet-balance arithmetic and pagination helpers.

A sign error here silently corrupts every wallet balance, so the rules are
pinned down on detached ``Wallet`` objects.
"""

import unittest
from decimal import Decimal

from server.models.wallet import Wallet
from server.services.ledger import (
    MAX_PAGE_SIZE,
    apply_balance_change,
    normalize_pagination,
    pagination_meta,
    signed_delta,
)


def wallet(balance):
    return Wallet(name="Cash", balance=balance, currency="VND")


class SignedDeltaTests(unittest.TestCase):
    def test_expense_is_negative(self):
        self.assertEqual(signed_delta("EXPENSE", "45000"), Decimal("-45000"))

    def test_income_is_positive(self):
        self.assertEqual(signed_delta("INCOME", 1000), Decimal("1000"))

    def test_type_is_case_insensitive(self):
        self.assertEqual(signed_delta("expense", 5), Decimal("-5"))

    def test_unknown_type_defaults_to_income(self):
        # Defensive: the router validates the enum, but a typo must not subtract.
        self.assertEqual(signed_delta("TRANSFER", 5), Decimal("5"))


class ApplyBalanceChangeTests(unittest.TestCase):
    def test_expense_reduces_balance(self):
        cash = wallet(Decimal("100000"))
        apply_balance_change(cash, "EXPENSE", Decimal("25000"))
        self.assertEqual(cash.balance, Decimal("75000"))

    def test_income_increases_balance(self):
        cash = wallet(Decimal("100000"))
        apply_balance_change(cash, "INCOME", Decimal("50000"))
        self.assertEqual(cash.balance, Decimal("150000"))

    def test_reverse_undoes_expense(self):
        cash = wallet(Decimal("100000"))
        apply_balance_change(cash, "EXPENSE", Decimal("25000"))
        apply_balance_change(cash, "EXPENSE", Decimal("25000"), reverse=True)
        self.assertEqual(cash.balance, Decimal("100000"))

    def test_reverse_undoes_income(self):
        cash = wallet(Decimal("100000"))
        apply_balance_change(cash, "INCOME", Decimal("50000"), reverse=True)
        self.assertEqual(cash.balance, Decimal("50000"))

    def test_none_balance_is_treated_as_zero(self):
        cash = wallet(None)
        apply_balance_change(cash, "INCOME", Decimal("30000"))
        self.assertEqual(cash.balance, Decimal("30000"))

    def test_decimal_precision_is_preserved(self):
        cash = wallet(Decimal("0"))
        apply_balance_change(cash, "EXPENSE", Decimal("0.10"))
        apply_balance_change(cash, "EXPENSE", Decimal("0.20"))
        self.assertEqual(cash.balance, Decimal("-0.30"))


class PaginationTests(unittest.TestCase):
    def test_defaults(self):
        self.assertEqual(normalize_pagination(None, None), (1, 50))

    def test_zero_and_negative_are_clamped(self):
        self.assertEqual(normalize_pagination(0, 0), (1, 1))
        self.assertEqual(normalize_pagination(-3, -10), (1, 1))

    def test_page_size_is_capped(self):
        self.assertEqual(normalize_pagination(1, 10_000), (1, MAX_PAGE_SIZE))

    def test_meta_for_exact_pages(self):
        meta = pagination_meta(total=100, page=2, page_size=50)
        self.assertEqual(meta["pages"], 2)
        self.assertFalse(meta["has_next"])
        self.assertTrue(meta["has_previous"])

    def test_meta_for_partial_last_page(self):
        meta = pagination_meta(total=101, page=3, page_size=50)
        self.assertEqual(meta["pages"], 3)
        self.assertFalse(meta["has_next"])

    def test_meta_for_empty_result(self):
        meta = pagination_meta(total=0, page=1, page_size=50)
        self.assertEqual(meta["pages"], 0)
        self.assertFalse(meta["has_next"])
        self.assertFalse(meta["has_previous"])


if __name__ == "__main__":
    unittest.main()
