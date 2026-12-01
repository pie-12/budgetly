"""CSV export for the admin transaction table.

Formatting/escaping is pure so it can be tested without generating a response.
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

TRANSACTION_CSV_HEADER = (
    "id",
    "date",
    "user",
    "wallet",
    "category",
    "type",
    "amount",
    "input_method",
    "flagged",
    "flag_reason",
)


def csv_escape(value) -> str:
    """Quote a field when it contains a separator, quote or newline."""
    if value is None:
        return ""
    text = str(value)
    if any(char in text for char in (",", '"', "\n", "\r")):
        return '"' + text.replace('"', '""') + '"'
    return text


def _format_amount(value) -> str:
    if value is None:
        return ""
    return f"{Decimal(str(value)):.2f}"


def _format_date(value) -> str:
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d %H:%M")
    return str(value or "")


def transactions_to_csv(rows) -> str:
    """Render ``rows`` (mappings with the header keys) as CSV text."""
    lines = [",".join(TRANSACTION_CSV_HEADER)]

    for row in rows:
        line = (
            csv_escape(row.get("id")),
            csv_escape(_format_date(row.get("date"))),
            csv_escape(row.get("user")),
            csv_escape(row.get("wallet")),
            csv_escape(row.get("category")),
            csv_escape(row.get("type")),
            csv_escape(_format_amount(row.get("amount"))),
            csv_escape(row.get("input_method")),
            "yes" if row.get("flagged") else "no",
            csv_escape(row.get("flag_reason")),
        )
        lines.append(",".join(line))

    return "\n".join(lines) + "\n"
