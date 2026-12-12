"""Tests for wallet name matching and transfer validation."""

import unittest
from decimal import Decimal

from server.models.wallet import Wallet
from server.services.wallets import (
    match_wallet,
    match_wallet_smart,
    normalize_wallet_name,
    strip_diacritics,
    validate_transfer,
)


def wallet(name, balance="100000"):
    return Wallet(name=name, balance=Decimal(balance), currency="VND")


class NormalizeWalletNameTests(unittest.TestCase):
    def test_diacritics_are_folded(self):
        self.assertEqual(normalize_wallet_name("Ví Tiền Mặt"), "vi tien mat")

    def test_d_stroke_is_folded(self):
        self.assertEqual(strip_diacritics("Đồng"), "Dong")

    def test_whitespace_is_collapsed(self):
        self.assertEqual(normalize_wallet_name("  Ví   ATM "), "vi atm")


class MatchWalletTests(unittest.TestCase):
    def setUp(self):
        self.wallets = [wallet("Ví tiền mặt"), wallet("ATM Vietcombank"), wallet("MoMo")]

    def test_exact_name_is_matched(self):
        self.assertEqual(match_wallet("trả bằng MoMo 50k", self.wallets).name, "MoMo")

    def test_diacritic_free_input_is_matched(self):
        self.assertEqual(match_wallet("tra bang vi tien mat 50k", self.wallets).name, "Ví tiền mặt")

    def test_case_insensitive(self):
        self.assertEqual(match_wallet("ATM vietcombank", self.wallets).name, "ATM Vietcombank")

    def test_no_wallet_returns_none(self):
        self.assertIsNone(match_wallet("ăn phở 45k", self.wallets))

    def test_longest_match_wins(self):
        wallets = [wallet("Ví"), wallet("Ví tiết kiệm")]
        self.assertEqual(match_wallet("chuyển vào ví tiết kiệm", wallets).name, "Ví tiết kiệm")

    def test_empty_list(self):
        self.assertIsNone(match_wallet("bất kỳ", []))

    def test_smart_match_bank_account_hint(self):
        wallets = [wallet("Ví tiền mặt"), wallet("Tài khoản ngân hàng")]
        self.assertEqual(
            match_wallet_smart("Ăn trưa 25k bằng tài khoản", wallets).name,
            "Tài khoản ngân hàng",
        )

    def test_smart_match_transfer_hint(self):
        wallets = [wallet("Ví tiền mặt"), wallet("Ngân hàng Vietcombank")]
        self.assertEqual(
            match_wallet_smart("Mua đồ 200k chuyển khoản", wallets).name,
            "Ngân hàng Vietcombank",
        )


class ValidateTransferTests(unittest.TestCase):
    def test_valid_transfer_returns_amount(self):
        self.assertEqual(validate_transfer(Decimal("50000"), Decimal("100000")), Decimal("50000"))

    def test_same_wallet_is_rejected(self):
        with self.assertRaises(ValueError):
            validate_transfer(Decimal("10000"), Decimal("100000"), same_wallet=True)

    def test_non_positive_amount_is_rejected(self):
        for value in (Decimal("0"), Decimal("-5")):
            with self.subTest(value=value), self.assertRaises(ValueError):
                validate_transfer(value, Decimal("100000"))

    def test_amount_above_balance_is_rejected(self):
        with self.assertRaises(ValueError):
            validate_transfer(Decimal("150000"), Decimal("100000"))

    def test_none_balance_is_treated_as_zero(self):
        with self.assertRaises(ValueError):
            validate_transfer(Decimal("1"), None)


if __name__ == "__main__":
    unittest.main()
