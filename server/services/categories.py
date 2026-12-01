"""Category rules that are easy to get wrong and easy to test.

Only the pure parts live here: the routers still own the database lookups, but
name normalisation and duplicate detection are decided by these helpers.
"""

from __future__ import annotations


def normalize_category_name(name: str) -> str:
    """Trim and collapse whitespace so "  Food   &  Dining " matches "Food & Dining"."""
    return " ".join(str(name).strip().split())


def find_duplicate(existing, candidate: str, exclude_id=None):
    """Return the id of a category whose name collides case-insensitively.

    ``existing`` is an iterable of ``(id, name)`` pairs. The category being
    edited (``exclude_id``) is ignored so renaming to a different case of the
    same name is allowed.
    """
    target = normalize_category_name(candidate).casefold()
    for category_id, name in existing:
        if exclude_id is not None and str(category_id) == str(exclude_id):
            continue
        if normalize_category_name(name).casefold() == target:
            return category_id
    return None


def validate_category_type(value: str) -> str:
    """Normalise and validate the INCOME/EXPENSE discriminator."""
    clean = str(value).strip().upper()
    if clean not in ("INCOME", "EXPENSE"):
        raise ValueError("category type must be INCOME or EXPENSE")
    return clean
