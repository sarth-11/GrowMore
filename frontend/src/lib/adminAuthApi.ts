import api, { getApiErrorMessage } from "@/lib/api";
import type { ApiResponse, User } from "@/types";

export interface AdminProfile extends User {
  id: string;
  full_name: string;
  updated_at?: string | null;
}

export interface AdminSignupOtpRequestPayload {
  full_name: string;
  email: string;
}

export interface AdminSignupOtpRequestData {
  email: string;
  expires_in?: number;
  expires_in_seconds: number;
  resend_cooldown_seconds: number;
  expires_at: string;
}

export interface AdminSignupVerifyOtpPayload {
  email: string;
  otp: string;
}

export interface AdminSignupVerifyOtpData {
  email: string;
  verified: boolean;
  registration_token: string;
  expires_in_seconds: number;
}

export interface AdminSignupCompletePayload {
  email: string;
  registration_token: string;
  password: string;
  confirm_password: string;
  full_name?: string;
}

export interface AdminSignupCompleteData {
  admin: AdminProfile;
  user: AdminProfile;
}

export interface AdminLoginPayload {
  email: string;
  password: string;
}

export interface AdminLoginData {
  admin: AdminProfile;
  user: AdminProfile;
  token: string;
  access_token: string;
  token_type: string;
}

export async function requestAdminSignupOtp(
  payload: AdminSignupOtpRequestPayload
): Promise<ApiResponse<AdminSignupOtpRequestData>> {
  const response = await api.post<ApiResponse<AdminSignupOtpRequestData>>(
    "/admin/signup/request-otp",
    {
      full_name: payload.full_name.trim(),
      email: payload.email.trim().toLowerCase(),
    }
  );
  return response.data;
}

export async function verifyAdminSignupOtp(
  payload: AdminSignupVerifyOtpPayload
): Promise<ApiResponse<AdminSignupVerifyOtpData>> {
  const response = await api.post<ApiResponse<AdminSignupVerifyOtpData>>(
    "/admin/signup/verify-otp",
    {
      email: payload.email.trim().toLowerCase(),
      otp: payload.otp.trim(),
    }
  );
  return response.data;
}

export async function completeAdminSignup(
  payload: AdminSignupCompletePayload
): Promise<ApiResponse<AdminSignupCompleteData>> {
  const response = await api.post<ApiResponse<AdminSignupCompleteData>>(
    "/admin/signup/complete",
    {
      email: payload.email.trim().toLowerCase(),
      registration_token: payload.registration_token,
      password: payload.password,
      confirm_password: payload.confirm_password,
      ...(payload.full_name ? { full_name: payload.full_name.trim() } : {}),
    }
  );
  return response.data;
}

export async function adminLogin(
  payload: AdminLoginPayload
): Promise<ApiResponse<AdminLoginData>> {
  const response = await api.post<ApiResponse<AdminLoginData>>("/admin/login", {
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
  });
  return response.data;
}

export async function fetchAdminProfile(): Promise<ApiResponse<AdminProfile>> {
  const response = await api.get<ApiResponse<AdminProfile>>("/admin/me");
  return response.data;
}

export async function adminLogout(): Promise<ApiResponse<{ logged_out: boolean }>> {
  const response = await api.post<ApiResponse<{ logged_out: boolean }>>("/admin/logout");
  return response.data;
}

export function getAdminAuthErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  const status = (error as { response?: { status?: number } })?.response?.status;
  const statusFallbacks: Record<number, string> = {
    400: "Invalid verification code or registration details.",
    401: "Invalid administrator credentials.",
    403: "Administrator registration is currently closed.",
    404: "No pending OTP verification found. Please request a new OTP.",
    409: "An account with this email already exists.",
    422: "Please check the entered fields and try again.",
    429: "Too many requests. Please wait before trying again.",
    500: "Server error during authentication. Please try again later.",
  };

  return getApiErrorMessage(error, (status && statusFallbacks[status]) || fallback);
}
