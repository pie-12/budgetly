"""CSV, Excel (.xlsx) and PDF export helpers for admin tables and reports.

Formatting/escaping is pure so it can be tested without generating a response
and requires no external runtime dependencies.
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
import io
import unicodedata
from xml.sax.saxutils import escape as xml_escape
import zipfile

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


def _col_letter(index: int) -> str:
    """Convert 1-based column index to Excel column letters (1 -> A, 27 -> AA)."""
    letters: list[str] = []
    while index > 0:
        index, rem = divmod(index - 1, 26)
        letters.append(chr(65 + rem))
    return "".join(reversed(letters))


def _xlsx_cell(row_idx: int, col_idx: int, value) -> str:
    ref = f"{_col_letter(col_idx)}{row_idx}"
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return f'<c r="{ref}"><v>{value}</v></c>'
    if isinstance(value, Decimal):
        return f'<c r="{ref}"><v>{value}</v></c>'
    text = xml_escape("" if value is None else str(value))
    return f'<c r="{ref}" t="inlineStr"><is><t>{text}</t></is></c>'


def _build_sheet_xml(rows: list[list]) -> bytes:
    row_xml: list[str] = []
    for r_idx, row in enumerate(rows, start=1):
        cells = "".join(_xlsx_cell(r_idx, c_idx, val) for c_idx, val in enumerate(row, start=1))
        row_xml.append(f'<row r="{r_idx}">{cells}</row>')
    xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f"<sheetData>{''.join(row_xml)}</sheetData>"
        "</worksheet>"
    )
    return xml.encode("utf-8")


def admin_report_to_xlsx(report: dict) -> bytes:
    """Build a valid multi-sheet OOXML .xlsx workbook from an admin report dict."""
    summary_rows = [
        ["Budgetly Admin Report", f"Last {report.get('days', 30)} days"],
        ["Generated At (UTC)", str(report.get("generated_at", ""))],
        [],
        ["Metric", "Value"],
        ["Total Users", int(report.get("users_total", 0))],
        ["Active Users", int(report.get("users_active", 0))],
        ["Free Users", int(report.get("users_free", 0))],
        ["Premium Users", int(report.get("users_premium", 0))],
        ["Admin Users", int(report.get("users_admin", 0))],
        ["Premium Rate (%)", float(report.get("premium_rate_pct", 0.0))],
        ["Total Transaction Volume (VND)", Decimal(str(report.get("total_volume", "0")))],
        ["Volume Growth (%)", float(report.get("volume_growth_pct", 0.0))],
        ["Transactions In Period", int(report.get("transactions_count", 0))],
        ["Transactions Growth (%)", float(report.get("transactions_growth_pct", 0.0))],
        ["OCR Scans In Period", int(report.get("ocr_scans", 0))],
        ["OCR Growth (%)", float(report.get("ocr_growth_pct", 0.0))],
        ["Total Wallet Balance (VND)", Decimal(str(report.get("total_wallet_balance", "0")))],
        ["Average Balance Per User (VND)", Decimal(str(report.get("average_balance_per_user", "0")))],
    ]

    monthly_rows: list[list] = [
        ["Month", "Users", "Volume (VND)", "Transactions", "OCR Scans"],
    ]
    for item in report.get("monthly_breakdown", []):
        monthly_rows.append([
            item.get("month", ""),
            int(item.get("users", 0)),
            Decimal(str(item.get("volume", "0"))),
            int(item.get("transactions", 0)),
            int(item.get("ocr_scans", 0)),
        ])

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            '<Override PartName="/xl/worksheets/sheet1.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            '<Override PartName="/xl/worksheets/sheet2.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            "</Types>",
        )
        zf.writestr(
            "_rels/.rels",
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
            'Target="xl/workbook.xml"/>'
            "</Relationships>",
        )
        zf.writestr(
            "xl/workbook.xml",
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            "<sheets>"
            '<sheet name="Summary" sheetId="1" r:id="rId1"/>'
            '<sheet name="Monthly Breakdown" sheetId="2" r:id="rId2"/>'
            "</sheets>"
            "</workbook>",
        )
        zf.writestr(
            "xl/_rels/workbook.xml.rels",
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
            'Target="worksheets/sheet1.xml"/>'
            '<Relationship Id="rId2" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
            'Target="worksheets/sheet2.xml"/>'
            "</Relationships>",
        )
        zf.writestr("xl/worksheets/sheet1.xml", _build_sheet_xml(summary_rows))
        zf.writestr("xl/worksheets/sheet2.xml", _build_sheet_xml(monthly_rows))

    return buf.getvalue()


def admin_report_to_csv(report: dict) -> str:
    """Render an admin report summary + monthly breakdown as UTF-8 BOM CSV."""
    lines = ["section,label,value,extra_1,extra_2"]
    summary_pairs = [
        ("summary", "period_days", report.get("days", 30), "", ""),
        ("summary", "users_total", report.get("users_total", 0), "", ""),
        ("summary", "users_premium", report.get("users_premium", 0), "", ""),
        ("summary", "users_free", report.get("users_free", 0), "", ""),
        ("summary", "premium_rate_pct", report.get("premium_rate_pct", 0.0), "", ""),
        ("summary", "total_volume_vnd", report.get("total_volume", "0"), "", ""),
        ("summary", "transactions_count", report.get("transactions_count", 0), "", ""),
        ("summary", "ocr_scans", report.get("ocr_scans", 0), "", ""),
        ("summary", "average_balance_per_user", report.get("average_balance_per_user", "0"), "", ""),
    ]
    for sec, label, val, e1, e2 in summary_pairs:
        lines.append(",".join(csv_escape(v) for v in (sec, label, val, e1, e2)))

    lines.append("monthly,month,users,volume_vnd,transactions_and_ocr")
    for item in report.get("monthly_breakdown", []):
        lines.append(
            ",".join(
                csv_escape(v)
                for v in (
                    "monthly",
                    item.get("month", ""),
                    item.get("users", 0),
                    item.get("volume", "0"),
                    f"tx={item.get('transactions', 0)};ocr={item.get('ocr_scans', 0)}",
                )
            )
        )
    return "\ufeff" + "\n".join(lines) + "\n"


def _pdf_ascii(text: str) -> str:
    """Normalize text for standard PDF Helvetica Type1 font and escape parens."""
    replaced = str(text or "").replace("đ", "d").replace("Đ", "D")
    normalized = unicodedata.normalize("NFKD", replaced)
    ascii_only = "".join(ch for ch in normalized if not unicodedata.combining(ch) and 32 <= ord(ch) <= 126)
    return ascii_only.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _fmt_money(value) -> str:
    return f"{Decimal(str(value or 0)):,.0f} VND"


def admin_report_to_pdf(report: dict) -> bytes:
    """Build a valid single-page PDF 1.4 document with KPIs and monthly breakdown."""
    lines: list[tuple[bool, int, str]] = [
        (True, 16, "BUDGETLY - SYSTEM ANALYTICS & ADMIN REPORT"),
        (False, 10, f"Period: Last {report.get('days', 30)} days | Generated UTC: {report.get('generated_at', '')}"),
        (False, 10, "-" * 78),
        (True, 12, "EXECUTIVE SUMMARY"),
        (False, 10, f"Total Money Volume: {_fmt_money(report.get('total_volume', 0))} (Growth: {report.get('volume_growth_pct', 0)}%)"),
        (False, 10, f"Transactions In Period: {report.get('transactions_count', 0)} (Growth: {report.get('transactions_growth_pct', 0)}%)"),
        (False, 10, f"AI OCR Invoice Scans: {report.get('ocr_scans', 0)} (Growth: {report.get('ocr_growth_pct', 0)}%)"),
        (False, 10, f"Users: {report.get('users_total', 0)} total | {report.get('users_premium', 0)} Premium | {report.get('users_free', 0)} Free | {report.get('users_admin', 0)} Admin"),
        (False, 10, f"Premium Rate: {report.get('premium_rate_pct', 0.0)}%"),
        (False, 10, f"Average Balance / User: {_fmt_money(report.get('average_balance_per_user', 0))} (Total Balance: {_fmt_money(report.get('total_wallet_balance', 0))})"),
        (False, 10, "-" * 78),
        (True, 12, "MONTHLY BREAKDOWN"),
        (True, 10, "Month       | Users | Volume (VND)       | Transactions | OCR Scans"),
    ]

    for row in report.get("monthly_breakdown", []):
        month_col = str(row.get("month", "")).ljust(11)
        users_col = str(row.get("users", 0)).rjust(5)
        vol_col = _fmt_money(row.get("volume", 0)).rjust(18)
        tx_col = str(row.get("transactions", 0)).rjust(12)
        ocr_col = str(row.get("ocr_scans", 0)).rjust(9)
        lines.append((False, 10, f"{month_col} | {users_col} | {vol_col} | {tx_col} | {ocr_col}"))

    content_ops = ["BT"]
    y = 750
    for is_bold, font_size, text in lines:
        if y < 48:
            break
        font_name = "/F2" if is_bold else "/F1"
        content_ops.append(f"{font_name} {font_size} Tf 1 0 0 1 48 {y} Tm ({_pdf_ascii(text)}) Tj")
        y -= 18 if font_size >= 12 else 15
    content_ops.append("ET")
    stream_bytes = "\n".join(content_ops).encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
        (
            f"6 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("latin-1")
            + stream_bytes
            + b"\nendstream\nendobj\n"
        ),
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_offset = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    pdf.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n"
        ).encode("latin-1")
    )
    return bytes(pdf)
