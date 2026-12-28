"""clear demo data except users and sync canonical system categories

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-29 02:00:00.000000

"""
from datetime import datetime
from typing import Sequence, Union
import uuid

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0005"
down_revision: Union[str, None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


CANONICAL_SYSTEM_CATEGORIES = (
    {"name": "Ăn uống & Nhà hàng", "type": "EXPENSE", "icon": "🍲", "color": "bg-amber-500"},
    {"name": "Di chuyển", "type": "EXPENSE", "icon": "🚗", "color": "bg-blue-500"},
    {"name": "Mua sắm", "type": "EXPENSE", "icon": "🛍️", "color": "bg-purple-500"},
    {"name": "Giải trí", "type": "EXPENSE", "icon": "🎬", "color": "bg-rose-500"},
    {"name": "Hóa đơn & Tiện ích", "type": "EXPENSE", "icon": "⚡", "color": "bg-teal-500"},
    {"name": "Lương & Thu nhập", "type": "INCOME", "icon": "💵", "color": "bg-emerald-500"},
    {"name": "Thưởng & Thu khác", "type": "INCOME", "icon": "🎯", "color": "bg-cyan-500"},
    {"name": "Khác", "type": "EXPENSE", "icon": "📦", "color": "bg-slate-500"},
)


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    # 1. Remove all demo/non-user operational data in FK-safe order while
    # preserving `users`, `role_permissions`, and `system_settings`.
    for table_name in (
        "transactions",
        "budgets",
        "wallets",
        "ai_insights_log",
        "notifications",
        "audit_logs",
        "categories",
    ):
        if table_name in existing_tables:
            bind.execute(sa.text(f"DELETE FROM {table_name}"))

    # 2. Seed canonical global system category templates (user_id IS NULL) and
    # synchronized default category copies for every existing user.
    if "categories" not in existing_tables:
        return

    categories_table = sa.table(
        "categories",
        sa.column("id", sa.Uuid()),
        sa.column("user_id", sa.Uuid()),
        sa.column("name", sa.String(length=100)),
        sa.column("type", sa.String(length=20)),
        sa.column("icon", sa.String(length=50)),
        sa.column("color", sa.String(length=50)),
        sa.column("is_default", sa.Boolean()),
        sa.column("created_at", sa.DateTime()),
    )

    now = datetime.utcnow()
    rows = []

    # Global templates
    for cat in CANONICAL_SYSTEM_CATEGORIES:
        rows.append(
            {
                "id": uuid.uuid4(),
                "user_id": None,
                "name": cat["name"],
                "type": cat["type"],
                "icon": cat["icon"],
                "color": cat["color"],
                "is_default": True,
                "created_at": now,
            }
        )

    # Synced copies for all existing users
    if "users" in existing_tables:
        user_ids = [row[0] for row in bind.execute(sa.text("SELECT id FROM users")).fetchall()]
        for uid in user_ids:
            parsed_uid = uid if isinstance(uid, uuid.UUID) else uuid.UUID(str(uid))
            for cat in CANONICAL_SYSTEM_CATEGORIES:
                rows.append(
                    {
                        "id": uuid.uuid4(),
                        "user_id": parsed_uid,
                        "name": cat["name"],
                        "type": cat["type"],
                        "icon": cat["icon"],
                        "color": cat["color"],
                        "is_default": True,
                        "created_at": now,
                    }
                )

    if rows:
        op.bulk_insert(categories_table, rows)


def downgrade() -> None:
    # One-way data cleanup migration; schema is unchanged.
    pass
