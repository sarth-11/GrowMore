import axios from "axios";
import { useAuthStore } from "@/store/authStore";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// Request Interceptor: Attach Bearer Token & Handle FormData headers
api.interceptors.request.use((config) => {
  // If sending FormData (file uploads), remove explicit Content-Type so browser sets boundary
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  // Attach token from Zustand auth store or localStorage fallback
  const token = useAuthStore.getState().token;
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Response Interceptor: Safe 401 Handling without breaking login/signup errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";

    // Auth endpoints should handle their own 401/400 errors without hard page reloads
    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/admin/login") ||
      url.includes("/admin/signup") ||
      url.includes("/auth/register") ||
      url.includes("/auth/verify-email") ||
      url.includes("/auth/resend-otp") ||
      url.includes("/auth/oauth");

    if (status === 401 && !isAuthEndpoint) {
      if (typeof window !== "undefined") {
        const currentPath = window.location.pathname;
        const isAuthPage =
          currentPath.startsWith("/login") ||
          currentPath.startsWith("/admin/login") ||
          currentPath.startsWith("/admin/signup") ||
          currentPath.startsWith("/signup") ||
          currentPath.startsWith("/register") ||
          currentPath.startsWith("/verify-email");

        if (!isAuthPage) {
          useAuthStore.getState().clearAuth();
          if (currentPath.startsWith("/admin")) {
            window.location.href = "/admin/login";
          } else {
            window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
          }
        }
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Universal error extractor for FastAPI / Pydantic / Network error responses
 */
export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (!error || typeof error !== "object") {
    return fallback;
  }

  const errObj = error as {
    response?: {
      data?: {
        message?: string;
        detail?: string | Array<{ loc?: string[]; msg?: string }>;
        error?: string;
      };
    };
    message?: string;
  };

  const data = errObj.response?.data;

  // 1. Backend error() utility: { success: false, message: "..." }
  if (data?.message && typeof data.message === "string") {
    return data.message;
  }

  // 2. FastAPI HTTPException: { detail: "..." }
  if (typeof data?.detail === "string") {
    return data.detail;
  }

  // 3. Pydantic validation errors: { detail: [{ loc: [...], msg: "..." }] }
  if (Array.isArray(data?.detail) && data.detail.length > 0) {
    const msgs = data.detail
      .map((item) => {
        const field = item.loc ? item.loc[item.loc.length - 1] : "";
        const cleanMsg = item.msg || "Invalid value";
        return field ? `${field}: ${cleanMsg}` : cleanMsg;
      })
      .filter(Boolean);
    if (msgs.length > 0) {
      return msgs.join(" | ");
    }
  }

  // 4. Fallback to data.error
  if (data?.error && typeof data.error === "string") {
    return data.error;
  }

  // 5. Network / Axios error messages
  if (errObj.message) {
    if (errObj.message.toLowerCase().includes("network error")) {
      return "Unable to connect to the GrowMore server. Please check your internet or server connection.";
    }
    return errObj.message;
  }

  return fallback;
}

export default api;
