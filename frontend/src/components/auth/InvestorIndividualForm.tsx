"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, User, Phone, MapPin, Building, Briefcase, BadgeCheck } from "lucide-react";
import Button from "@/components/ui/Button";
import OnboardingProgressStepper from "./OnboardingProgressStepper";
import SearchableSelect from "./SearchableSelect";
import { STATE_NAMES, getCitiesByState } from "@/lib/indiaLocations";
import { INDIAN_PHONE_REGEX } from "@/lib/registrationConfig";
import api, { getApiErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";

export default function InvestorIndividualForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Form State
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [stateName, setStateName] = useState("");
  const [cityName, setCityName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [designation, setDesignation] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [address, setAddress] = useState("");

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleStateChange(newState: string) {
    setStateName(newState);
    setCityName(""); // Reset city when state changes
    if (errors.state) {
      setErrors((prev) => ({ ...prev, state: "" }));
    }
  }

  function handlePhoneChange(val: string) {
    const digits = val.replace(/\D/g, "").slice(0, 10);
    setPhoneDigits(digits);
    if (errors.phone) {
      setErrors((prev) => ({ ...prev, phone: "" }));
    }
  }

  function validate(): boolean {
    const newErrors: Record<string, string> = {};

    if (!fullName.trim()) newErrors.fullName = "Full Name is required.";
    if (!email.trim()) {
      newErrors.email = "Email Address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!password) {
      newErrors.password = "Password is required.";
    } else if (password.length < 8) {
      newErrors.password = "Password must be at least 8 characters.";
    }

    if (password !== confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match.";
    }

    if (!phoneDigits) {
      newErrors.phone = "Phone number is required.";
    } else if (!INDIAN_PHONE_REGEX.test(phoneDigits)) {
      newErrors.phone = "Enter a valid 10-digit Indian mobile number (starts with 6-9).";
    }

    if (!stateName) newErrors.state = "Please select a State.";
    if (!cityName) newErrors.city = "Please select a City.";
    if (!companyName.trim()) {
      newErrors.companyName = "Company Name is required.";
    } else if (companyName.trim().length < 2) {
      newErrors.companyName = "Company Name must be at least 2 characters.";
    }
    if (!designation.trim()) {
      newErrors.designation = "Designation is required.";
    } else if (designation.trim().length < 2) {
      newErrors.designation = "Designation must be at least 2 characters.";
    }
    if (!employeeId.trim()) {
      newErrors.employeeId = "Employee ID is required.";
    }
    if (!address.trim()) newErrors.address = "Address is required.";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const payload = {
        name: fullName.trim(),
        email: normalizedEmail,
        password,
        role: "investor",
        investor_type: "individual",
        phone: `+91${phoneDigits}`,
        country: "India",
        state: stateName,
        city: cityName,
        company_name: companyName.trim(),
        designation: designation.trim(),
        employee_id: employeeId.trim(),
        address: address.trim(),
      };

      const res = await api.post("/auth/register/investor/individual", payload);
      const registrationId = res.data?.data?.registration_id || "";

      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "growmore-individual-onboarding",
          JSON.stringify({
            registrationId,
            email: normalizedEmail,
          })
        );
      }

      toast.success(res.data?.message || "Registration submitted! Please verify your email.");
      const params = new URLSearchParams({
        email: normalizedEmail,
        flow: "individual_investor",
      });
      if (registrationId) {
        params.set("registration_id", registrationId);
      }
      router.push(`/verify-email?${params.toString()}`);
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, "Registration failed. Please check your inputs.");
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  const cities = stateName ? getCitiesByState(stateName) : [];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <OnboardingProgressStepper currentStep={1} />
      {/* Personal & Account Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Full Name */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Full Name <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (errors.fullName) setErrors((p) => ({ ...p, fullName: "" }));
              }}
              placeholder="e.g. Priya Sundaram"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.fullName
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.fullName && <p className="text-xs text-rose-600">{errors.fullName}</p>}
        </div>

        {/* Email Address */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Email Address <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((p) => ({ ...p, email: "" }));
              }}
              placeholder="priya@example.com"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.email
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.email && <p className="text-xs text-rose-600">{errors.email}</p>}
        </div>

        {/* Password */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Password <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((p) => ({ ...p, password: "" }));
              }}
              placeholder="Min 8 characters"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-10 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.password
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-rose-600">{errors.password}</p>}
        </div>

        {/* Confirm Password */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Confirm Password <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword) setErrors((p) => ({ ...p, confirmPassword: "" }));
              }}
              placeholder="Re-enter password"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-10 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.confirmPassword
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((p) => !p)}
              className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
              tabIndex={-1}
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.confirmPassword && <p className="text-xs text-rose-600">{errors.confirmPassword}</p>}
        </div>

        {/* Phone Number with Static +91 Prefix */}
        <div className="flex flex-col gap-1 text-left md:col-span-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Phone Number <span className="text-emerald-600">*</span>
          </label>
          <div className="flex rounded-xl border border-[#E2E8F0] bg-white shadow-2xs overflow-hidden focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/10">
            <span className="flex items-center gap-1.5 px-3.5 bg-slate-50 border-r border-[#E2E8F0] text-sm font-semibold text-slate-700 select-none">
              <Phone className="h-4 w-4 text-slate-400" />
              +91
            </span>
            <input
              type="tel"
              value={phoneDigits}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="9876543210"
              maxLength={10}
              className="h-11 w-full px-3.5 text-sm text-[#17294D] placeholder-slate-400 bg-transparent focus:outline-hidden"
            />
          </div>
          {errors.phone ? (
            <p className="text-xs text-rose-600">{errors.phone}</p>
          ) : (
            <p className="text-[11px] text-slate-400">10-digit Indian mobile number for OTP verification</p>
          )}
        </div>
      </div>

      {/* Cascading Location Section */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-3 border-t border-[#E2E8F0]">
        {/* Country (Static India) */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Country
          </label>
          <div className="flex h-11 w-full items-center rounded-xl border border-[#E2E8F0] bg-slate-100 px-3.5 text-sm font-medium text-slate-600 cursor-not-allowed">
            India (IN)
          </div>
        </div>

        {/* State Dropdown */}
        <SearchableSelect
          id="state"
          label="State"
          options={STATE_NAMES}
          value={stateName}
          onChange={handleStateChange}
          placeholder="Select State"
          error={errors.state}
          required
        />

        {/* City Dropdown */}
        <SearchableSelect
          id="city"
          label="City"
          options={cities}
          value={cityName}
          onChange={(newCity) => {
            setCityName(newCity);
            if (errors.city) setErrors((p) => ({ ...p, city: "" }));
          }}
          placeholder={stateName ? "Select City" : "Choose state first"}
          disabled={!stateName}
          error={errors.city}
          required
        />
      </div>

      {/* Professional Background (Required) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-3 border-t border-[#E2E8F0]">
        {/* Company Name */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Company Name <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Building className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={companyName}
              onChange={(e) => {
                setCompanyName(e.target.value);
                if (errors.companyName) setErrors((p) => ({ ...p, companyName: "" }));
              }}
              placeholder="e.g. Infosys Ltd"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.companyName
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.companyName && <p className="text-xs text-rose-600">{errors.companyName}</p>}
        </div>

        {/* Designation */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Designation <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Briefcase className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={designation}
              onChange={(e) => {
                setDesignation(e.target.value);
                if (errors.designation) setErrors((p) => ({ ...p, designation: "" }));
              }}
              placeholder="e.g. VP Engineering"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.designation
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.designation && <p className="text-xs text-rose-600">{errors.designation}</p>}
        </div>

        {/* Employee ID */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Employee ID <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <BadgeCheck className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={employeeId}
              onChange={(e) => {
                setEmployeeId(e.target.value);
                if (errors.employeeId) setErrors((p) => ({ ...p, employeeId: "" }));
              }}
              placeholder="e.g. EMP-1094"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.employeeId
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.employeeId && <p className="text-xs text-rose-600">{errors.employeeId}</p>}
        </div>
      </div>

      {/* Address */}
      <div className="flex flex-col gap-1 text-left pt-3 border-t border-[#E2E8F0]">
        <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
          Residential Address <span className="text-emerald-600">*</span>
        </label>
        <div className="relative">
          <MapPin className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <textarea
            rows={2}
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              if (errors.address) setErrors((p) => ({ ...p, address: "" }));
            }}
            placeholder="Flat/House No., Street, Area, Landmark"
            className={`w-full rounded-xl border bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
              errors.address
                ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
            }`}
          />
        </div>
        {errors.address && <p className="text-xs text-rose-600">{errors.address}</p>}
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        loading={loading}
        className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-base rounded-xl shadow-sm transition-all"
      >
        Complete Individual Investor Onboarding
      </Button>
    </form>
  );
}
