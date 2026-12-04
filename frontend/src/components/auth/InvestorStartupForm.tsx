"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  Phone,
  MapPin,
  Building2,
  Briefcase,
  FileCheck,
} from "lucide-react";
import Button from "@/components/ui/Button";
import SearchableSelect from "./SearchableSelect";
import { STATE_NAMES, getCitiesByState } from "@/lib/indiaLocations";
import {
  CompanyType,
  COMPANY_TYPE_OPTIONS,
  COMPANY_REGISTRATION_CONFIG,
  INDIAN_PHONE_REGEX,
} from "@/lib/registrationConfig";
import api, { getApiErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";

export default function InvestorStartupForm() {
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
  const [companyType, setCompanyType] = useState<CompanyType | "">("");
  const [designation, setDesignation] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [address, setAddress] = useState("");

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  const regConfig = companyType ? COMPANY_REGISTRATION_CONFIG[companyType] : null;

  function handleStateChange(newState: string) {
    setStateName(newState);
    setCityName("");
    if (errors.state) setErrors((prev) => ({ ...prev, state: "" }));
  }

  function handleCompanyTypeChange(newType: string) {
    const selected = newType as CompanyType;
    setCompanyType(selected);
    setRegNumber(""); // Clear value when type changes
    setErrors((prev) => ({ ...prev, companyType: "", regNumber: "" }));
  }

  function handleRegNumberChange(val: string) {
    const upper = val.trim().toUpperCase();
    setRegNumber(upper);
    if (errors.regNumber) {
      setErrors((prev) => ({ ...prev, regNumber: "" }));
    }
  }

  function handlePhoneChange(val: string) {
    const digits = val.replace(/\D/g, "").slice(0, 10);
    setPhoneDigits(digits);
    if (errors.phone) setErrors((prev) => ({ ...prev, phone: "" }));
  }

  function validate(): boolean {
    const newErrors: Record<string, string> = {};

    if (!fullName.trim()) newErrors.fullName = "Authorized Signatory Name is required.";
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

    if (!companyName.trim()) newErrors.companyName = "Entity / Company Name is required.";
    if (!companyType) newErrors.companyType = "Please select an entity/startup type.";
    if (!designation.trim()) newErrors.designation = "Signatory Designation is required.";

    if (!companyType) {
      newErrors.regNumber = "Please select an Entity Type first.";
    } else if (!regNumber) {
      newErrors.regNumber = `${regConfig?.label || "Registration number"} is required.`;
    } else if (regConfig && !regConfig.validate(regNumber)) {
      newErrors.regNumber = regConfig.errorMessage;
    }

    if (!stateName) newErrors.state = "Please select a State.";
    if (!cityName) newErrors.city = "Please select a City.";
    if (!address.trim()) newErrors.address = "Registered Address is required.";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const payload = {
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: "investor",
        investor_type: "startup",
        phone: `+91${phoneDigits}`,
        country: "India",
        state: stateName,
        city: cityName,
        company_name: companyName.trim(),
        company_type: companyType,
        designation: designation.trim(),
        registration_number: regNumber,
        address: address.trim(),
      };

      const res = await api.post("/auth/register/investor/startup", payload);

      toast.success(res.data?.message || "Entity investor registration submitted! Please verify your email.");
      router.push(`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`);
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
      {/* Authorized Signatory Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Signatory Name */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Signatory Full Name <span className="text-emerald-600">*</span>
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
              placeholder="e.g. Anand Mahindra"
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
            Official Email Address <span className="text-emerald-600">*</span>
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
              placeholder="signatory@company.com"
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
            Official Contact Number <span className="text-emerald-600">*</span>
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
            <p className="text-[11px] text-slate-400">10-digit mobile number for corporate signatory authorization</p>
          )}
        </div>
      </div>

      {/* Entity Details & Registration */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-3 border-t border-[#E2E8F0]">
        {/* Company / Entity Name */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Entity / Company Name <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Building2 className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={companyName}
              onChange={(e) => {
                setCompanyName(e.target.value);
                if (errors.companyName) setErrors((p) => ({ ...p, companyName: "" }));
              }}
              placeholder="e.g. Nexus Capital Ventures Pvt Ltd"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.companyName
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.companyName && <p className="text-xs text-rose-600">{errors.companyName}</p>}
        </div>

        {/* Startup / Entity Type */}
        <SearchableSelect
          id="companyType"
          label="Startup / Entity Type"
          options={COMPANY_TYPE_OPTIONS}
          value={companyType}
          onChange={handleCompanyTypeChange}
          placeholder="Select Entity Type"
          error={errors.companyType}
          required
        />

        {/* Signatory Designation */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Signatory Designation <span className="text-emerald-600">*</span>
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
              placeholder="e.g. Managing Partner / Director"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.designation
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.designation && <p className="text-xs text-rose-600">{errors.designation}</p>}
        </div>

        {/* Dynamic Registration Number */}
        <div className="flex flex-col gap-1 text-left md:col-span-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            {regConfig ? regConfig.label : "Startup Registration Number"}{" "}
            <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <FileCheck className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              disabled={!companyType}
              value={regNumber}
              maxLength={regConfig?.maxLength ?? 21}
              onChange={(e) => handleRegNumberChange(e.target.value)}
              placeholder={
                regConfig
                  ? regConfig.placeholder
                  : "Select an entity type above first"
              }
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 font-mono text-sm tracking-wide text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                !companyType
                  ? "bg-slate-100 text-slate-400 cursor-not-allowed border-[#E2E8F0]"
                  : errors.regNumber
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.regNumber ? (
            <p className="text-xs text-rose-600">{errors.regNumber}</p>
          ) : (
            <p className="text-[11px] text-slate-400">
              {regConfig ? regConfig.helperText : "Choose entity type to activate validation"}
            </p>
          )}
        </div>
      </div>

      {/* Cascading Location Section */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-3 border-t border-[#E2E8F0]">
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Country
          </label>
          <div className="flex h-11 w-full items-center rounded-xl border border-[#E2E8F0] bg-slate-100 px-3.5 text-sm font-medium text-slate-600 cursor-not-allowed">
            India (IN)
          </div>
        </div>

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

      {/* Registered Office Address */}
      <div className="flex flex-col gap-1 text-left pt-3 border-t border-[#E2E8F0]">
        <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
          Registered Office Address <span className="text-emerald-600">*</span>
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
            placeholder="Office suite, Building, Street, Commercial Complex"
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
        Complete Entity Investor Onboarding
      </Button>
    </form>
  );
}
