# Changelog - Budgetly

All notable changes to this project will be documented in this file.

## [0.1.0] - 2026-09-22
### Added
- PostgreSQL database connection lifecycle and base session handlers.
- Core database schema models for users, wallets, transactions, and categories.

## [0.2.0] - 2026-09-25
### Added
- Architectural specifications and documentation alignment.
- English localization for developer guides.

## [0.3.0] - 2026-09-26
### Added
- English internationalization across UI components and navigation modals.
- Common responsive layouts and styles for client dashboard.

## [0.4.0] - 2026-09-28
### Added
- Pydantic validation schemas for transaction parsing.
- RESTful CRUD router endpoints for financial analytics.

## [0.5.0] - 2026-09-30
### Added
- Verified end-to-end API service connector layer.
- Finalized system integration and release readiness checklist.

## [0.6.0] - 2026-10-17
### Added
- JWT authentication across the API with per-user scoping for wallets, transactions, budgets and analytics.
- Database-aware `/api/v1/health` probe: reports the dialect actually serving the API (PostgreSQL or the local SQLite fallback) and answers `503` when the database is unreachable.
- Docker Compose healthcheck for the Core Backend service.

### Changed
- English localization completed for the remaining UI, authentication and NLP output strings.
- `SECRET_KEY` can now be overridden from the root `.env` file consumed by Docker Compose.
- The security layer honours `ALGORITHM` and `ACCESS_TOKEN_EXPIRE_DAYS`; `ACCESS_TOKEN_EXPIRE_MINUTES` is still accepted as a legacy alias.

## [0.6.1] - 2026-10-22
### Fixed
- Smart Input amount parsing misread the most common VND formats: `50000` became `500`, `50.000` became `50` and `1.500.000` silently fell back to the `50000` default. Thousands groups, decimal amounts (`$5.50`) and both separator styles are now handled.
- The `ăn` keyword no longer matches inside other words, so `đổ xăng` (gasoline) is classified as Transportation instead of Food & Dining.
- Magnitude suffixes only match standalone units, so `15m2` is no longer read as 15 million VND.

### Added
- Backend unit tests for the Smart Input amount parser and intent classifier (`server/tests`), executed by `scripts/check.ps1`.

## [0.7.0] - 2026-11-10
### Added
- The Core API now delegates the two AI flows to the AI Engine microservice through `AI_ENGINE_URL` (`server/services/ai_engine.py`): Smart Input calls `POST /api/v1/ai/categorize` and receipt scanning calls `POST /api/v1/ai/ocr-receipt`. The documented microservice boundary is no longer only on the diagram.
- `source` field on `/ai/smart-input` and `/ai/scan-receipt` responses (`ai_engine` or `local`), so it is visible which implementation produced the data.
- Unit tests for the AI engine client (fallback, untrusted payloads, multipart upload) and for the forecasting helpers.

### Changed
- Receipt uploads are validated before being forwarded: images only (`415` otherwise) and at most `5 MB` (`413`).
- `/ai/forecast` measures the current month with `calendar.monthrange` instead of assuming 30 days.

### Fixed
- Month-end projection divided by a hardcoded 30 days, which under-projected February and over-projected 31-day months. It now projects over the real length of the current month and clamps the elapsed day to it.

## [0.7.1] - 2026-11-12
### Changed
- The admin user-management endpoints (`/api/v1/users`) and the profile/password endpoints (`/api/v1/auth/profile`, `/api/v1/auth/change-password`) now answer with English messages only. The UI localises those messages through `LanguageContext`, so the API no longer mixes two languages depending on which endpoint answered. Vietnamese is kept where it belongs: the NLP keyword lists that parse Vietnamese input.

### Added
- Backend tests for the administrator guard and role mapping (`server/tests/test_admin_access.py`): regular users get `403`, admin emails are matched case-insensitively, a lookalike domain is rejected, and `determine_role` stays consistent with `ADMIN_EMAILS`.

## [0.8.0] - 2026-12-01
### Added
- `GET /api/v1/auth/preferences` and `PUT /api/v1/auth/preferences`: the AI and notification toggles (`nlp_enabled`, `alerts_enabled`, `ocr_auto_tag`) are now stored per user instead of living in React state. `PUT` is partial — omitted fields keep their value — and reports how many fields changed.
- `GET /api/v1/analytics/timeseries`: income and expense buckets per day or per month for the signed-in user. Empty buckets are returned with zeroes, the default window is the last 30 days (or the last 12 months), and ranges are capped at 366 days / 60 months.
- `User` gained the three preference columns. Until Alembic migrations land (item 7 of the plan), `init_db` adds them to an existing database with `ALTER TABLE`.
- 26 new backend tests: `server/tests/test_preferences.py` (defaults, partial updates, no-op detection) and `server/tests/test_timeseries.py` (dense buckets, decimal precision, window validation, default ranges). Suite is 75 tests.
- `client/src/services/api.ts` exposes `getTimeseries`, `getPreferences` and `updatePreferences` so the UI can consume both endpoints.

### Fixed
- The mobile header overflowed the viewport at 360px and 320px even after hiding button labels; padding, the OCR label and the section title now adapt below `sm`. The ledger toolbar wraps and its chips truncate, so all user and admin pages measure `scrollWidth <= viewport` at 320/360/390/412px.
- The dashboard forecast projected against a hardcoded 30-day month starting on day 15, which always produced exactly twice the real spend; it now uses the real month length and current day.

## [0.8.1] - 2026-12-01
### Added
- PUT /api/v1/transactions/{id}: edit amount, type, wallet, category, date or description. The old balance movement is reversed before the new one is applied, so moving a transaction between wallets cannot drift either balance.
- GET /api/v1/transactions now accepts rom_date, 	o_date, q, page, page_size (and the legacy limit), and returns pagination counters in a new optional meta field of the API envelope. data stays an array so existing clients keep working.
- Wallet balance arithmetic and pagination maths moved to server/services/ledger.py with 16 unit tests.

### Changed
- POST /api/v1/transactions rejects a non-positive amount with 400 instead of writing a negative movement.

## [0.8.2] - 2026-12-01
### Added
- `PUT /api/v1/categories/{id}` and `DELETE /api/v1/categories/{id}`. Names are trimmed and collapsed before saving, duplicates are rejected case-insensitively (`409`), and a category still referenced by transactions or budgets cannot be deleted — the error reports how many records block it.
- `DELETE /api/v1/budgets/{id}`.
- `POST /categories` now normalises the name, validates the INCOME/EXPENSE type and answers `409` for a duplicate instead of silently creating a second row.
- `client/src/services/api.ts`: `updateCategory`, `deleteCategory`, `deleteBudget`.

### Changed
- 13 new tests for the category name rules; suite is 114 tests.

## [0.9.0] - 2026-12-01
### Added
- Real receipt OCR in the AI engine (`ai_engine/src/ocr.py`): the uploaded image is sent to the Gemini API with a strict JSON prompt and the answer is validated and normalised (Vietnamese amounts such as `275.000 VNĐ`, `DD/MM/YYYY` dates, item lists, confidence clamped to 0..1).
- A model fallback chain (`gemini-3.8-flash` → `gemini-3.1-flash-lite` → …) because free-tier models frequently answer 503 during peak hours.
- `AI_ENGINE_OCR_TIMEOUT_SECONDS` (default 60): vision calls get their own budget, since the 2.5s text timeout would always abandon a scan and silently fall back to the demo payload.
- `ai_engine/.env.example` documents `GEMINI_API_KEY` and `GEMINI_MODEL`; the real `.env` stays git-ignored.
- 28 tests for the OCR parsing layer plus a sample Vietnamese receipt fixture (`ai_engine/tests/sample_receipt.png`). Suite is 142 tests.

### Changed
- `/api/v1/ai/ocr-receipt` returns `engine: "gemini"` with the parsed receipt, or the demo payload with `engine: "demo"` when no key is configured or every model fails.

## [0.9.1] - 2026-12-01
### Added
- `PUT /api/v1/wallets/{id}` (rename / currency, duplicate name -> 409) and `POST /api/v1/wallets/transfer` (same-wallet, non-positive and overdraft transfers -> 400).
- Smart Input now understands Vietnamese dates ("hôm nay", "hôm qua", "hôm kia", "ngày mai", "3 ngày trước", `dd/mm[/yyyy]`) and picks the wallet **named in the sentence** instead of always the first one. Both are diacritic-insensitive, so "hom qua" and "hôm qua" behave the same.
- `GET /api/v1/ai/insights`: Z-score anomaly detection over the last six months of category totals, persisted to `ai_insights_log` with one row per warning per month.
- `client/src/services/api.ts`: `getInsights`, `transaction_date` on the Smart Input result, insights types.

### Changed
- `SmartInputResponse` carries `transaction_date` (null means "today / as entered").
- 41 new tests (wallets, NLP dates, anomaly) — suite is 183 tests.

## [0.10.0] - 2026-12-01
### Added
- **Alembic baseline** (`server/alembic/versions/0001_initial_schema.py`) covering all twelve tables, generated with autogenerate and verified with `alembic upgrade head` plus `alembic check` on a clean database. The template was updated for Alembic 1.20 (the old `| repr, empty` filter no longer renders).
- **RBAC**: `users.role` (`user` / `premium` / `admin`) and `users.is_active`. `get_current_user` rejects disabled accounts on every request and login refuses to issue a token. `role_permissions` stores the editable permission matrix with `GET/PUT /api/v1/admin/roles`.
- **Admin APIs**: `GET /admin/overview` (real counters), paginated `GET /admin/transactions` with filters, `GET /admin/transactions/export` (CSV), `PATCH /admin/transactions/{id}/flag`, `PATCH /admin/users/{id}/status`, `PATCH /admin/users/{id}/role`. Self-lock, self-demotion and "last active admin" are refused with 400.
- **Notifications**: broadcasts (`POST /admin/notifications`, `ADMIN`/`ALL` audiences), per-user inbox (`GET /notifications`, `unread-count`, mark-as-read) backed by `notifications` + `notification_reads`.
- **Audit log**: middleware writes one row per mutating `/api/v1` request (`audit_logs`), exposed read-only through `GET /admin/audit-logs`.
- **System settings**: key/value store with defaults for maintenance mode, AI model, OCR threshold and SMTP; `GET/PUT /admin/settings` accepts booleans or strings and rejects unknown keys.
- 21 tests for RBAC, CSV escaping, notification visibility and settings coercion. Suite is 204 tests.

### Changed
- `transactions` gained `is_flagged` and `flag_reason` for the admin review flow.
- `init_db` seeds the role matrix, default settings and marks the two seeded accounts as admins; it also keeps adding new columns to an existing dev database until it is stamped with Alembic.

## [0.11.0] - 2026-12-01
### Added
- **Client wired to the live API end to end**: transactions can be edited, filtered by date range / wallet / category / text and paginated; wallets can be renamed, transferred between and inspected transaction by transaction; categories can be edited and deleted (including the 409 that explains what still references them); analytics draws an income/expense trend from `/analytics/timeseries`; the dashboard shows `/ai/forecast` and `/ai/insights`; the admin portal reads `/admin/overview`, `/admin/users`, `/admin/transactions` (with flag/unflag and CSV export), `/admin/audit-logs`, `/admin/settings` and `/admin/notifications`.
- Mobile navigation for both shells (bottom nav on user pages, responsive admin sidebar) and a dedicated `/maintenance` screen.
- `GET /api/v1/system/status` (public) reports the maintenance flag and service version.
- Nine endpoint-level smoke tests with Starlette's `TestClient` (health, public status envelope, admin 401s, invalid login, unknown route); `httpx` is listed as a test-only dependency. Suite is 213 tests.

### Fixed
- Every user and admin page keeps `scrollWidth <= viewport` at 390px; wide tables scroll inside their panel instead of widening the page.

## [0.12.0] - 2026-12-01
### Changed
- **Visual refresh to the Tr-Save reference**: a warm cream canvas (`#f5f3ec`), charcoal navigation (`#1f1f1a`), sage/olive primary (`#7c8e64`), deep-green emphasis (`#2f3a29`) and softer 14–24px radii with low-spread shadows. Applied by remapping Tailwind's colour scales in `globals.css`, so every screen follows the new voice without per-file rewrites; violet/purple/pink are folded into the same earthy family so older screens cannot reintroduce neon accents.
- **Light is now the default theme** (cream); dark remains one toggle away. The theme is applied before first paint by a small inline script, so there is no dark flash on load.
- Sidebars (user and admin) are permanently charcoal with olive active pills and cream text; headers and mobile bottom bars use the cream surface; the dashboard's remaining-budget card is the deep-green hero tile from the reference.
- The expense donut now draws from an earthy palette instead of the old neon Tailwind hex values.

### Fixed
- Dark mode was inert: the `dark` variant used `:where()` (zero specificity), so light utilities always won, and a `background-color` transition on `body` left the canvas stuck on cream. The variant now uses `:is()` and the body transition was removed; toggling measures `#f5f3ec` → `#14140f` → `#f5f3ec`.

## [0.13.0] - 2026-12-01
### Added
- **Design-system primitives** in `client/src/components/ui`: `Card`, `SectionHeader`, `StatCard` (default/dark/sage tones), `Pill`, `StatusBadge`, `ProgressBar`, `EmptyState`, `Skeleton`, `Button` — the shared vocabulary every screen now builds on.
- **Dashboard rebuilt** around the reference composition: greeting header, four summary cards with a deep-green hero tile, financial-trend card (hand-drawn SVG grouped bars from `/analytics/timeseries`), budget-goals card with progress and on-track/warning/exceeded states, expense distribution, card-style recent transactions and an AI-insights card.
- Transaction rows are now list cards (category tile, description, category · wallet, signed amount, date + status) instead of a table-like grid; filters use pill toggles.

### Changed
- Transactions, wallets, categories, budgets, analytics, settings and the auth pages were restyled onto the same cards, badges, spacing and sage/cream palette; wallets use dark/sage/white variants.
- Loading states use skeletons, empty states use the shared `EmptyState`, and errors stay inline with a retry action.
- Auth and language contexts defer their state restoration into a microtask so the React Compiler rules pass; `CategoryIcon` documents its lookup-table exception.

### Verified
- `npx tsc --noEmit` PASS, `npx eslint .` 0 errors (5 pre-existing warnings), `npm run build` PASS (clean `.next`, dev server stopped).
- API regression 26/26 PASS against the running backend (login, summary, transactions, wallets, categories, budgets, insights, forecast, full CRUD for wallet/category/transaction/budget, admin overview/users/transactions/audit/roles/settings).
- Responsive sweeps at 360/375/390/414 and 768/1024/1280/1440 across eight routes: no horizontal overflow. Backend files untouched.
