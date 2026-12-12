import type { Language } from "@/context/LanguageContext";

const LANGUAGE_STORAGE_KEY = "budgetly_language";

/** Read the currently selected UI language safely on client or SSR. */
export function getActiveLanguage(): Language {
  if (typeof window === "undefined") return "vi";
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

interface BilingualEntry {
  vi: string;
  en: string;
}

/** Exact mapping for known backend API & client system messages (keyed lowercased). */
const EXACT_MESSAGES: Record<string, BilingualEntry> = {
  // Authentication & 2FA
  "incorrect email or password. please try again.": {
    vi: "Email hoặc mật khẩu không chính xác. Vui lòng thử lại.",
    en: "Incorrect email or password. Please try again.",
  },
  "email hoặc mật khẩu không chính xác": {
    vi: "Email hoặc mật khẩu không chính xác.",
    en: "Incorrect email or password.",
  },
  "this email address is already in use. try another one or sign in.": {
    vi: "Địa chỉ email này đã được sử dụng. Vui lòng dùng email khác hoặc đăng nhập.",
    en: "This email address is already in use. Try another one or sign in.",
  },
  "an account with this email address already exists in the database.": {
    vi: "Tài khoản với địa chỉ email này đã tồn tại trên hệ thống.",
    en: "An account with this email address already exists.",
  },
  "account created successfully. welcome to budgetly!": {
    vi: "Tạo tài khoản thành công. Chào mừng bạn đến với Budgetly!",
    en: "Account created successfully. Welcome to Budgetly!",
  },
  "signed in successfully.": {
    vi: "Đăng nhập thành công.",
    en: "Signed in successfully.",
  },
  "signed in successfully": {
    vi: "Đăng nhập thành công.",
    en: "Signed in successfully.",
  },
  "signed in with google successfully.": {
    vi: "Đăng nhập bằng Google thành công.",
    en: "Signed in with Google successfully.",
  },
  "google sign-in is not configured on the server. please set google_client_id and google_client_secret.": {
    vi: "Đăng nhập Google chưa được cấu hình trên máy chủ (thiếu GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).",
    en: "Google Sign-In is not configured on the server. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
  },
  "google sign-in is not configured on the server. please set google_client_id.": {
    vi: "Đăng nhập Google chưa được cấu hình trên máy chủ (thiếu GOOGLE_CLIENT_ID).",
    en: "Google Sign-In is not configured on the server. Please set GOOGLE_CLIENT_ID.",
  },
  "invalid or expired google login state. please try again.": {
    vi: "Phiên xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
    en: "Invalid or expired Google login state. Please try again.",
  },
  "google login redirect uri mismatch. please try again.": {
    vi: "Đường dẫn chuyển hướng Google OAuth không khớp. Vui lòng thử lại.",
    en: "Google login redirect URI mismatch. Please try again.",
  },
  "google authorization failed or expired. please try signing in again.": {
    vi: "Xác thực Google thất bại hoặc đã hết hạn. Vui lòng đăng nhập lại.",
    en: "Google authorization failed or expired. Please try signing in again.",
  },
  "your google email address must be verified before signing in": {
    vi: "Email Google của bạn cần được xác minh trước khi đăng nhập.",
    en: "Your Google email address must be verified before signing in.",
  },
  "unable to reach google authentication servers. please try again.": {
    vi: "Không thể kết nối đến máy chủ xác thực Google. Vui lòng thử lại.",
    en: "Unable to reach Google authentication servers. Please try again.",
  },
  "google sign-in failed. please try again.": {
    vi: "Đăng nhập bằng Google thất bại. Vui lòng thử lại.",
    en: "Google sign-in failed. Please try again.",
  },
  "sign in failed": {
    vi: "Đăng nhập thất bại. Vui lòng thử lại.",
    en: "Sign in failed. Please try again.",
  },
  "sign up failed": {
    vi: "Đăng ký thất bại. Vui lòng thử lại.",
    en: "Sign up failed. Please try again.",
  },
  "two-factor authentication required": {
    vi: "Yêu cầu xác thực hai yếu tố (2FA).",
    en: "Two-factor authentication required.",
  },
  "two-factor authentication code required.": {
    vi: "Vui lòng nhập mã xác thực hai yếu tố (2FA).",
    en: "Two-factor authentication code required.",
  },
  "two-factor authentication enrollment required.": {
    vi: "Tài khoản cần thiết lập xác thực hai yếu tố (2FA).",
    en: "Two-factor authentication enrollment required.",
  },
  "invalid or expired two-factor authentication code": {
    vi: "Mã xác thực 2FA không hợp lệ hoặc đã hết hạn.",
    en: "Invalid or expired two-factor authentication code.",
  },
  "invalid or expired two-factor authentication code.": {
    vi: "Mã xác thực 2FA không hợp lệ hoặc đã hết hạn.",
    en: "Invalid or expired two-factor authentication code.",
  },
  "invalid otp code": {
    vi: "Mã OTP không hợp lệ.",
    en: "Invalid OTP code.",
  },
  "two-factor verification passed": {
    vi: "Xác thực hai yếu tố thành công.",
    en: "Two-factor verification passed.",
  },
  "two-factor authentication verified successfully.": {
    vi: "Xác thực hai yếu tố (2FA) thành công.",
    en: "Two-factor authentication verified successfully.",
  },
  "two-factor authentication is already enabled on this account.": {
    vi: "Xác thực hai yếu tố (2FA) đã được bật trên tài khoản này.",
    en: "Two-factor authentication is already enabled on this account.",
  },
  "two-factor authentication has not been set up yet.": {
    vi: "Xác thực hai yếu tố (2FA) chưa được thiết lập.",
    en: "Two-factor authentication has not been set up yet.",
  },
  "two-factor authentication is already disabled.": {
    vi: "Xác thực hai yếu tố (2FA) hiện đã được tắt.",
    en: "Two-factor authentication is already disabled.",
  },
  "two-factor authentication has been disabled.": {
    vi: "Đã tắt xác thực hai yếu tố (2FA).",
    en: "Two-factor authentication has been disabled.",
  },
  "administrators cannot disable 2fa while global two_factor_required policy is active.": {
    vi: "Quản trị viên không thể tắt 2FA khi chính sách bắt buộc 2FA toàn hệ thống đang bật.",
    en: "Administrators cannot disable 2FA while the global 2FA policy is active.",
  },
  "authentication required to access this resource": {
    vi: "Vui lòng đăng nhập để truy cập tính năng này.",
    en: "Authentication required to access this resource.",
  },
  "authentication or 2fa challenge token required": {
    vi: "Yêu cầu phiên đăng nhập hoặc mã xác thực 2FA hợp lệ.",
    en: "Authentication or 2FA challenge token required.",
  },
  "session expired or invalid. please sign in again.": {
    vi: "Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.",
    en: "Session expired or invalid. Please sign in again.",
  },
  "your session has expired. please sign in again.": {
    vi: "Phiên đăng nhập của bạn đã hết hạn. Vui lòng đăng nhập lại.",
    en: "Your session has expired. Please sign in again.",
  },
  "token does not contain a valid user identity": {
    vi: "Phiên đăng nhập không chứa thông tin tài khoản hợp lệ.",
    en: "Token does not contain a valid user identity.",
  },
  "invalid user id format in token": {
    vi: "Định dạng mã người dùng trong phiên đăng nhập không hợp lệ.",
    en: "Invalid user ID format in token.",
  },
  "invalid token subject": {
    vi: "Thông tin phiên xác thực không hợp lệ.",
    en: "Invalid token subject.",
  },
  "user no longer exists": {
    vi: "Tài khoản không còn tồn tại trên hệ thống.",
    en: "User no longer exists.",
  },
  "this account has been disabled by an administrator": {
    vi: "Tài khoản này đã bị vô hiệu hóa bởi quản trị viên.",
    en: "This account has been disabled by an administrator.",
  },
  "access denied. this action requires system administrator privileges.": {
    vi: "Từ chối truy cập. Thao tác này yêu cầu quyền Quản trị viên hệ thống.",
    en: "Access denied. This action requires System Administrator privileges.",
  },

  // Profile & Password
  "full name cannot be empty": {
    vi: "Họ và tên không được để trống.",
    en: "Full name cannot be empty.",
  },
  "profile updated successfully.": {
    vi: "Cập nhật hồ sơ thành công.",
    en: "Profile updated successfully.",
  },
  "the current password is incorrect. please try again.": {
    vi: "Mật khẩu hiện tại không chính xác. Vui lòng thử lại.",
    en: "The current password is incorrect. Please try again.",
  },
  "the new password must be different from the current one.": {
    vi: "Mật khẩu mới phải khác với mật khẩu hiện tại.",
    en: "The new password must be different from the current one.",
  },
  "password changed successfully. your new password is now active.": {
    vi: "Đổi mật khẩu thành công. Mật khẩu mới đã có hiệu lực.",
    en: "Password changed successfully. Your new password is now active.",
  },
  "if an account with that email exists, password reset instructions have been sent.": {
    vi: "Nếu email tồn tại trên hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi.",
    en: "If an account with that email exists, password reset instructions have been sent.",
  },
  "invalid or expired password reset token": {
    vi: "Mã đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
    en: "Invalid or expired password reset token.",
  },
  "this password reset link has already been used or is no longer valid": {
    vi: "Liên kết đặt lại mật khẩu này đã được sử dụng hoặc không còn hiệu lực.",
    en: "This password reset link has already been used or is no longer valid.",
  },
  "password has been reset successfully. you can now sign in with your new password.": {
    vi: "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.",
    en: "Password has been reset successfully. You can now sign in with your new password.",
  },

  // Network & Generic responses
  "could not reach the budgetly api. is the backend server running?": {
    vi: "Không thể kết nối đến máy chủ Budgetly. Vui lòng kiểm tra kết nối mạng và thử lại.",
    en: "Could not reach the Budgetly server. Please check your connection and try again.",
  },
  "could not reach the server. please check your connection.": {
    vi: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng của bạn.",
    en: "Could not reach the server. Please check your connection.",
  },
  "invalid response from the server": {
    vi: "Phản hồi từ máy chủ không hợp lệ.",
    en: "Invalid response from the server.",
  },
  "invalid 2fa verification response from server": {
    vi: "Phản hồi xác thực 2FA từ máy chủ không hợp lệ.",
    en: "Invalid 2FA verification response from server.",
  },

  // Transactions, Wallets, Categories, Budgets, AI
  "transaction not found": {
    vi: "Không tìm thấy giao dịch.",
    en: "Transaction not found.",
  },
  "from_date must be on or before to_date": {
    vi: "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.",
    en: "Start date must be on or before end date.",
  },
  "selected wallet not found": {
    vi: "Không tìm thấy ví đã chọn.",
    en: "Selected wallet not found.",
  },
  "selected category not found": {
    vi: "Không tìm thấy danh mục đã chọn.",
    en: "Selected category not found.",
  },
  "amount must be greater than zero": {
    vi: "Số tiền phải lớn hơn 0.",
    en: "Amount must be greater than zero.",
  },
  "transaction_type must be income or expense": {
    vi: "Loại giao dịch phải là Thu nhập hoặc Chi tiêu.",
    en: "Transaction type must be INCOME or EXPENSE.",
  },
  "wallet not found": {
    vi: "Không tìm thấy ví tài chính.",
    en: "Wallet not found.",
  },
  "wallet name cannot be empty": {
    vi: "Tên ví không được để trống.",
    en: "Wallet name cannot be empty.",
  },
  "a wallet with this name already exists": {
    vi: "Đã tồn tại ví có tên này.",
    en: "A wallet with this name already exists.",
  },
  "source and destination wallets must be different": {
    vi: "Ví nguồn và ví đích phải khác nhau.",
    en: "Source and destination wallets must be different.",
  },
  "transfer amount must be greater than zero": {
    vi: "Số tiền chuyển phải lớn hơn 0.",
    en: "Transfer amount must be greater than zero.",
  },
  "transfer amount exceeds the source wallet balance": {
    vi: "Số tiền chuyển vượt quá số dư ví nguồn.",
    en: "Transfer amount exceeds the source wallet balance.",
  },
  "category not found": {
    vi: "Không tìm thấy danh mục.",
    en: "Category not found.",
  },
  "category name cannot be empty": {
    vi: "Tên danh mục không được để trống.",
    en: "Category name cannot be empty.",
  },
  "a category with this name already exists": {
    vi: "Đã tồn tại danh mục có tên này.",
    en: "A category with this name already exists.",
  },
  "category type must be income or expense": {
    vi: "Loại danh mục phải là Thu nhập hoặc Chi tiêu.",
    en: "Category type must be INCOME or EXPENSE.",
  },
  "budget not found": {
    vi: "Không tìm thấy ngân sách.",
    en: "Budget not found.",
  },
  "month must use the yyyy-mm format": {
    vi: "Tháng phải đúng định dạng YYYY-MM.",
    en: "Month must use the YYYY-MM format.",
  },
  "receipt scanning accepts image uploads only": {
    vi: "Quét hóa đơn chỉ hỗ trợ tải lên tệp hình ảnh.",
    en: "Receipt scanning accepts image uploads only.",
  },
  "receipt image is larger than 5 mb": {
    vi: "Ảnh hóa đơn vượt quá dung lượng tối đa 5 MB.",
    en: "Receipt image is larger than 5 MB.",
  },
  "could not extract receipt data from the image. please take a clearer photo or check ai configuration.": {
    vi: "Không thể trích xuất dữ liệu từ ảnh hóa đơn. Vui lòng chụp rõ hơn hoặc kiểm tra cấu hình AI.",
    en: "Could not extract receipt data from the image. Please take a clearer photo or check AI configuration.",
  },
  "notification not found": {
    vi: "Không tìm thấy thông báo.",
    en: "Notification not found.",
  },

  // Admin & RBAC
  "user not found": {
    vi: "Không tìm thấy người dùng.",
    en: "User not found.",
  },
  "invalid user id format": {
    vi: "Định dạng mã người dùng không hợp lệ.",
    en: "Invalid user ID format.",
  },
  "system administrator accounts (admin/demo) cannot be deleted.": {
    vi: "Không thể xóa tài khoản quản trị viên hệ thống.",
    en: "System administrator accounts cannot be deleted.",
  },
  "you cannot deactivate your own administrator account": {
    vi: "Bạn không thể tự vô hiệu hóa tài khoản quản trị của chính mình.",
    en: "You cannot deactivate your own administrator account.",
  },
  "you cannot remove your own administrator role": {
    vi: "Bạn không thể tự gỡ bỏ quyền quản trị của chính mình.",
    en: "You cannot remove your own administrator role.",
  },
  "at least one active administrator must remain": {
    vi: "Hệ thống phải giữ lại ít nhất một quản trị viên đang hoạt động.",
    en: "At least one active administrator must remain.",
  },
  "title and message cannot be empty": {
    vi: "Tiêu đề và nội dung không được để trống.",
    en: "Title and message cannot be empty.",
  },
  "invalid target_user_id": {
    vi: "Mã người nhận không hợp lệ.",
    en: "Invalid target user ID.",
  },
  "target user not found": {
    vi: "Không tìm thấy người dùng nhận thông báo.",
    en: "Target user not found.",
  },
  "system category not found": {
    vi: "Không tìm thấy danh mục hệ thống.",
    en: "System category not found.",
  },
  "a system category with this name already exists": {
    vi: "Đã tồn tại danh mục hệ thống với tên này.",
    en: "A system category with this name already exists.",
  },
  "settings must be an object": {
    vi: "Dữ liệu cấu hình không hợp lệ.",
    en: "Settings payload must be an object.",
  },
  "field required": {
    vi: "Vui lòng điền đầy đủ thông tin bắt buộc.",
    en: "Please fill in all required fields.",
  },
};

/** Translate dynamic / parameterized backend or validation messages. */
function translateDynamicMessage(message: string, language: Language): string | null {
  const httpMatch = message.match(/^Request failed \(HTTP (\d+)\)$/i);
  if (httpMatch) {
    return language === "vi"
      ? `Yêu cầu thất bại (mã lỗi HTTP ${httpMatch[1]}).`
      : `Request failed (HTTP ${httpMatch[1]}).`;
  }

  const catTxMatch = message.match(
    /^Category is used by (\d+) transaction\(s\); reassign them first$/i
  );
  if (catTxMatch) {
    return language === "vi"
      ? `Danh mục đang được dùng bởi ${catTxMatch[1]} giao dịch; vui lòng chuyển sang danh mục khác trước.`
      : message;
  }

  const catBudgetMatch = message.match(
    /^Category is used by (\d+) budget\(s\); remove them first$/i
  );
  if (catBudgetMatch) {
    return language === "vi"
      ? `Danh mục đang được dùng bởi ${catBudgetMatch[1]} ngân sách; vui lòng xóa ngân sách đó trước.`
      : message;
  }

  const monthRangeMatch = message.match(
    /^month must be between (\d+)-01 and (\d+)-12$/i
  );
  if (monthRangeMatch) {
    return language === "vi"
      ? `Tháng phải nằm trong khoảng từ ${monthRangeMatch[1]}-01 đến ${monthRangeMatch[2]}-12.`
      : message;
  }

  if (/value is not a valid email address/i.test(message)) {
    return language === "vi"
      ? "Địa chỉ email không đúng định dạng."
      : "Please enter a valid email address.";
  }

  const minLenMatch = message.match(/String should have at least (\d+) characters/i);
  if (minLenMatch) {
    return language === "vi"
      ? `Giá trị phải có ít nhất ${minLenMatch[1]} ký tự.`
      : `Value must have at least ${minLenMatch[1]} characters.`;
  }

  const maxLenMatch = message.match(/String should have at most (\d+) characters/i);
  if (maxLenMatch) {
    return language === "vi"
      ? `Giá trị không được vượt quá ${maxLenMatch[1]} ký tự.`
      : `Value must not exceed ${maxLenMatch[1]} characters.`;
  }

  if (/Input should be greater than 0/i.test(message)) {
    return language === "vi"
      ? "Giá trị phải lớn hơn 0."
      : "Value must be greater than 0.";
  }

  return null;
}

/** Localize a backend/system error or status message according to active UI language. */
export function localizeSystemMessage(
  rawMessage: string | null | undefined,
  language: Language = getActiveLanguage()
): string {
  const trimmed = (rawMessage ?? "").trim();
  if (!trimmed) return "";

  const exact = EXACT_MESSAGES[trimmed.toLowerCase()];
  if (exact) {
    return exact[language];
  }

  const dynamic = translateDynamicMessage(trimmed, language);
  if (dynamic) {
    return dynamic;
  }

  return trimmed;
}

/** Extract a human-readable string from FastAPI error JSON (string detail or 422 validation list). */
export function extractApiErrorDetail(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;

  if (typeof record.detail === "string" && record.detail.trim()) {
    return record.detail.trim();
  }

  if (Array.isArray(record.detail) && record.detail.length > 0) {
    const first = record.detail[0];
    if (typeof first === "string" && first.trim()) {
      return first.trim();
    }
    if (first && typeof first === "object") {
      const item = first as Record<string, unknown>;
      if (typeof item.msg === "string" && item.msg.trim()) {
        return item.msg.trim();
      }
    }
  }

  if (typeof record.message === "string" && record.message.trim()) {
    return record.message.trim();
  }

  return null;
}
