import uuid
from decimal import Decimal
from datetime import datetime, timedelta
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session
from server.db.base import Base
from server.db.session import engine, SessionLocal
from server.models.user import User
from server.models.wallet import Wallet
from server.models.category import Category
from server.models.transaction import Transaction
from server.models.budget import Budget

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

DEFAULT_CATEGORIES = [
    {"name": "Ăn uống & Nhà hàng", "type": "EXPENSE", "icon": "🍲", "color": "bg-amber-500"},
    {"name": "Di chuyển", "type": "EXPENSE", "icon": "🚗", "color": "bg-blue-500"},
    {"name": "Mua sắm", "type": "EXPENSE", "icon": "🛍️", "color": "bg-purple-500"},
    {"name": "Giải trí", "type": "EXPENSE", "icon": "🎬", "color": "bg-rose-500"},
    {"name": "Hóa đơn & Tiện ích", "type": "EXPENSE", "icon": "⚡", "color": "bg-teal-500"},
    {"name": "Lương & Thu nhập", "type": "INCOME", "icon": "💵", "color": "bg-emerald-500"},
    {"name": "Thưởng & Việc tự do", "type": "INCOME", "icon": "🎯", "color": "bg-cyan-500"},
    {"name": "Khác", "type": "EXPENSE", "icon": "📦", "color": "bg-slate-500"},
]


def seed_governance(db: Session, demo_user: User, admin_user: User) -> None:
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

    # The two seeded accounts are administrators; other users start as "user".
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
        demo_user = db.query(User).filter(User.email == DEMO_EMAIL).first()

        if not demo_user:
            demo_user = User(
                id=uuid.uuid4(),
                email=DEMO_EMAIL,
                password_hash=hash_password(DEMO_PASSWORD),
                full_name="Người dùng Demo",
            )
            db.add(demo_user)
            db.commit()
            db.refresh(demo_user)
        elif demo_user.password_hash in ("mock", "mock_bcrypt_hash_for_demo"):
            # Upgrade legacy placeholder hashes so the demo account can sign in.
            demo_user.password_hash = hash_password(DEMO_PASSWORD)
            db.commit()

        # Ensure admin account exists
        admin_user = db.query(User).filter(User.email == ADMIN_EMAIL).first()
        if not admin_user:
            admin_user = User(
                id=uuid.uuid4(),
                email=ADMIN_EMAIL,
                password_hash=hash_password(ADMIN_PASSWORD),
                full_name="Quản trị viên Hệ thống",
            )
            db.add(admin_user)
            db.commit()
            db.refresh(admin_user)
        elif admin_user.password_hash in ("mock", "mock_bcrypt_hash_for_demo"):
            admin_user.password_hash = hash_password(ADMIN_PASSWORD)
            db.commit()

        # Seed the baseline dataset once. Skip if the demo user already has wallets
        # so restarts never duplicate data.
        seed_governance(db, demo_user, admin_user)

        has_wallet = db.query(Wallet).filter(Wallet.user_id == demo_user.id).first()
        if has_wallet:
            return

        cat_map = {}
        for cat_data in DEFAULT_CATEGORIES:
            cat = Category(
                id=uuid.uuid4(),
                user_id=demo_user.id,
                name=cat_data["name"],
                type=cat_data["type"],
                icon=cat_data["icon"],
                color=cat_data["color"],
                is_default=True,
            )
            db.add(cat)
            cat_map[cat_data["name"]] = cat
        db.commit()

        w1 = Wallet(id=uuid.uuid4(), user_id=demo_user.id, name="Ví tiền mặt", balance=Decimal("3250000"), currency="VND")
        w2 = Wallet(id=uuid.uuid4(), user_id=demo_user.id, name="Tài khoản ngân hàng", balance=Decimal("24800000"), currency="VND")
        w3 = Wallet(id=uuid.uuid4(), user_id=demo_user.id, name="Ví điện tử MoMo", balance=Decimal("4150000"), currency="VND")
        db.add_all([w1, w2, w3])
        db.commit()

        now = datetime.utcnow()
        month_start = now.replace(day=1, hour=9, minute=0, second=0, microsecond=0)

        def _day_in_month(day_offset: int, hour: int = 12) -> datetime:
            target = month_start + timedelta(days=day_offset)
            if target > now:
                target = now - timedelta(hours=max(1, day_offset))
            return target.replace(hour=hour, minute=0, second=0, microsecond=0)

        txs = [
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w2.id,
                category_id=cat_map["Lương & Thu nhập"].id,
                amount=Decimal("22000000"),
                transaction_type="INCOME",
                transaction_date=_day_in_month(0, 9),
                description="Nhận lương tháng chính thức",
                input_method="MANUAL",
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w2.id,
                category_id=cat_map["Thưởng & Việc tự do"].id,
                amount=Decimal("4500000"),
                transaction_type="INCOME",
                transaction_date=_day_in_month(3, 15),
                description="Thanh toán dự án thiết kế web ngoài giờ",
                input_method="MANUAL",
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w1.id,
                category_id=cat_map["Ăn uống & Nhà hàng"].id,
                amount=Decimal("185000"),
                transaction_type="EXPENSE",
                transaction_date=now - timedelta(hours=2),
                description="Ăn trưa bún chả và cà phê cùng nhóm",
                input_method="NLP",
                ai_confidence_score=0.94,
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w1.id,
                category_id=cat_map["Di chuyển"].id,
                amount=Decimal("120000"),
                transaction_type="EXPENSE",
                transaction_date=now - timedelta(hours=5),
                description="Đổ xăng xe máy và gửi xe tuần",
                input_method="NLP",
                ai_confidence_score=0.95,
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w3.id,
                category_id=cat_map["Ăn uống & Nhà hàng"].id,
                amount=Decimal("420000"),
                transaction_type="EXPENSE",
                transaction_date=_day_in_month(1, 19),
                description="Đi siêu thị mua thực phẩm tuần này",
                input_method="OCR",
                ai_confidence_score=0.91,
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w2.id,
                category_id=cat_map["Hóa đơn & Tiện ích"].id,
                amount=Decimal("890000"),
                transaction_type="EXPENSE",
                transaction_date=_day_in_month(2, 10),
                description="Thanh toán tiền điện, nước và Internet",
                input_method="OCR",
                ai_confidence_score=0.92,
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w3.id,
                category_id=cat_map["Mua sắm"].id,
                amount=Decimal("650000"),
                transaction_type="EXPENSE",
                transaction_date=_day_in_month(4, 20),
                description="Mua áo khoác và phụ kiện trên Shopee",
                input_method="MANUAL",
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w1.id,
                category_id=cat_map["Giải trí"].id,
                amount=Decimal("320000"),
                transaction_type="EXPENSE",
                transaction_date=_day_in_month(5, 21),
                description="Vé xem phim cuối tuần tại CGV",
                input_method="NLP",
                ai_confidence_score=0.90,
            ),
            # Previous months for Financial Trend bar chart
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w2.id,
                category_id=cat_map["Lương & Thu nhập"].id,
                amount=Decimal("20000000"),
                transaction_type="INCOME",
                transaction_date=now - timedelta(days=34),
                description="Nhận lương tháng trước",
                input_method="MANUAL",
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w2.id,
                category_id=cat_map["Ăn uống & Nhà hàng"].id,
                amount=Decimal("3850000"),
                transaction_type="EXPENSE",
                transaction_date=now - timedelta(days=32),
                description="Tổng chi ăn uống tháng trước",
                input_method="MANUAL",
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w3.id,
                category_id=cat_map["Mua sắm"].id,
                amount=Decimal("1950000"),
                transaction_type="EXPENSE",
                transaction_date=now - timedelta(days=31),
                description="Mua sắm đồ dùng cá nhân tháng trước",
                input_method="MANUAL",
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w2.id,
                category_id=cat_map["Lương & Thu nhập"].id,
                amount=Decimal("18500000"),
                transaction_type="INCOME",
                transaction_date=now - timedelta(days=64),
                description="Nhận lương 2 tháng trước",
                input_method="MANUAL",
            ),
            Transaction(
                id=uuid.uuid4(),
                wallet_id=w2.id,
                category_id=cat_map["Hóa đơn & Tiện ích"].id,
                amount=Decimal("4200000"),
                transaction_type="EXPENSE",
                transaction_date=now - timedelta(days=62),
                description="Chi phí sinh hoạt 2 tháng trước",
                input_method="MANUAL",
            ),
        ]
        db.add_all(txs)
        db.commit()

        current_month = now.strftime("%Y-%m")
        budgets = [
            Budget(
                id=uuid.uuid4(),
                user_id=demo_user.id,
                category_id=cat_map["Ăn uống & Nhà hàng"].id,
                amount_limit=Decimal("5000000"),
                month_year=current_month,
            ),
            Budget(
                id=uuid.uuid4(),
                user_id=demo_user.id,
                category_id=cat_map["Mua sắm"].id,
                amount_limit=Decimal("3000000"),
                month_year=current_month,
            ),
            Budget(
                id=uuid.uuid4(),
                user_id=demo_user.id,
                category_id=cat_map["Di chuyển"].id,
                amount_limit=Decimal("1500000"),
                month_year=current_month,
            ),
            Budget(
                id=uuid.uuid4(),
                user_id=demo_user.id,
                category_id=cat_map["Hóa đơn & Tiện ích"].id,
                amount_limit=Decimal("2000000"),
                month_year=current_month,
            ),
        ]
        db.add_all(budgets)
        db.commit()

    finally:
        db.close()


if __name__ == "__main__":
    init_db()
