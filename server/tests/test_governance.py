"""Tests for the phase-2 building blocks: RBAC, CSV export, notifications, settings."""

import unittest
from datetime import datetime
from decimal import Decimal

from server.services import csv_export, notifications, rbac, system_settings


class RbacTests(unittest.TestCase):
    def test_roles_and_permissions_are_exposed(self):
        self.assertIn("admin", rbac.ROLES)
        self.assertIn("users:write", rbac.PERMISSIONS)

    def test_normalize_role_accepts_known_values(self):
        self.assertEqual(rbac.normalize_role(" ADMIN "), "admin")
        self.assertEqual(rbac.normalize_role("premium"), "premium")

    def test_normalize_role_rejects_unknown(self):
        with self.assertRaises(ValueError):
            rbac.normalize_role("superuser")

    def test_admin_has_every_permission(self):
        for permission in rbac.PERMISSIONS:
            self.assertTrue(rbac.can("admin", permission), permission)

    def test_regular_user_cannot_manage_users(self):
        self.assertTrue(rbac.can("user", "transactions:read"))
        self.assertFalse(rbac.can("user", "users:write"))

    def test_unknown_permission_is_denied(self):
        self.assertFalse(rbac.can("admin", "nonsense"))

    def test_default_matrix_covers_every_pair(self):
        matrix = rbac.default_matrix()
        for role in rbac.ROLES:
            self.assertEqual(set(matrix[role]), set(rbac.PERMISSIONS))

    def test_last_admin_guard(self):
        rbac.ensure_admin_remains(1)
        with self.assertRaises(ValueError):
            rbac.ensure_admin_remains(0)


class CsvExportTests(unittest.TestCase):
    def test_header_is_emitted(self):
        text = csv_export.transactions_to_csv([])
        self.assertTrue(text.startswith("id,date,user,wallet,category,type,amount"))
        self.assertTrue(text.endswith("\n"))

    def test_row_is_rendered_with_two_decimals(self):
        text = csv_export.transactions_to_csv([{
            "id": "abc",
            "date": datetime(2026, 12, 1, 9, 30),
            "user": "a@b.c",
            "wallet": "Cash",
            "category": "Food",
            "type": "EXPENSE",
            "amount": Decimal("45000"),
            "input_method": "NLP",
            "flagged": False,
            "flag_reason": None,
        }])
        line = text.strip().split("\n")[1]
        self.assertIn("abc,2026-12-01 09:30,a@b.c,Cash,Food,EXPENSE,45000.00,NLP,no,", line)

    def test_commas_and_quotes_are_escaped(self):
        self.assertEqual(csv_export.csv_escape('a,b'), '"a,b"')
        self.assertEqual(csv_export.csv_escape('say "hi"'), '"say ""hi"""')
        self.assertEqual(csv_export.csv_escape(None), "")

    def test_flagged_column(self):
        text = csv_export.transactions_to_csv([{
            "id": "x", "date": datetime(2026, 1, 1), "user": "u", "wallet": "w",
            "category": "c", "type": "EXPENSE", "amount": 1, "input_method": "OCR",
            "flagged": True, "flag_reason": "duplicate",
        }])
        self.assertIn(",yes,duplicate", text)


class NotificationRulesTests(unittest.TestCase):
    def test_audience_normalisation(self):
        self.assertEqual(notifications.normalize_audience(" all "), "ALL")
        self.assertEqual(notifications.normalize_audience(None), "ALL")
        with self.assertRaises(ValueError):
            notifications.normalize_audience("everyone")

    def test_visibility(self):
        self.assertTrue(notifications.is_visible("ALL", "user"))
        self.assertTrue(notifications.is_visible("ADMIN", "admin"))
        self.assertFalse(notifications.is_visible("ADMIN", "user"))

    def test_inbox_marks_read_and_sorts(self):
        class Fake:
            def __init__(self, id, audience, created_at):
                self.id = id
                self.title = "t"
                self.message = "m"
                self.audience = audience
                self.created_at = created_at

        rows = [
            Fake("a", "ALL", datetime(2026, 1, 1)),
            Fake("b", "ALL", datetime(2026, 3, 1)),
            Fake("c", "ADMIN", datetime(2026, 2, 1)),
        ]
        inbox = notifications.build_inbox(rows, {rows[1].id}, "user")
        self.assertEqual([item["id"] for item in inbox], ["b", "a"])
        self.assertTrue(inbox[0]["is_read"])

    def test_admin_sees_admin_only_broadcasts(self):
        class Fake:
            def __init__(self, id):
                self.id = id
                self.title = "t"
                self.message = "m"
                self.audience = "ADMIN"
                self.created_at = datetime(2026, 1, 1)

        self.assertEqual(len(notifications.build_inbox([Fake("x")], set(), "admin")), 1)
        self.assertEqual(notifications.build_inbox([Fake("x")], set(), "user"), [])


class SystemSettingsTests(unittest.TestCase):
    def test_boolean_values_are_normalised(self):
        self.assertEqual(system_settings.normalize_value(True), "true")
        self.assertEqual(system_settings.normalize_value(False), "false")

    def test_merge_fills_missing_keys(self):
        merged = system_settings.merge_defaults({"maintenance_mode": "true"})
        self.assertEqual(merged["maintenance_mode"], "true")
        self.assertEqual(merged["smtp_port"], "587")

    def test_parse_bool(self):
        self.assertTrue(system_settings.parse_bool("TRUE"))
        self.assertTrue(system_settings.parse_bool(1))
        self.assertFalse(system_settings.parse_bool("off"))
        self.assertFalse(system_settings.parse_bool("garbage"))

    def test_unknown_keys_are_rejected(self):
        with self.assertRaises(ValueError):
            system_settings.validate_settings_payload({"nonsense": "1"})

    def test_valid_payload_is_normalised(self):
        result = system_settings.validate_settings_payload({"maintenance_mode": False, "smtp_port": 2525})
        self.assertEqual(result, {"maintenance_mode": "false", "smtp_port": "2525"})


if __name__ == "__main__":
    unittest.main()
