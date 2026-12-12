import {
  extractApiErrorDetail,
  getActiveLanguage,
  localizeSystemMessage,
} from "@/utils/systemMessages";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface ApiPaginationMeta {
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

/** Envelope returned by every Budgetly core API endpoint. */
export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
  meta?: ApiPaginationMeta | null;
}

/** The FastAPI backend serializes Decimal values as fixed-precision strings. */
type Numeric = number | string;

export const toNumber = (value: Numeric | null | undefined): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const formatVnd = (value: Numeric | null | undefined): string =>
  `${toNumber(value).toLocaleString("en-US")} ₫`;

// --- Entity types (mirror server/schemas) ---

export interface ApiTransaction {
  id: string;
  wallet_id: string;
  category_id: string | null;
  amount: Numeric;
  transaction_type: "INCOME" | "EXPENSE";
  transaction_date: string | null;
  description: string;
  input_method: "MANUAL" | "NLP" | "OCR";
  ai_confidence_score: number | null;
  created_at: string;
  wallet_name: string;
  category_name: string;
  category_icon: string;
  category_color: string;
}

export interface ApiWallet {
  id: string;
  user_id: string;
  name: string;
  balance: Numeric;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface ApiCategory {
  id: string;
  user_id: string | null;
  name: string;
  type: "INCOME" | "EXPENSE";
  icon: string | null;
  color: string | null;
  is_default: boolean;
  created_at: string;
}

export interface ApiBudget {
  id: string;
  user_id: string;
  category_id: string;
  amount_limit: Numeric;
  month_year: string;
  category_name: string;
  category_icon: string;
  category_color: string;
  spent_amount: Numeric;
  created_at: string;
}

export interface ApiCategoryBreakdownItem {
  name: string;
  amount: Numeric;
  percentage: number;
  color: string;
  icon: string;
}

export interface ApiAnalyticsSummary {
  total_balance: Numeric;
  monthly_income: Numeric;
  monthly_expense: Numeric;
  monthly_budget: Numeric;
  remaining_budget: Numeric;
  category_breakdown: ApiCategoryBreakdownItem[];
  income_category_breakdown?: ApiCategoryBreakdownItem[];
}

export interface ApiSmartInputResult {
  description: string;
  amount: Numeric;
  category: string;
  type: "INCOME" | "EXPENSE";
  suggested_wallet: string | null;
  confidence_score: number;
  source?: string;
  transaction_date?: string | null;
}

export interface ApiAnomaly {
  category: string;
  kind?: "category_spike" | "unusual_transaction" | string;
  current_total: number;
  average: number;
  z_score: number;
  transaction_description?: string | null;
  transaction_date?: string | null;
  message: string;
  message_vi?: string | null;
}

export interface ApiInsights {
  period_type?: "weekly" | "monthly" | string;
  month: string;
  months_analysed: number;
  week_start?: string | null;
  week_end?: string | null;
  previous_week_start?: string | null;
  previous_week_end?: string | null;
  current_week_total?: number;
  previous_week_total?: number;
  change_percentage?: number | null;
  transactions_analysed?: number;
  summary_vi?: string | null;
  summary_en?: string | null;
  source?: string;
  anomalies: ApiAnomaly[];
  generated_at: string;
}

export interface ApiOcrResult {
  merchant: string | null;
  date: string | null;
  total_amount: Numeric;
  confidence_score: number;
  items: string[];
  suggested_category: string;
  suggested_wallet?: string | null;
  raw_text?: string | null;
  source?: string;
}

export interface ApiForecast {
  forecast_total: Numeric;
  budget_limit: Numeric;
  is_at_risk: boolean;
  risk_percentage: number;
  message: string;
}

export interface ApiTimeseriesPoint {
  period: string; // "2026-12-01" for day buckets, "2026-12" for month buckets
  income: Numeric;
  expense: Numeric;
}

export interface ApiTimeseries {
  granularity: "day" | "month";
  from_date: string;
  to_date: string;
  points: ApiTimeseriesPoint[];
}

export interface ApiUserPreferences {
  nlp_enabled: boolean;
  alerts_enabled: boolean;
  ocr_auto_tag: boolean;
}

export interface UpdateUserPreferencesPayload {
  nlp_enabled?: boolean;
  alerts_enabled?: boolean;
  ocr_auto_tag?: boolean;
}

// --- Notification & Admin Portal entity types ---

export interface ApiNotification {
  id: string;
  title: string;
  message: string;
  audience: "ALL" | "ADMIN" | "USER" | string;
  target_user_id?: string | null;
  created_at: string;
  is_read: boolean;
}

export interface ApiAdminOverview {
  users_total: number;
  users_active: number;
  transactions_total: number;
  transactions_flagged: number;
  ocr_transactions: number;
  insights_total: number;
  database_dialect: string;
  generated_at: string;
}

export interface ApiAdminTransaction {
  id: string;
  user_email: string | null;
  wallet_name: string | null;
  category_name: string | null;
  amount: Numeric;
  type: "INCOME" | "EXPENSE" | string;
  transaction_date: string;
  input_method: string;
  is_flagged: boolean;
  flag_reason: string | null;
}

export interface ApiRoleMatrix {
  roles: string[];
  permissions: string[];
  matrix: Record<string, Record<string, boolean>>;
}

export interface ApiAdminNotification {
  id: string;
  title: string;
  message: string;
  audience: string;
  target_user_id?: string | null;
  created_at: string;
}

export interface ApiAuditLog {
  id: string;
  user_id: string | null;
  action: string;
  path: string;
  status_code: number;
  client_ip: string | null;
  created_at: string;
}

export interface ApiSystemSettings {
  settings: Record<string, string>;
}

export interface ApiSystemStatus {
  service: string;
  version: string;
  maintenance_mode: boolean;
}

export interface ApiAdminCategory {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE" | string;
  icon: string | null;
  color: string | null;
  is_default: boolean;
  usage_count: number;
  users_count: number;
  created_at: string;
}

export interface AdminCategoryPayload {
  name: string;
  type: "INCOME" | "EXPENSE";
  icon?: string;
  color?: string;
}

export interface ApiAdminBudget {
  id: string;
  user_id: string;
  user_name: string | null;
  user_email: string;
  user_role: string;
  category_id: string;
  category_name: string;
  category_icon: string | null;
  month_year: string;
  allocated_amount: Numeric;
  spent_amount: Numeric;
  percentage_used: number;
  status: "Normal" | "Warning" | "Exceeded" | string;
  created_at: string;
}

export interface ApiAdminBudgetTierLimits {
  free_tier_limit: number;
  premium_tier_limit: number;
}

export interface AdminBudgetQueryParams {
  month?: string;
  status?: "Normal" | "Warning" | "Exceeded";
  q?: string;
  page?: number;
  page_size?: number;
}

export type AdminReportDays = 7 | 30 | 90 | 365;

export interface ApiAdminReportMonthlyItem {
  month: string;
  users: number;
  volume: Numeric;
  transactions: number;
  ocr_scans: number;
}

export interface ApiAdminReportSummary {
  days: AdminReportDays | number;
  generated_at: string;
  users_total: number;
  users_active: number;
  users_free: number;
  users_premium: number;
  users_admin: number;
  premium_rate_pct: number;
  total_volume: Numeric;
  volume_growth_pct: number;
  transactions_count: number;
  transactions_growth_pct: number;
  ocr_scans: number;
  ocr_growth_pct: number;
  total_wallet_balance: Numeric;
  average_balance_per_user: Numeric;
  monthly_breakdown: ApiAdminReportMonthlyItem[];
}

// --- Request payloads ---

export interface WalletTransferPayload {
  from_wallet_id: string;
  to_wallet_id: string;
  amount: number;
}

export interface WalletTransferResult {
  from_wallet: { id: string; name: string; balance: string };
  to_wallet: { id: string; name: string; balance: string };
  amount: string;
}

export interface TransactionPayload {
  wallet_id: string;
  category_id?: string | null;
  amount: number;
  transaction_type: "INCOME" | "EXPENSE";
  description?: string;
  transaction_date?: string;
  input_method?: "MANUAL" | "NLP" | "OCR";
  ai_confidence_score?: number;
}

export interface TransactionUpdatePayload {
  wallet_id?: string;
  category_id?: string | null;
  amount?: number;
  transaction_type?: "INCOME" | "EXPENSE";
  description?: string;
  transaction_date?: string;
}

export interface WalletPayload {
  name: string;
  balance: number;
  currency?: string;
}

export interface CategoryPayload {
  name: string;
  type: "INCOME" | "EXPENSE";
  icon?: string;
  color?: string;
  is_default?: boolean;
}

export interface TransactionQueryParams {
  wallet_id?: string;
  category_id?: string;
  type?: "INCOME" | "EXPENSE";
  from_date?: string;
  to_date?: string;
  q?: string;
  page?: number;
  page_size?: number;
  limit?: number;
}

export interface AdminTransactionQueryParams {
  user_email?: string;
  flagged?: boolean;
  q?: string;
  page?: number;
  page_size?: number;
}

export interface BudgetPayload {
  category_id: string;
  amount_limit: number;
  month_year: string;
}

export interface ChangePasswordPayload {
  current_password?: string;
  new_password: string;
}

export interface ApiGoogleAuthConfig {
  enabled: boolean;
  id_token_enabled: boolean;
  client_id?: string | null;
}

export interface ApiGoogleAuthUrl {
  auth_url: string;
  state: string;
}

export interface ApiGoogleAuthResult {
  access_token?: string | null;
  token_type: string;
  user: {
    id: string;
    email: string;
    full_name?: string;
    role?: string;
    totp_enabled?: boolean;
    auth_provider?: string;
    avatar_url?: string | null;
    has_password?: boolean;
    google_linked?: boolean;
    created_at?: string;
  };
  requires_2fa?: boolean;
  two_factor_setup_required?: boolean;
  challenge_token?: string | null;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ApiForgotPasswordResult {
  email_sent: boolean;
  delivery_mode: string;
  expires_in_minutes: number;
}

export interface ResetPasswordPayload {
  token: string;
  new_password: string;
}

export interface ApiTwoFactorStatus {
  totp_enabled: boolean;
  two_factor_required: boolean;
}

export interface ApiTwoFactorSetup {
  secret: string;
  otpauth_uri: string;
  totp_enabled: boolean;
}

export interface ApiTwoFactorVerify {
  totp_enabled: boolean;
  access_token?: string | null;
  token_type: string;
  user?: {
    id: string;
    email: string;
    full_name?: string | null;
    role?: string;
    totp_enabled?: boolean;
    created_at: string;
  } | null;
}

export interface UpdateProfilePayload {
  full_name: string;
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url?: string | null;
  role: string;
  status: string;
  balance: number;
  wallets_count: number;
  transactions_count: number;
  joined_date: string;
  created_at: string;
}

export interface CreateAdminUserPayload {
  email: string;
  password: string;
  full_name?: string;
  role?: string;
}

export interface UpdateAdminUserPayload {
  full_name?: string;
  password?: string;
  role?: string;
}

// --- Core fetch wrapper ---

const TOKEN_KEY = "budgetly_auth_token";
const USER_KEY = "budgetly_auth_user";

function readToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

function navigateViaAppRouter(path: string, clearAuth = false): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("budgetly:navigate", {
      detail: { path, clearAuth },
    })
  );
}

function handleUnauthorized(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  if (!window.location.pathname.startsWith("/login")) {
    navigateViaAppRouter("/login", true);
  }
}

async function rawFetch(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  const token = readToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new Error(
      localizeSystemMessage(
        "Could not reach the Budgetly API. Is the backend server running?",
        getActiveLanguage()
      )
    );
  }

  if (response.status === 401) {
    handleUnauthorized();
    throw new Error(
      localizeSystemMessage(
        "Your session has expired. Please sign in again.",
        getActiveLanguage()
      )
    );
  }

  if (
    response.status === 503 &&
    typeof window !== "undefined" &&
    !path.startsWith("/system/status") &&
    !path.startsWith("/health")
  ) {
    const currentPath = window.location.pathname;
    if (
      !currentPath.startsWith("/maintenance") &&
      !currentPath.startsWith("/admin") &&
      !currentPath.startsWith("/login")
    ) {
      navigateViaAppRouter("/maintenance");
    }
  }

  if (!response.ok) {
    let message = `Request failed (HTTP ${response.status})`;
    try {
      const body = await response.json();
      const extracted = extractApiErrorDetail(body);
      if (extracted) message = extracted;
    } catch {
      // keep the default error message
    }
    throw new Error(localizeSystemMessage(message, getActiveLanguage()));
  }

  return response;
}

async function request<T>(path: string, init?: RequestInit): Promise<ApiEnvelope<T>> {
  const response = await rawFetch(path, init);
  return (await response.json()) as ApiEnvelope<T>;
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  // --- Analytics ---
  getSummary: () => request<ApiAnalyticsSummary>("/analytics/summary"),
  getTimeseries: (params: { granularity?: "day" | "month"; fromDate?: string; toDate?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.granularity) query.set("granularity", params.granularity);
    if (params.fromDate) query.set("from_date", params.fromDate);
    if (params.toDate) query.set("to_date", params.toDate);
    const suffix = query.toString();
    return request<ApiTimeseries>(`/analytics/timeseries${suffix ? `?${suffix}` : ""}`);
  },

  // --- Transactions ---
  getTransactions: (limitOrParams: number | TransactionQueryParams = 50) => {
    const params =
      typeof limitOrParams === "number" ? { limit: limitOrParams } : limitOrParams;
    const query = new URLSearchParams();
    if (params.wallet_id) query.set("wallet_id", params.wallet_id);
    if (params.category_id) query.set("category_id", params.category_id);
    if (params.type) query.set("type", params.type);
    if (params.from_date) query.set("from_date", params.from_date);
    if (params.to_date) query.set("to_date", params.to_date);
    if (params.q) query.set("q", params.q);
    if (params.page) query.set("page", String(params.page));
    if (params.page_size) {
      query.set("page_size", String(params.page_size));
    } else if (params.limit) {
      query.set("limit", String(params.limit));
    } else {
      query.set("limit", "50");
    }
    return request<ApiTransaction[]>(`/transactions?${query.toString()}`);
  },
  createTransaction: (payload: TransactionPayload) =>
    request<ApiTransaction>("/transactions", jsonInit("POST", payload)),
  updateTransaction: (id: string, payload: TransactionUpdatePayload) =>
    request<ApiTransaction>(`/transactions/${id}`, jsonInit("PUT", payload)),
  deleteTransaction: (id: string) =>
    request<{ deleted_id: string }>(`/transactions/${id}`, { method: "DELETE" }),

  // --- Wallets ---
  getWallets: () => request<ApiWallet[]>("/wallets"),
  createWallet: (payload: WalletPayload) => request<ApiWallet>("/wallets", jsonInit("POST", payload)),
  deleteWallet: (id: string) =>
    request<{ deleted_id: string }>(`/wallets/${id}`, { method: "DELETE" }),
  updateWallet: (id: string, payload: Partial<WalletPayload>) =>
    request<ApiWallet>(`/wallets/${id}`, jsonInit("PUT", payload)),
  transferWallet: (payload: WalletTransferPayload) =>
    request<WalletTransferResult>("/wallets/transfer", jsonInit("POST", payload)),

  // --- Categories ---
  getCategories: () => request<ApiCategory[]>("/categories"),
  createCategory: (payload: CategoryPayload) =>
    request<ApiCategory>("/categories", jsonInit("POST", payload)),
  updateCategory: (id: string, payload: Partial<CategoryPayload>) =>
    request<ApiCategory>(`/categories/${id}`, jsonInit("PUT", payload)),
  deleteCategory: (id: string) =>
    request<{ deleted_id: string }>(`/categories/${id}`, { method: "DELETE" }),

  // --- Budgets ---
  getBudgets: (month?: string) =>
    request<ApiBudget[]>(month ? `/budgets?month=${month}` : "/budgets"),
  saveBudget: (payload: BudgetPayload) => request<ApiBudget>("/budgets", jsonInit("POST", payload)),
  deleteBudget: (id: string) =>
    request<{ deleted_id: string }>(`/budgets/${id}`, { method: "DELETE" }),

  // --- AI services ---
  smartInput: (rawText: string) =>
    request<ApiSmartInputResult>("/ai/smart-input", jsonInit("POST", { raw_text: rawText })),
  scanReceipt: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ApiOcrResult>("/ai/scan-receipt", { method: "POST", body: form });
  },
  getForecast: () => request<ApiForecast>("/ai/forecast"),
  getInsights: async (): Promise<ApiEnvelope<ApiInsights>> => {
    const now = new Date();
    const formatYmd = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;

    const localDate = formatYmd(now);
    const res = await request<ApiInsights>(
      `/ai/insights?anchor_date=${encodeURIComponent(localDate)}`
    );

    const data = res.data;
    if (data && data.week_start && data.week_end && data.summary_vi !== undefined) {
      return res;
    }

    // Backwards-compatible weekly aggregation fallback when the Core API deployment
    // has not yet picked up the weekly insights schema fields.
    const dayOffset = (now.getDay() + 6) % 7; // Monday = 0
    const curStartDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOffset);
    const curEndDate = new Date(curStartDate.getFullYear(), curStartDate.getMonth(), curStartDate.getDate() + 6);
    const prevStartDate = new Date(curStartDate.getFullYear(), curStartDate.getMonth(), curStartDate.getDate() - 7);
    const prevEndDate = new Date(curStartDate.getFullYear(), curStartDate.getMonth(), curStartDate.getDate() - 1);

    const curStart = formatYmd(curStartDate);
    const curEnd = formatYmd(curEndDate);
    const prevStart = formatYmd(prevStartDate);
    const prevEnd = formatYmd(prevEndDate);

    try {
      const txRes = await api.getTransactions({
        type: "EXPENSE",
        from_date: prevStart,
        to_date: curEnd,
        page_size: 200,
      });

      let curTotal = 0;
      let prevTotal = 0;
      let curCount = 0;
      const curByCat: Record<string, number> = {};
      const prevByCat: Record<string, number> = {};
      const curTxList: Array<{ desc: string; amount: number; category: string; date: string }> = [];

      for (const tx of txRes.data || []) {
        const dStr = (tx.transaction_date || "").slice(0, 10);
        const amt = toNumber(tx.amount);
        const cat = tx.category_name || "Miscellaneous";
        if (dStr >= curStart && dStr <= curEnd) {
          curTotal += amt;
          curCount += 1;
          curByCat[cat] = (curByCat[cat] || 0) + amt;
          curTxList.push({ desc: tx.description || cat, amount: amt, category: cat, date: dStr });
        } else if (dStr >= prevStart && dStr <= prevEnd) {
          prevTotal += amt;
          prevByCat[cat] = (prevByCat[cat] || 0) + amt;
        }
      }

      const changePct =
        prevTotal > 0 ? Math.round(((curTotal - prevTotal) / prevTotal) * 1000) / 10 : null;

      let summaryVi: string;
      let summaryEn: string;
      if (prevTotal > 0) {
        const pctVal = Math.abs(((curTotal - prevTotal) / prevTotal) * 100).toFixed(1);
        const dirVi = curTotal >= prevTotal ? "tăng" : "giảm";
        const dirEn = curTotal >= prevTotal ? "up" : "down";
        summaryVi = `Tổng chi tuần này là ${Math.round(curTotal).toLocaleString("vi-VN")} ₫, ${dirVi} ${pctVal}% so với tuần trước (${Math.round(prevTotal).toLocaleString("vi-VN")} ₫).`;
        summaryEn = `Total spending this week is ${Math.round(curTotal).toLocaleString("en-US")} VND, ${dirEn} ${pctVal}% compared to last week (${Math.round(prevTotal).toLocaleString("en-US")} VND).`;
      } else if (curTotal > 0) {
        summaryVi = `Tổng chi tuần này là ${Math.round(curTotal).toLocaleString("vi-VN")} ₫ (tuần trước chưa ghi nhận chi tiêu).`;
        summaryEn = `Total spending this week is ${Math.round(curTotal).toLocaleString("en-US")} VND (no expenses recorded last week).`;
      } else {
        summaryVi = "Chưa ghi nhận khoản chi tiêu nào trong tuần này.";
        summaryEn = "No expenses recorded so far this week.";
      }

      const fallbackAnomalies: ApiAnomaly[] = [...(data?.anomalies ?? [])];
      if (fallbackAnomalies.length === 0) {
        for (const [cat, val] of Object.entries(curByCat)) {
          const prevVal = prevByCat[cat] || 0;
          if (prevVal > 0 && val >= prevVal * 1.5 && val - prevVal >= 100_000) {
            const pct = Math.round(((val - prevVal) / prevVal) * 100);
            fallbackAnomalies.push({
              category: cat,
              kind: "category_spike",
              current_total: Math.round(val),
              average: Math.round(prevVal),
              z_score: 2.0,
              message: `${cat} spending reached ${Math.round(val).toLocaleString("en-US")} VND this week, up ${pct}% vs last week.`,
              message_vi: `Chi tiêu ${cat} tuần này đạt ${Math.round(val).toLocaleString("vi-VN")} ₫, tăng ${pct}% so với tuần trước (${Math.round(prevVal).toLocaleString("vi-VN")} ₫).`,
            });
          } else if (prevVal === 0 && val >= 500_000) {
            fallbackAnomalies.push({
              category: cat,
              kind: "category_spike",
              current_total: Math.round(val),
              average: 0,
              z_score: 2.0,
              message: `${cat} surged to ${Math.round(val).toLocaleString("en-US")} VND this week (0 VND last week).`,
              message_vi: `Phát sinh khoản chi ${cat} đột biến ${Math.round(val).toLocaleString("vi-VN")} ₫ trong tuần này (tuần trước không chi).`,
            });
          }
        }

        if (curTxList.length >= 3) {
          const sortedAmounts = curTxList
            .map((t) => t.amount)
            .filter((a) => a > 0)
            .sort((a, b) => a - b);
          const mid = Math.floor(sortedAmounts.length / 2);
          const medianTx =
            sortedAmounts.length % 2 !== 0
              ? sortedAmounts[mid]
              : (sortedAmounts[mid - 1] + sortedAmounts[mid]) / 2;
          const threshold = Math.max(250_000, medianTx * 2.5);
          for (const tx of curTxList.sort((a, b) => b.amount - a.amount)) {
            if (tx.amount >= threshold) {
              const ratio = (tx.amount / Math.max(medianTx, 1)).toFixed(1);
              fallbackAnomalies.push({
                category: tx.category,
                kind: "unusual_transaction",
                current_total: Math.round(tx.amount),
                average: Math.round(medianTx),
                z_score: Number(ratio),
                transaction_description: tx.desc,
                transaction_date: tx.date,
                message: `Unusual transaction "${tx.desc}" (${Math.round(tx.amount).toLocaleString("en-US")} VND) is ${ratio}x your typical weekly transaction.`,
                message_vi: `Giao dịch bất thường "${tx.desc}" (${Math.round(tx.amount).toLocaleString("vi-VN")} ₫) gấp ${ratio} lần mức chi trung vị trong tuần.`,
              });
              if (fallbackAnomalies.length >= 5) break;
            }
          }
        }
      }

      return {
        ...res,
        data: {
          ...data,
          period_type: "weekly",
          week_start: curStart,
          week_end: curEnd,
          previous_week_start: prevStart,
          previous_week_end: prevEnd,
          current_week_total: Math.round(curTotal),
          previous_week_total: Math.round(prevTotal),
          change_percentage: changePct,
          transactions_analysed: curCount,
          summary_vi: data?.summary_vi || summaryVi,
          summary_en: data?.summary_en || summaryEn,
          anomalies: fallbackAnomalies,
        },
      };
    } catch {
      return res;
    }
  },

  // --- Auth & User Profile ---
  getGoogleAuthConfig: () => request<ApiGoogleAuthConfig>("/auth/google/config"),
  getGoogleAuthUrl: (redirectUri: string) =>
    request<ApiGoogleAuthUrl>(
      `/auth/google/url?redirect_uri=${encodeURIComponent(redirectUri)}`
    ),
  googleAuthCallback: (payload: { code: string; state: string; redirect_uri: string }) =>
    request<ApiGoogleAuthResult>("/auth/google/callback", jsonInit("POST", payload)),
  googleIdTokenAuth: (idToken: string) =>
    request<ApiGoogleAuthResult>("/auth/google", jsonInit("POST", { id_token: idToken })),
  changePassword: (payload: ChangePasswordPayload) =>
    request<{ user_id: string }>("/auth/change-password", jsonInit("POST", payload)),
  forgotPassword: (payload: ForgotPasswordPayload) =>
    request<ApiForgotPasswordResult>("/auth/forgot-password", jsonInit("POST", payload)),
  resetPassword: (payload: ResetPasswordPayload) =>
    request<{ user_id: string }>("/auth/reset-password", jsonInit("POST", payload)),
  getTwoFactorStatus: () => request<ApiTwoFactorStatus>("/auth/2fa/status"),
  setupTwoFactor: (challengeToken?: string) =>
    request<ApiTwoFactorSetup>(
      "/auth/2fa/setup",
      jsonInit("POST", challengeToken ? { challenge_token: challengeToken } : {})
    ),
  verifyTwoFactor: (payload: { code: string; challenge_token?: string }) =>
    request<ApiTwoFactorVerify>("/auth/2fa/verify", jsonInit("POST", payload)),
  disableTwoFactor: (code: string) =>
    request<{ totp_enabled: boolean }>("/auth/2fa/disable", jsonInit("POST", { code })),
  updateProfile: (payload: UpdateProfilePayload) =>
    request<{ id: string; email: string; full_name: string; created_at: string }>("/auth/profile", jsonInit("PUT", payload)),
  getPreferences: () => request<ApiUserPreferences>("/auth/preferences"),
  updatePreferences: (payload: UpdateUserPreferencesPayload) =>
    request<ApiUserPreferences>("/auth/preferences", jsonInit("PUT", payload)),

  // --- User Notifications ---
  getNotifications: (limit = 50) =>
    request<ApiNotification[]>(`/notifications?limit=${limit}`),
  getUnreadNotificationsCount: () =>
    request<{ unread: number }>("/notifications/unread-count"),
  markNotificationRead: (id: string) =>
    request<{ notification_id: string; is_read: boolean }>(`/notifications/${id}/read`, {
      method: "POST",
    }),

  // --- Admin User Management ---
  getAdminUsers: () => request<AdminUser[]>("/users"),
  createAdminUser: (payload: CreateAdminUserPayload) =>
    request<AdminUser>("/users", jsonInit("POST", payload)),
  updateAdminUser: (id: string, payload: UpdateAdminUserPayload) =>
    request<AdminUser>(`/users/${id}`, jsonInit("PUT", payload)),
  deleteAdminUser: (id: string) =>
    request<{ deleted_id: string }>(`/users/${id}`, { method: "DELETE" }),
  updateAdminUserStatus: (id: string, is_active: boolean) =>
    request<{ user_id: string; is_active: boolean }>(
      `/admin/users/${id}/status`,
      jsonInit("PATCH", { is_active })
    ),
  updateAdminUserRole: (id: string, role: string) =>
    request<{ user_id: string; role: string }>(
      `/admin/users/${id}/role`,
      jsonInit("PATCH", { role })
    ),

  // --- Admin Governance & Monitoring ---
  getAdminOverview: () => request<ApiAdminOverview>("/admin/overview"),
  getAdminTransactions: (params: AdminTransactionQueryParams = {}) => {
    const query = new URLSearchParams();
    if (params.user_email) query.set("user_email", params.user_email);
    if (params.flagged !== undefined) query.set("flagged", String(params.flagged));
    if (params.q) query.set("q", params.q);
    if (params.page) query.set("page", String(params.page));
    if (params.page_size) query.set("page_size", String(params.page_size));
    const suffix = query.toString();
    return request<ApiAdminTransaction[]>(`/admin/transactions${suffix ? `?${suffix}` : ""}`);
  },
  exportAdminTransactionsCsv: async (
    params: Omit<AdminTransactionQueryParams, "page" | "page_size"> = {}
  ): Promise<Blob> => {
    const query = new URLSearchParams();
    if (params.user_email) query.set("user_email", params.user_email);
    if (params.flagged !== undefined) query.set("flagged", String(params.flagged));
    if (params.q) query.set("q", params.q);
    const suffix = query.toString();
    const res = await rawFetch(`/admin/transactions/export${suffix ? `?${suffix}` : ""}`);
    return res.blob();
  },
  flagAdminTransaction: (id: string, payload: { is_flagged: boolean; flag_reason?: string }) =>
    request<ApiAdminTransaction>(
      `/admin/transactions/${id}/flag`,
      jsonInit("PATCH", payload)
    ),
  getAdminRoles: () => request<ApiRoleMatrix>("/admin/roles"),
  updateAdminRoles: (matrix: Record<string, Record<string, boolean>>) =>
    request<ApiRoleMatrix>("/admin/roles", jsonInit("PUT", { matrix })),
  getAdminNotifications: (page = 1, page_size = 50) =>
    request<ApiAdminNotification[]>(
      `/admin/notifications?page=${page}&page_size=${page_size}`
    ),
  createAdminNotification: (payload: { title: string; message: string; audience: "ALL" | "ADMIN" }) =>
    request<ApiAdminNotification>("/admin/notifications", jsonInit("POST", payload)),
  getAdminAuditLogs: (params: { path?: string; page?: number; page_size?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.path) query.set("path", params.path);
    if (params.page) query.set("page", String(params.page));
    if (params.page_size) query.set("page_size", String(params.page_size));
    const suffix = query.toString();
    return request<ApiAuditLog[]>(`/admin/audit-logs${suffix ? `?${suffix}` : ""}`);
  },
  getAdminSettings: () => request<ApiSystemSettings>("/admin/settings"),
  updateAdminSettings: (settings: Record<string, string | boolean | number>) =>
    request<ApiSystemSettings>("/admin/settings", jsonInit("PUT", { settings })),
  getAdminCategories: (params: { q?: string; type?: "INCOME" | "EXPENSE" } = {}) => {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.type) query.set("type", params.type);
    const suffix = query.toString();
    return request<ApiAdminCategory[]>(`/admin/categories${suffix ? `?${suffix}` : ""}`);
  },
  createAdminCategory: (payload: AdminCategoryPayload) =>
    request<ApiAdminCategory>("/admin/categories", jsonInit("POST", payload)),
  updateAdminCategory: (id: string, payload: Partial<AdminCategoryPayload>) =>
    request<ApiAdminCategory>(`/admin/categories/${id}`, jsonInit("PUT", payload)),
  deleteAdminCategory: (id: string) =>
    request<{ deleted_id: string; deleted_count: number }>(`/admin/categories/${id}`, {
      method: "DELETE",
    }),
  getAdminBudgets: (params: AdminBudgetQueryParams = {}) => {
    const query = new URLSearchParams();
    if (params.month) query.set("month", params.month);
    if (params.status) query.set("status", params.status);
    if (params.q) query.set("q", params.q);
    if (params.page) query.set("page", String(params.page));
    if (params.page_size) query.set("page_size", String(params.page_size));
    const suffix = query.toString();
    return request<ApiAdminBudget[]>(`/admin/budgets${suffix ? `?${suffix}` : ""}`);
  },
  getAdminBudgetTierLimits: () => request<ApiAdminBudgetTierLimits>("/admin/budgets/tier-limits"),
  updateAdminBudgetTierLimits: (payload: ApiAdminBudgetTierLimits) =>
    request<ApiAdminBudgetTierLimits>("/admin/budgets/tier-limits", jsonInit("PUT", payload)),
  sendAdminBudgetNudge: (
    budgetId: string,
    payload: { title?: string; message?: string } = {}
  ) => request<ApiAdminNotification>(`/admin/budgets/${budgetId}/nudge`, jsonInit("POST", payload)),
  getAdminReports: (days: AdminReportDays = 30) =>
    request<ApiAdminReportSummary>(`/admin/reports?days=${days}`),
  exportAdminReport: async (
    days: AdminReportDays = 30,
    format: "pdf" | "excel" | "csv" = "excel"
  ): Promise<Blob> => {
    const res = await rawFetch(`/admin/reports/export?days=${days}&format=${format}`);
    return res.blob();
  },
  getSystemStatus: () => request<ApiSystemStatus>("/system/status"),
};

// --- UI view models ---

export interface UiTransaction {
  id: string;
  wallet_id: string;
  category_id: string | null;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  wallet: string;
  date: string;
}

export const mapApiTransaction = (tx: ApiTransaction): UiTransaction => ({
  id: tx.id,
  wallet_id: tx.wallet_id,
  category_id: tx.category_id,
  description: tx.description || "Untitled transaction",
  amount: toNumber(tx.amount),
  type: tx.transaction_type === "INCOME" ? "income" : "expense",
  category: tx.category_name || "Miscellaneous",
  wallet: tx.wallet_name || "Wallet",
  date: (tx.transaction_date || tx.created_at || "").slice(0, 10),
});

export const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message) {
    return localizeSystemMessage(error.message, getActiveLanguage()) || fallback;
  }
  return fallback;
};
