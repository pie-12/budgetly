"""add performance indexes on transactions and notifications

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-09 22:50:00.000000

"""
from typing import Sequence, Union
from alembic import op


# revision identifiers, used by Alembic.
revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "ix_transactions_date_type",
        "transactions",
        ["transaction_date", "transaction_type"],
        unique=False,
    )
    op.create_index(
        "ix_notifications_created_audience",
        "notifications",
        ["created_at", "audience"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_notifications_created_audience", table_name="notifications")
    op.drop_index("ix_transactions_date_type", table_name="transactions")
