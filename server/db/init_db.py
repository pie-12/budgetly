import uuid
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session
from server.db.base import Base
from server.db.session import engine, SessionLocal
from server.models.user import User
from server.services.categories import (
    SYSTEM_DEFAULT_CATEGORIES,
    sync_all_system_categories,
)

DEMO_EMAIL = "demo@budgetly.app"
DEMO_PASSWORD = "123456"

ADMIN_EMAIL = "admin@budgetly.app"
ADMIN_PASSWORD = "123456"

# Columns introduced after the first release. ``create_all`` never alters an
# existing table, so until Alembic migrations land (item 7 of the plan) they are
# added here. Both SQLite and PostgreSQL accept this DDL.
ADDED_USER_COLUMNS = {
    "role": "VARCHAR(20) NOT NULL DEFAULT 'user'",
    "is_active": "BOOLEAN NOT NULL DEFAULT true",
    "nlp_enabled": "BOOLEAN NOT NULL DEFAULT true",
    "alerts_enabled": "BOOLEAN NOT NULL DEFAULT true",
    "ocr_auto_tag": "BOOLEAN NOT NULL DEFAULT true",
    "totp_secret": "VARCHAR(64)",
    "totp_enabled": "BOOLEAN NOT NULL DEFAULT false",
    "auth_provider": "VARCHAR(20) NOT NULL DEFAULT 'local'",
    "google_id": "VARCHAR(255)",
    "avatar_url": "VARCHAR(512)",
}

ADDED_TRANSACTION_COLUMNS = {
    "is_flagged": "BOOLEAN NOT NULL DEFAULT false",
    "flag_reason": "TEXT",
}

ADDED_NOTIFICATION_COLUMNS = {
    "target_user_id": "UUID REFERENCES users(id) ON DELETE CASCADE",
}


def ensure_added_columns() -> None:
    """Add columns introduced after a database was created.

    Alembic owns the production path; this keeps the local SQLite/PostgreSQL dev
    database usable without a manual migration step.
    """
    inspector = inspect(engine)
    tables = inspector.get_table_names()

    for table, columns in (
        ("users", ADDED_USER_COLUMNS),
        ("transactions", ADDED_TRANSACTION_COLUMNS),
        ("notifications", ADDED_NOTIFICATION_COLUMNS),
    ):
        if table not in tables:
            continue

        existing = {column["name"] for column in inspector.get_columns(table)}
        missing = {name: ddl for name, ddl in columns.items() if name not in existing}
        if not missing:
            continue

        with engine.begin() as connection:
            for name, ddl in missing.items():
                connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}"))

    # Ensure performance indexes also exist on databases initialized before migration 0003.
    with engine.begin() as connection:
        if "users" in tables:
            connection.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_id "
                    "ON users (google_id)"
                )
            )
        if "transactions" in tables:
            connection.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_transactions_date_type "
                    "ON transactions (transaction_date, transaction_type)"
                )
            )
        if "notifications" in tables:
            connection.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_notifications_created_audience "
                    "ON notifications (created_at, audience)"
                )
            )

DEFAULT_CATEGORIES = list(SYSTEM_DEFAULT_CATEGORIES)


def seed_governance(db: Session, demo_user: User | None, admin_user: User | None) -> None:
    """Role matrix, system settings and the seeded admins' roles (idempotent)."""
    from server.models.role_permission import RolePermission
    from server.models.system_setting import SystemSetting
    from server.services.rbac import default_matrix
    from server.services.system_settings import DEFAULT_SETTINGS

    if db.query(RolePermission).count() == 0:
        for role, permissions in default_matrix().items():
            for permission, allowed in permissions.items():
                db.add(RolePermission(role=role, permission=permission, allowed=allowed))

    stored_keys = {row.key for row in db.query(SystemSetting).all()}
    for key, value in DEFAULT_SETTINGS.items():
        if key not in stored_keys:
            db.add(SystemSetting(key=key, value=value))

    # Preserve administrator role on existing seeded admin accounts.
    for user in (demo_user, admin_user):
        if user is not None and (user.role or "user") != "admin":
            user.role = "admin"

    db.commit()


def init_db():
    Base.metadata.create_all(bind=engine)
    ensure_added_columns()

    from server.core.security import hash_password
    db: Session = SessionLocal()
    try:
        # Preserve any existing demo account in `users` without recreating or
        # seeding demo wallets, transactions, or budgets in production.
        demo_user = db.query(User).filter(User.email == DEMO_EMAIL).first()
        if demo_user and demo_user.password_hash in ("mock", "mock_bcrypt_hash_for_demo"):
            demo_user.password_hash = hash_password(DEMO_PASSWORD)
            db.commit()

        # Ensure primary administrator account exists.
        admin_user = db.query(User).filter(User.email == ADMIN_EMAIL).first()
        if not admin_user:
            admin_user = User(
                id=uuid.uuid4(),
                email=ADMIN_EMAIL,
                password_hash=hash_password(ADMIN_PASSWORD),
                full_name="Quản trị viên Hệ thống",
                role="admin",
            )
            db.add(admin_user)
            db.commit()
            db.refresh(admin_user)
        elif admin_user.password_hash in ("mock", "mock_bcrypt_hash_for_demo"):
            admin_user.password_hash = hash_password(ADMIN_PASSWORD)
            db.commit()

        # Idempotent governance & system category synchronization across all users.
        seed_governance(db, demo_user, admin_user)
        sync_all_system_categories(db)
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
