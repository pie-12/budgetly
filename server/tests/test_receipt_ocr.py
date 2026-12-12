"""Tests for the Gemini receipt-OCR normalisation layer.

The network call is not exercised here: the value of these tests is the parsing
rules that turn a model answer into the JSON the Core API expects. They load
``ai_engine/src/ocr.py`` by path because the AI engine is not a Python package.
"""

import importlib.util
import json
import pathlib
import unittest

OCR_PATH = pathlib.Path(__file__).resolve().parents[2] / "ai_engine" / "src" / "ocr.py"

spec = importlib.util.spec_from_file_location("ai_engine_ocr", OCR_PATH)
ocr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ocr)


class ParseAmountTests(unittest.TestCase):
    def test_vietnamese_thousands_separator(self):
        self.assertEqual(ocr._parse_amount("275.000"), 275000.0)

    def test_english_thousands_separator(self):
        self.assertEqual(ocr._parse_amount("275,000"), 275000.0)

    def test_long_thousands_grouping(self):
        self.assertEqual(ocr._parse_amount("1.234.567"), 1234567.0)

    def test_currency_suffix_is_ignored(self):
        self.assertEqual(ocr._parse_amount("275.000 VNĐ"), 275000.0)

    def test_decimal_amount(self):
        self.assertAlmostEqual(ocr._parse_amount("5.50"), 5.5)

    def test_numeric_input_passes_through(self):
        self.assertEqual(ocr._parse_amount(185000), 185000.0)

    def test_zero_and_negative_are_rejected(self):
        self.assertIsNone(ocr._parse_amount(0))
        self.assertIsNone(ocr._parse_amount("-10"))
        self.assertIsNone(ocr._parse_amount(True))

    def test_garbage_is_rejected(self):
        self.assertIsNone(ocr._parse_amount("không rõ"))
        self.assertIsNone(ocr._parse_amount(None))


class ParseDateTests(unittest.TestCase):
    def test_iso_date(self):
        self.assertEqual(ocr._parse_date("2026-12-01"), "2026-12-01")

    def test_vietnamese_date(self):
        self.assertEqual(ocr._parse_date("01/12/2026"), "2026-12-01")

    def test_slash_iso(self):
        self.assertEqual(ocr._parse_date("2026/12/01"), "2026-12-01")

    def test_invalid_dates_are_none(self):
        for value in ["31/02/2026", "hôm qua", "", None]:
            with self.subTest(value=value):
                self.assertIsNone(ocr._parse_date(value))


class ParseItemsTests(unittest.TestCase):
    def test_strings_are_kept(self):
        self.assertEqual(ocr._parse_items(["Bút bi", "  Cà phê  "]), ["Bút bi", "Cà phê"])

    def test_objects_use_name_or_description(self):
        items = [{"name": "Sách"}, {"description": "Bút"}, {"other": "x"}]
        self.assertEqual(ocr._parse_items(items), ["Sách", "Bút"])

    def test_non_list_returns_empty(self):
        self.assertEqual(ocr._parse_items("Sách"), [])
        self.assertEqual(ocr._parse_items(None), [])


class ExtractJsonTests(unittest.TestCase):
    def test_plain_json(self):
        self.assertEqual(ocr.extract_json('{"a": 1}'), {"a": 1})

    def test_fenced_json(self):
        self.assertEqual(ocr.extract_json('```json\n{"a": 1}\n```'), {"a": 1})

    def test_json_inside_prose(self):
        self.assertEqual(ocr.extract_json('Kết quả: {"a": 1} nhé'), {"a": 1})

    def test_invalid_text_returns_none(self):
        self.assertIsNone(ocr.extract_json("không có json"))
        self.assertIsNone(ocr.extract_json(""))


class NormalizeTests(unittest.TestCase):
    def test_complete_payload(self):
        result = ocr.normalize({
            "merchant": "  NHÀ SÁCH BÌNH MINH ",
            "date": "01/12/2026",
            "total_amount": "275.000 VNĐ",
            "items": ["Sách", {"name": "Bút"}],
            "confidence": 0.99,
        })
        self.assertEqual(result["merchant"], "NHÀ SÁCH BÌNH MINH")
        self.assertEqual(result["date"], "2026-12-01")
        self.assertEqual(result["total_amount"], 275000.0)
        self.assertEqual(result["items"], ["Sách", "Bút"])
        self.assertEqual(result["confidence"], 0.99)

    def test_confidence_is_clamped(self):
        self.assertEqual(ocr.normalize({"merchant": "X", "confidence": 1.7})["confidence"], 1.0)
        self.assertEqual(ocr.normalize({"merchant": "X", "confidence": -1})["confidence"], 0.0)

    def test_bad_confidence_falls_back(self):
        self.assertEqual(ocr.normalize({"merchant": "X", "confidence": "cao"})["confidence"], 0.5)

    def test_missing_optional_fields_are_null(self):
        result = ocr.normalize({"merchant": "X"})
        self.assertIsNone(result["date"])
        self.assertIsNone(result["total_amount"])
        self.assertEqual(result["items"], [])

    def test_nothing_useful_returns_none(self):
        self.assertIsNone(ocr.normalize({}))
        self.assertIsNone(ocr.normalize({"merchant": None, "total_amount": None}))
        self.assertIsNone(ocr.normalize("not a dict"))

    def test_totals_without_merchant_are_still_kept(self):
        result = ocr.normalize({"total_amount": 50000})
        self.assertEqual(result["total_amount"], 50000.0)
        self.assertIsNone(result["merchant"])


class ConfigurationTests(unittest.TestCase):
    def test_is_configured_reads_the_environment(self):
        # The real .env is git-ignored; a missing key must simply disable OCR.
        configured = ocr.is_configured()
        self.assertIsInstance(configured, bool)

    def test_default_model_is_used_when_unset(self):
        self.assertTrue(ocr.model_name())

    def test_candidate_models_are_ordered_and_unique(self):
        models = ocr.candidate_models()
        self.assertEqual(models[0], ocr.model_name())
        self.assertEqual(len(models), len(set(models)))
        # Every configured fallback must be reachable after the primary.
        for fallback in ocr.MODEL_FALLBACKS:
            self.assertIn(fallback, models)


class LocalReceiptTextParserTests(unittest.TestCase):
    def test_parses_vietnamese_receipt_text_and_payment_method(self):
        sample = """NHÀ SÁCH BÌNH MINH
Ngày: 01/12/2026
Sách Lập trình Python 120.000
Cà phê sữa 45.000
TONG CỘNG: 275.000 VND
Thanh toán: Tiền mặt"""
        result = ocr.parse_receipt_text_locally(
            sample,
            wallets=["Ví tiền mặt", "Tài khoản ngân hàng"],
            categories=[{"name": "Shopping", "type": "EXPENSE"}, {"name": "Food & Dining", "type": "EXPENSE"}],
        )
        self.assertIsNotNone(result)
        self.assertEqual(result["merchant"], "NHÀ SÁCH BÌNH MINH")
        self.assertEqual(result["date"], "2026-12-01")
        self.assertEqual(result["total_amount"], 275000.0)
        self.assertEqual(result["suggested_wallet"], "Ví tiền mặt")


if __name__ == "__main__":
    unittest.main()
