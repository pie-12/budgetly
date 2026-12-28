"""Category rules that are easy to get wrong and easy to test.

Only the pure parts live here: the routers still own the database lookups, but
name normalisation, duplicate detection, and default-category aggregation are
decided by these helpers.
"""

from __future__ import annotations

from datetime import datetime
from typing import Iterable
import uuid

from sqlalchemy.orm import Session


# Single source of truth for system default categories across DB seeding,
# new-user provisioning, and admin synchronization.
SYSTEM_DEFAULT_CATEGORIES: tuple[dict[str, str], ...] = (
    {"name": "Ăn uống & Nhà hàng", "type": "EXPENSE", "icon": "🍲", "color": "bg-amber-500"},
    {"name": "Di chuyển", "type": "EXPENSE", "icon": "🚗", "color": "bg-blue-500"},
    {"name": "Mua sắm", "type": "EXPENSE", "icon": "🛍️", "color": "bg-purple-500"},
    {"name": "Giải trí", "type": "EXPENSE", "icon": "🎬", "color": "bg-rose-500"},
    {"name": "Hóa đơn & Tiện ích", "type": "EXPENSE", "icon": "⚡", "color": "bg-teal-500"},
    {"name": "Lương & Thu nhập", "type": "INCOME", "icon": "💵", "color": "bg-emerald-500"},
    {"name": "Thưởng & Thu khác", "type": "INCOME", "icon": "🎯", "color": "bg-cyan-500"},
    {"name": "Khác", "type": "EXPENSE", "icon": "📦", "color": "bg-slate-500"},
)

# Legacy / English / typo aliases mapped to canonical Vietnamese system names.
CATEGORY_NAME_ALIASES: dict[str, str] = {
    "food & dining": "Ăn uống & Nhà hàng",
    "transportation": "Di chuyển",
    "transport & fuel": "Di chuyển",
    "shopping": "Mua sắm",
    "shopping & fashion": "Mua sắm",
    "entertainment": "Giải trí",
    "entertainment & travel": "Giải trí",
    "utilities": "Hóa đơn & Tiện ích",
    "bills & utilities": "Hóa đơn & Tiện ích",
    "salary": "Lương & Thu nhập",
    "lương": "Lương & Thu nhập",
    "tiền lương": "Lương & Thu nhập",
    "salary & income": "Lương & Thu nhập",
    "income / salary": "Lương & Thu nhập",
    "lương & thu nhập cố định": "Lương & Thu nhập",
    "bonuses & freelance": "Thưởng & Thu khác",
    "bonus & other income": "Thưởng & Thu khác",
    "thưởng & việc tự do": "Thưởng & Thu khác",
    "thương & thu khác": "Thưởng & Thu khác",
    "other income": "Thưởng & Thu khác",
    "thu nhập khác": "Thưởng & Thu khác",
    "miscellaneous": "Khác",
    "other expense": "Khác",
    "chi phí khác": "Khác",
}

_CANONICAL_BY_NAME: dict[str, dict[str, str]] = {
    item["name"].casefold(): item for item in SYSTEM_DEFAULT_CATEGORIES
}


def normalize_category_name(name: str) -> str:
    """Trim and collapse whitespace so "  Food   &  Dining " matches "Food & Dining"."""
    return " ".join(str(name).strip().split())


def canonicalize_category_name(name: str) -> str:
    """Resolve legacy English or duplicate system category names to their canonical form."""
    norm = normalize_category_name(name)
    return CATEGORY_NAME_ALIASES.get(norm.casefold(), norm)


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


def category_group_key(name: str, category_type: str) -> tuple[str, str]:
    """Canonical grouping key for system default categories across users."""
    return (
        normalize_category_name(name).casefold(),
        str(category_type).strip().upper(),
    )


def aggregate_default_categories(rows: Iterable[dict]) -> list[dict]:
    """Group per-user system default category rows into canonical admin summaries.

    Each input row is expected to contain ``id``, ``name``, ``type``, ``icon``,
    ``color``, ``user_id``, ``created_at``, and ``usage_count``.
    """
    groups: dict[tuple[str, str], dict] = {}
    for row in rows:
        norm_name = normalize_category_name(row["name"])
        norm_type = str(row["type"]).strip().upper()
        key = (norm_name.casefold(), norm_type)
        created_at = row.get("created_at") or datetime.utcnow()
        usage = int(row.get("usage_count") or 0)
        is_global = row.get("user_id") is None

        if key not in groups:
            groups[key] = {
                "id": str(row["id"]),
                "name": norm_name,
                "type": norm_type,
                "icon": row.get("icon"),
                "color": row.get("color"),
                "is_default": True,
                "usage_count": usage,
                "users_count": 1 if row.get("user_id") is not None else 0,
                "created_at": created_at,
                "_is_global": is_global,
            }
            continue

        entry = groups[key]
        entry["usage_count"] += usage
        if row.get("user_id") is not None:
            entry["users_count"] += 1
        # Prefer global template (user_id is None), then earliest created_at.
        if (is_global and not entry["_is_global"]) or (
            is_global == entry["_is_global"] and created_at < entry["created_at"]
        ):
            entry["id"] = str(row["id"])
            entry["created_at"] = created_at
            entry["icon"] = row.get("icon") or entry["icon"]
            entry["color"] = row.get("color") or entry["color"]
            entry["_is_global"] = is_global

    results = []
    for entry in groups.values():
        entry.pop("_is_global", None)
        results.append(entry)

    results.sort(key=lambda item: (-item["usage_count"], item["name"].casefold()))
    return results


def get_system_category_templates(db: Session) -> list[dict[str, str]]:
    """Return the authoritative list of system default category templates.

    Prefers global template rows (``user_id IS NULL`` and ``is_default = True``).
    Falls back to distinct existing default rows across users, and finally to
    ``SYSTEM_DEFAULT_CATEGORIES`` on a brand-new database.
    """
    from server.models.category import Category

    global_rows = (
        db.query(Category)
        .filter(Category.is_default.is_(True), Category.user_id.is_(None))
        .order_by(Category.created_at.asc(), Category.name.asc())
        .all()
    )
    if global_rows:
        return [
            {
                "name": normalize_category_name(row.name),
                "type": validate_category_type(row.type),
                "icon": row.icon or "🏷️",
                "color": row.color or "bg-emerald-500",
            }
            for row in global_rows
        ]

    default_rows = (
        db.query(Category)
        .filter(Category.is_default.is_(True))
        .order_by(Category.created_at.asc())
        .all()
    )
    if default_rows:
        aggregated = aggregate_default_categories(
            [
                {
                    "id": row.id,
                    "name": row.name,
                    "type": row.type,
                    "icon": row.icon,
                    "color": row.color,
                    "user_id": row.user_id,
                    "created_at": row.created_at,
                    "usage_count": 0,
                }
                for row in default_rows
            ]
        )
        return [
            {
                "name": item["name"],
                "type": item["type"],
                "icon": item.get("icon") or "🏷️",
                "color": item.get("color") or "bg-emerald-500",
            }
            for item in aggregated
        ]

    return [dict(item) for item in SYSTEM_DEFAULT_CATEGORIES]


def seed_user_default_categories(db: Session, user_id: uuid.UUID) -> list:
    """Provision all current system default categories for a user without duplicates."""
    from server.models.category import Category

    templates = get_system_category_templates(db)
    existing_keys = {
        category_group_key(name, cat_type)
        for name, cat_type in (
            db.query(Category.name, Category.type)
            .filter(Category.user_id == user_id)
            .all()
        )
    }

    created: list[Category] = []
    for tpl in templates:
        key = category_group_key(tpl["name"], tpl["type"])
        if key in existing_keys:
            continue
        row = Category(
            id=uuid.uuid4(),
            user_id=user_id,
            name=tpl["name"],
            type=tpl["type"],
            icon=tpl["icon"],
            color=tpl["color"],
            is_default=True,
        )
        db.add(row)
        created.append(row)
        existing_keys.add(key)
    return created


def ensure_user_system_categories(db: Session, user_id: uuid.UUID) -> bool:
    """Ensure ``user_id`` has every global system template category.

    Performs zero writes on normal requests when the user is already in sync.
    """
    from server.models.category import Category

    global_rows = (
        db.query(Category)
        .filter(Category.is_default.is_(True), Category.user_id.is_(None))
        .all()
    )
    if not global_rows:
        return False

    existing_keys = {
        category_group_key(name, cat_type)
        for name, cat_type in (
            db.query(Category.name, Category.type)
            .filter(Category.user_id == user_id)
            .all()
        )
    }

    added = False
    for tpl in global_rows:
        norm_name = normalize_category_name(tpl.name)
        norm_type = str(tpl.type).strip().upper()
        key = category_group_key(norm_name, norm_type)
        if key in existing_keys:
            continue
        db.add(
            Category(
                id=uuid.uuid4(),
                user_id=user_id,
                name=norm_name,
                type=norm_type,
                icon=tpl.icon or "🏷️",
                color=tpl.color or "bg-emerald-500",
                is_default=True,
            )
        )
        existing_keys.add(key)
        added = True

    if added:
        db.commit()
    return added


def sync_all_system_categories(db: Session) -> dict[str, int]:
    """Deduplicate, canonicalize, and synchronize system default categories across all users.

    1. Canonicalizes legacy/duplicate default category names (e.g. "Lương" /
       "Salary & Income" -> "Lương & Thu nhập", "Thương & Thu khác" /
       "Thưởng & Việc tự do" -> "Thưởng & Thu khác").
    2. Merges duplicate default rows per owner (repointing any transactions or
       budgets to the keeper row before deleting the duplicate).
    3. Ensures global templates (``user_id IS NULL, is_default = True``) exist
       for every system category (seeding ``SYSTEM_DEFAULT_CATEGORIES`` if empty).
    4. Propagates any missing system category to every existing user so Admin
       and User portals always stay 100% in sync.
    """
    from server.models.budget import Budget
    from server.models.category import Category
    from server.models.transaction import Transaction
    from server.models.user import User

    merged_duplicates = 0
    created_copies = 0

    all_defaults = (
        db.query(Category)
        .filter(Category.is_default.is_(True))
        .order_by(Category.created_at.asc())
        .all()
    )

    # Step 1 & 2: Canonicalize names and merge duplicates per (user_id, key).
    keepers: dict[tuple[uuid.UUID | None, tuple[str, str]], Category] = {}
    for cat in all_defaults:
        canonical_name = canonicalize_category_name(cat.name)
        canonical_meta = _CANONICAL_BY_NAME.get(canonical_name.casefold())
        canonical_type = (
            canonical_meta["type"]
            if canonical_meta is not None
            else str(cat.type).strip().upper()
        )
        if cat.name != canonical_name:
            cat.name = canonical_name
        if cat.type != canonical_type:
            cat.type = canonical_type
        if canonical_meta is not None:
            if not cat.icon:
                cat.icon = canonical_meta["icon"]
            if not cat.color:
                cat.color = canonical_meta["color"]

        owner_key = (cat.user_id, category_group_key(cat.name, cat.type))
        if owner_key not in keepers:
            keepers[owner_key] = cat
            continue

        keeper = keepers[owner_key]
        # Repoint references before removing the duplicate row.
        db.query(Transaction).filter(Transaction.category_id == cat.id).update(
            {Transaction.category_id: keeper.id},
            synchronize_session=False,
        )
        # Avoid violating unique budget constraints if keeper already has a budget for same month.
        dup_budgets = db.query(Budget).filter(Budget.category_id == cat.id).all()
        for b in dup_budgets:
            conflict = (
                db.query(Budget)
                .filter(
                    Budget.user_id == b.user_id,
                    Budget.category_id == keeper.id,
                    Budget.month_year == b.month_year,
                )
                .first()
            )
            if conflict:
                db.delete(b)
            else:
                b.category_id = keeper.id
        db.delete(cat)
        merged_duplicates += 1

    db.flush()

    # Step 3: Build authoritative global templates (user_id IS NULL).
    remaining_defaults = (
        db.query(Category)
        .filter(Category.is_default.is_(True))
        .order_by(Category.created_at.asc())
        .all()
    )
    global_by_key: dict[tuple[str, str], Category] = {}
    for cat in remaining_defaults:
        if cat.user_id is None:
            global_by_key[category_group_key(cat.name, cat.type)] = cat

    # Seed baseline canonical templates if none exist yet, or promote any user-only default.
    if not remaining_defaults:
        for meta in SYSTEM_DEFAULT_CATEGORIES:
            key = category_group_key(meta["name"], meta["type"])
            tpl = Category(
                id=uuid.uuid4(),
                user_id=None,
                name=meta["name"],
                type=meta["type"],
                icon=meta["icon"],
                color=meta["color"],
                is_default=True,
            )
            db.add(tpl)
            global_by_key[key] = tpl
    else:
        for cat in remaining_defaults:
            key = category_group_key(cat.name, cat.type)
            if key not in global_by_key:
                tpl = Category(
                    id=uuid.uuid4(),
                    user_id=None,
                    name=cat.name,
                    type=cat.type,
                    icon=cat.icon or "🏷️",
                    color=cat.color or "bg-emerald-500",
                    is_default=True,
                )
                db.add(tpl)
                global_by_key[key] = tpl

    db.flush()

    # Step 4: Ensure every user has a synced copy of every global template.
    user_ids = [uid for (uid,) in db.query(User.id).all()]
    if user_ids and global_by_key:
        existing_user_cats = (
            db.query(Category)
            .filter(Category.user_id.in_(user_ids))
            .all()
        )
        by_user: dict[uuid.UUID, dict[tuple[str, str], Category]] = {uid: {} for uid in user_ids}
        for cat in existing_user_cats:
            if cat.user_id in by_user:
                by_user[cat.user_id][category_group_key(cat.name, cat.type)] = cat

        for uid in user_ids:
            user_map = by_user[uid]
            for key, tpl in global_by_key.items():
                existing_cat = user_map.get(key)
                if existing_cat is not None:
                    # Ensure an existing matching row stays aligned with the system template.
                    if existing_cat.is_default:
                        existing_cat.name = tpl.name
                        existing_cat.type = tpl.type
                        existing_cat.icon = tpl.icon
                        existing_cat.color = tpl.color
                    continue
                db.add(
                    Category(
                        id=uuid.uuid4(),
                        user_id=uid,
                        name=tpl.name,
                        type=tpl.type,
                        icon=tpl.icon,
                        color=tpl.color,
                        is_default=True,
                    )
                )
                created_copies += 1

    db.commit()
    return {
        "templates": len(global_by_key),
        "synced_users": len(user_ids),
        "merged_duplicates": merged_duplicates,
        "created_copies": created_copies,
    }
