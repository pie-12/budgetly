"""Tests for the per-user preference merge rules.

``apply_preferences`` runs on a detached ``User`` row, so the behaviour can be
pinned down without a database: partial updates must not reset the other
toggles, and a no-op update must not be reported as a change.
"""

import unittest

from server.models.user import User
from server.services.preferences import (
    DEFAULTS,
    PREFERENCE_FIELDS,
    apply_preferences,
    read_preferences,
)


def make_user(**overrides):
    user = User(email="student@example.com")
    for field, value in overrides.items():
        setattr(user, field, value)
    return user


class ReadPreferencesTests(unittest.TestCase):
    def test_new_user_gets_defaults(self):
        preferences = read_preferences(make_user())
        self.assertEqual(preferences, DEFAULTS)
        self.assertTrue(all(preferences[field] for field in PREFERENCE_FIELDS))

    def test_unset_columns_fall_back_to_defaults(self):
        # A detached row has None because the column default is applied by the DB.
        self.assertIsNone(make_user().nlp_enabled)
        self.assertTrue(read_preferences(make_user())["nlp_enabled"])

    def test_stored_false_is_respected(self):
        user = make_user(nlp_enabled=False, alerts_enabled=True, ocr_auto_tag=False)
        preferences = read_preferences(user)
        self.assertFalse(preferences["nlp_enabled"])
        self.assertTrue(preferences["alerts_enabled"])
        self.assertFalse(preferences["ocr_auto_tag"])


class ApplyPreferencesTests(unittest.TestCase):
    def test_single_toggle_leaves_the_others_untouched(self):
        user = make_user()
        changed = apply_preferences(user, {"alerts_enabled": False})

        self.assertEqual(changed, ["alerts_enabled"])
        self.assertFalse(user.alerts_enabled)
        self.assertIsNone(user.nlp_enabled)
        self.assertIsNone(user.ocr_auto_tag)

    def test_multiple_toggles_in_one_call(self):
        user = make_user()
        changed = apply_preferences(user, {"nlp_enabled": False, "ocr_auto_tag": False})
        self.assertEqual(sorted(changed), ["nlp_enabled", "ocr_auto_tag"])
        self.assertFalse(user.nlp_enabled)
        self.assertFalse(user.ocr_auto_tag)

    def test_empty_payload_changes_nothing(self):
        user = make_user(nlp_enabled=False)
        self.assertEqual(apply_preferences(user, {}), [])
        self.assertFalse(user.nlp_enabled)

    def test_none_means_not_provided(self):
        user = make_user(nlp_enabled=True)
        changed = apply_preferences(user, {"nlp_enabled": None, "alerts_enabled": False})
        self.assertEqual(changed, ["alerts_enabled"])
        self.assertTrue(user.nlp_enabled)

    def test_setting_the_same_value_is_not_reported_as_change(self):
        user = make_user(nlp_enabled=True)
        self.assertEqual(apply_preferences(user, {"nlp_enabled": True}), [])

    def test_unknown_keys_are_ignored(self):
        user = make_user()
        changed = apply_preferences(user, {"theme": "dark", "nlp_enabled": False})  # type: ignore[dict-item]
        self.assertEqual(changed, ["nlp_enabled"])
        self.assertFalse(hasattr(user, "theme"))

    def test_result_is_readable_after_apply(self):
        user = make_user()
        apply_preferences(user, {"alerts_enabled": False})
        self.assertEqual(
            read_preferences(user),
            {"nlp_enabled": True, "alerts_enabled": False, "ocr_auto_tag": True},
        )


if __name__ == "__main__":
    unittest.main()
