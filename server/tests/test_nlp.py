"""Tests for the Vietnamese date parser used by Smart Input."""

import unittest
from datetime import datetime

from server.models.wallet import Wallet
from server.services.nlp import extract_transaction_date, extract_wallet_name

NOW = datetime(2026, 12, 1, 10, 30)


class RelativeDateTests(unittest.TestCase):
    def test_today(self):
        self.assertEqual(extract_transaction_date("ăn phở hôm nay 45k", NOW).date(), NOW.date())

    def test_yesterday(self):
        self.assertEqual(extract_transaction_date("hôm qua đi chợ 100k", NOW).day, 30)

    def test_day_before_yesterday(self):
        self.assertEqual(extract_transaction_date("hôm kia đổ xăng", NOW).day, 29)

    def test_tomorrow(self):
        self.assertEqual(extract_transaction_date("ngày mai đóng tiền nhà", NOW).day, 2)

    def test_diacritic_free_input(self):
        self.assertEqual(extract_transaction_date("hom qua an pho 45k", NOW).day, 30)

    def test_n_days_ago(self):
        self.assertEqual(extract_transaction_date("3 ngày trước mua sách", NOW).day, 28)

    def test_year_boundary(self):
        result = extract_transaction_date("hôm qua", datetime(2026, 1, 1, 9, 0))
        self.assertEqual(result.date().isoformat(), "2025-12-31")


class ExplicitDateTests(unittest.TestCase):
    def test_day_month_year(self):
        self.assertEqual(extract_transaction_date("mua sách 01/11/2026", NOW).date().isoformat(), "2026-11-01")

    def test_day_month_uses_current_year(self):
        self.assertEqual(extract_transaction_date("mua sách 05/11", NOW).date().isoformat(), "2026-11-05")

    def test_short_year_is_expanded(self):
        self.assertEqual(extract_transaction_date("mua sách 05/11/26", NOW).date().isoformat(), "2026-11-05")

    def test_invalid_calendar_date_returns_none(self):
        self.assertIsNone(extract_transaction_date("31/02/2026", NOW))


class NoDateTests(unittest.TestCase):
    def test_plain_sentence(self):
        self.assertIsNone(extract_transaction_date("ăn phở 45k", NOW))

    def test_amount_is_not_mistaken_for_a_date(self):
        self.assertIsNone(extract_transaction_date("trả 50000", NOW))

    def test_empty_input(self):
        self.assertIsNone(extract_transaction_date("", NOW))


class ExtractWalletNameTests(unittest.TestCase):
    def setUp(self):
        self.wallets = [Wallet(name="Ví tiền mặt"), Wallet(name="MoMo")]

    def test_returns_name_when_mentioned(self):
        self.assertEqual(extract_wallet_name("trả bằng momo 50k", self.wallets), "MoMo")

    def test_returns_none_when_absent(self):
        self.assertIsNone(extract_wallet_name("ăn phở 45k", self.wallets))


if __name__ == "__main__":
    unittest.main()
