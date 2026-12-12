"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { api, ApiGoogleAuthResult, getErrorMessage } from "@/services/api";
import { extractApiErrorDetail, localizeSystemMessage } from "@/utils/systemMessages";

export interface User {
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
}

export interface LoginResult {
  success: boolean;
  message?: string;
  requires2FA?: boolean;
  twoFactorSetupRequired?: boolean;
  challengeToken?: string;
}

export const ADMIN_EMAILS = ["demo@budgetly.app", "admin@budgetly.app"];

export function isAdminUser(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase().trim());
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  loginWithGoogleCallback: (
    code: string,
    state: string,
    redirectUri: string
  ) => Promise<LoginResult>;
  loginWithGoogleIdToken: (idToken: string) => Promise<LoginResult>;
  completeTwoFactorLogin: (code: string, challengeToken: string) => Promise<{ success: boolean; message?: string }>;
  register: (email: string, password: string, fullName?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// URL of the FastAPI Core Server. Accepts NEXT_PUBLIC_API_URL with or without the /api/v1 suffix.
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000")
  .replace(/\/+$/, "")
  .replace(/\/api\/v1$/, "");

const STORAGE_TOKEN_KEY = "budgetly_auth_token";
const STORAGE_USER_KEY = "budgetly_auth_user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const router = useRouter();

  // Restore the user session when the app starts (F5, opening a new tab)
  const initializeAuth = useCallback(async () => {
    try {
      if (typeof window === "undefined") {
        setIsLoading(false);
        return;
      }

      const storedToken = localStorage.getItem(STORAGE_TOKEN_KEY);
      const storedUser = localStorage.getItem(STORAGE_USER_KEY);

      if (!storedToken) {
        setIsLoading(false);
        return;
      }

      // Temporarily load the cached user so the UI stays smooth and does not flicker
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch {
          // ignore parse error
        }
      }
      setToken(storedToken);

      // Call the server to validate the token
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${storedToken}`,
          "Content-Type": "application/json",
        },
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setUser(json.data);
          localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(json.data));
        }
      } else if (res.status === 401) {
        // Token has expired or is invalid -> clear the session
        localStorage.removeItem(STORAGE_TOKEN_KEY);
        localStorage.removeItem(STORAGE_USER_KEY);
        setUser(null);
        setToken(null);
      }
    } catch (err) {
      console.warn("Could not validate the session with the server (offline mode):", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Deferred: initializeAuth() sets state synchronously before its first
    // await, which react-hooks/set-state-in-effect flags inside an effect body.
    void Promise.resolve().then(() => initializeAuth());
  }, [initializeAuth]);

  useEffect(() => {
    const handleApiNavigate = (event: Event) => {
      const detail = (event as CustomEvent<{ path?: string; clearAuth?: boolean }>).detail;
      if (detail?.clearAuth) {
        setUser(null);
        setToken(null);
      }
      if (detail?.path) {
        router.replace(detail.path);
      }
    };
    window.addEventListener("budgetly:navigate", handleApiNavigate);
    return () => window.removeEventListener("budgetly:navigate", handleApiNavigate);
  }, [router]);

  // Sign in
  const login = async (email: string, password: string): Promise<LoginResult> => {
    try {
      setIsLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();

      if (!res.ok) {
        const rawError = extractApiErrorDetail(data) || "Sign in failed";
        return { success: false, message: localizeSystemMessage(rawError, language) };
      }

      if (data.data?.requires_2fa) {
        return {
          success: false,
          requires2FA: true,
          twoFactorSetupRequired: Boolean(data.data.two_factor_setup_required),
          challengeToken: data.data.challenge_token || undefined,
          message: localizeSystemMessage(
            data.message || "Two-factor authentication required",
            language
          ),
        };
      }

      if (data.data?.access_token) {
        const accessToken = data.data.access_token;
        const userData = data.data.user;

        localStorage.setItem(STORAGE_TOKEN_KEY, accessToken);
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(userData));

        setToken(accessToken);
        setUser(userData);

        return {
          success: true,
          message: localizeSystemMessage(data.message || "Signed in successfully", language),
        };
      }

      return {
        success: false,
        message: localizeSystemMessage("Invalid response from the server", language),
      };
    } catch (err) {
      console.error("Connection error while signing in:", err);
      return {
        success: false,
        message: localizeSystemMessage(
          "Could not reach the server. Please check your connection.",
          language
        ),
      };
    } finally {
      setIsLoading(false);
    }
  };

  const applyAuthSessionPayload = (
    payload: ApiGoogleAuthResult,
    rawMessage?: string
  ): LoginResult => {
    if (payload.requires_2fa) {
      return {
        success: false,
        requires2FA: true,
        twoFactorSetupRequired: Boolean(payload.two_factor_setup_required),
        challengeToken: payload.challenge_token || undefined,
        message: localizeSystemMessage(
          rawMessage || "Two-factor authentication required",
          language
        ),
      };
    }

    if (payload.access_token) {
      const accessToken = payload.access_token;
      const userData = payload.user;

      localStorage.setItem(STORAGE_TOKEN_KEY, accessToken);
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(userData));

      setToken(accessToken);
      setUser(userData);

      return {
        success: true,
        message: localizeSystemMessage(rawMessage || "Signed in successfully", language),
      };
    }

    return {
      success: false,
      message: localizeSystemMessage("Invalid response from the server", language),
    };
  };

  // Sign in with Google OAuth authorization code callback
  const loginWithGoogleCallback = async (
    code: string,
    state: string,
    redirectUri: string
  ): Promise<LoginResult> => {
    try {
      setIsLoading(true);
      const res = await api.googleAuthCallback({
        code,
        state,
        redirect_uri: redirectUri,
      });
      return applyAuthSessionPayload(res.data, res.message);
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(
          err,
          localizeSystemMessage("Google sign-in failed. Please try again.", language)
        ),
      };
    } finally {
      setIsLoading(false);
    }
  };

  // Sign in with Google Identity Services ID token
  const loginWithGoogleIdToken = async (idToken: string): Promise<LoginResult> => {
    try {
      setIsLoading(true);
      const res = await api.googleIdTokenAuth(idToken);
      return applyAuthSessionPayload(res.data, res.message);
    } catch (err) {
      return {
        success: false,
        message: getErrorMessage(
          err,
          localizeSystemMessage("Google sign-in failed. Please try again.", language)
        ),
      };
    } finally {
      setIsLoading(false);
    }
  };

  // Complete 2FA challenge step and persist full session token
  const completeTwoFactorLogin = async (
    code: string,
    challengeToken: string
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/2fa/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim(),
          challenge_token: challengeToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const rawError = extractApiErrorDetail(data) || "Invalid OTP code";
        return { success: false, message: localizeSystemMessage(rawError, language) };
      }

      if (data.data?.access_token && data.data?.user) {
        const accessToken = data.data.access_token;
        const userData = data.data.user;
        localStorage.setItem(STORAGE_TOKEN_KEY, accessToken);
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(userData));
        setToken(accessToken);
        setUser(userData);
        return {
          success: true,
          message: localizeSystemMessage(
            data.message || "Two-factor verification passed",
            language
          ),
        };
      }

      return {
        success: false,
        message: localizeSystemMessage(
          "Invalid 2FA verification response from server",
          language
        ),
      };
    } catch (err) {
      console.error("Connection error during 2FA verification:", err);
      return {
        success: false,
        message: localizeSystemMessage(
          "Could not reach the server. Please check your connection.",
          language
        ),
      };
    }
  };

  // Sign up
  const register = async (
    email: string,
    password: string,
    fullName?: string
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      setIsLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          full_name: fullName?.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const rawError = extractApiErrorDetail(data) || "Sign up failed";
        return { success: false, message: localizeSystemMessage(rawError, language) };
      }

      if (data.data?.access_token) {
        const accessToken = data.data.access_token;
        const userData = data.data.user;

        localStorage.setItem(STORAGE_TOKEN_KEY, accessToken);
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(userData));

        setToken(accessToken);
        setUser(userData);

        return {
          success: true,
          message: localizeSystemMessage(
            data.message || "Account created successfully",
            language
          ),
        };
      }

      return {
        success: false,
        message: localizeSystemMessage("Invalid response from the server", language),
      };
    } catch (err) {
      console.error("Connection error while signing up:", err);
      return {
        success: false,
        message: localizeSystemMessage(
          "Could not reach the server. Please check your connection.",
          language
        ),
      };
    } finally {
      setIsLoading(false);
    }
  };

  // Sign out
  const logout = () => {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(STORAGE_USER_KEY);
    setUser(null);
    setToken(null);
    router.push("/login");
  };

  // Refresh user information from the server
  const refreshUser = async () => {
    const currentToken = token || localStorage.getItem(STORAGE_TOKEN_KEY);
    if (!currentToken) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
        headers: {
          "Authorization": `Bearer ${currentToken}`,
          "Content-Type": "application/json",
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.data) {
          setUser(data.data);
          localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(data.data));
        }
      }
    } catch (err) {
      console.error("Error refreshing profile:", err);
    }
  };

  const isAdmin =
    user?.role?.toLowerCase() === "admin" || isAdminUser(user?.email);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!token && !!user,
        isAdmin,
        login,
        loginWithGoogleCallback,
        loginWithGoogleIdToken,
        completeTwoFactorLogin,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
