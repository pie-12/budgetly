"""Tests for the category name rules used by PUT/DELETE /categories.

The database lookups stay in the router; these helpers decide what counts as a
duplicate name and which strings are valid category types, so they are pinned
down here.
"""

import unittest
import uuid

from server.services.categories import (
    find_duplicate,
    normalize_category_name,
    validate_category_type,
)


class NormalizeCategoryNameTests(unittest.TestCase):
    def test_trims_outer_whitespace(self):
        self.assertEqual(normalize_category_name("  Food & Dining  "), "Food & Dining")

    def test_collapses_inner_whitespace(self):
        self.assertEqual(normalize_category_name("Food    &\nDining"), "Food & Dining")

    def test_keeps_vietnamese_diacritics(self):
        self.assertEqual(normalize_category_name(" Ăn uống "), "Ăn uống")

    def test_empty_input(self):
        self.assertEqual(normalize_category_name("   "), "")


class FindDuplicateTests(unittest.TestCase):
    def setUp(self):
        self.food_id = uuid.uuid4()
        self.shop_id = uuid.uuid4()
        self.existing = [(self.food_id, "Food & Dining"), (self.shop_id, "Shopping")]

    def test_exact_match_is_duplicate(self):
        self.assertEqual(find_duplicate(self.existing, "Shopping"), self.shop_id)

    def test_case_insensitive_match(self):
        self.assertEqual(find_duplicate(self.existing, "shopping"), self.shop_id)

    def test_whitespace_difference_is_duplicate(self):
        self.assertEqual(find_duplicate(self.existing, "  Shopping "), self.shop_id)

    def test_new_name_is_allowed(self):
        self.assertIsNone(find_duplicate(self.existing, "Transportation"))

    def test_editing_the_same_row_is_allowed(self):
        self.assertIsNone(
            find_duplicate(self.existing, "shopping", exclude_id=self.shop_id)
        )

    def test_editing_to_another_rows_name_is_still_duplicate(self):
        self.assertEqual(
            find_duplicate(self.existing, "Food & Dining", exclude_id=self.shop_id),
            self.food_id,
        )


class ValidateCategoryTypeTests(unittest.TestCase):
    def test_normalises_lowercase(self):
        self.assertEqual(validate_category_type("expense"), "EXPENSE")

    def test_trims_and_uppercases(self):
        self.assertEqual(validate_category_type("  income "), "INCOME")

    def test_rejects_unknown_types(self):
        for value in ["transfer", "", "EXPENSES"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                validate_category_type(value)


if __name__ == "__main__":
    unittest.main()
