"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  Building,
  Phone,
  MapPin,
  Globe,
  FileCheck,
  TrendingUp,
  Layers,
  Sparkles,
} from "lucide-react";
import Button from "@/components/ui/Button";
import SearchableSelect from "./SearchableSelect";
import FileUploadCard from "./FileUploadCard";
import { STATE_NAMES, getCitiesByState } from "@/lib/indiaLocations";
import {
  CompanyType,
  COMPANY_TYPE_OPTIONS,
  COMPANY_REGISTRATION_CONFIG,
  SECTOR_OPTIONS,
  SectorType,
  STAGE_OPTIONS,
  StageType,
  INDIAN_PHONE_REGEX,
} from "@/lib/registrationConfig";
import api, { getApiErrorMessage } from "@/lib/api";
import toast from "react-hot-toast";

export default function StartupForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Form State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [brandName, setBrandName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [sector, setSector] = useState<SectorType | "">("");
  const [customSector, setCustomSector] = useState("");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [stage, setStage] = useState<StageType | "">("");
  const [companyType, setCompanyType] = useState<CompanyType | "">("");
  const [regNumber, setRegNumber] = useState("");
  const [stateName, setStateName] = useState("");
  const [cityName, setCityName] = useState("");
  const [monthlyRevenue, setMonthlyRevenue] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");

  // File Uploads
  const [productDetailsFile, setProductDetailsFile] = useState<File | null>(null);
  const [tractionSummaryFile, setTractionSummaryFile] = useState<File | null>(null);
  const [pitchDeckFile, setPitchDeckFile] = useState<File | null>(null);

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
    setRegNumber("");
    setErrors((prev) => ({ ...prev, companyType: "", regNumber: "" }));
  }

  function handleRegNumberChange(val: string) {
    const upper = val.trim().toUpperCase();
    setRegNumber(upper);
    if (errors.regNumber) setErrors((prev) => ({ ...prev, regNumber: "" }));
  }

  function handlePhoneChange(val: string) {
    const digits = val.replace(/\D/g, "").slice(0, 10);
    setPhoneDigits(digits);
    if (errors.phone) setErrors((prev) => ({ ...prev, phone: "" }));
  }

  function validate(): boolean {
    const newErrors: Record<string, string> = {};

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

    if (!brandName.trim()) newErrors.brandName = "Brand Name is required.";
    if (!legalName.trim()) newErrors.legalName = "Legal Entity Name is required.";

    if (!sector) {
      newErrors.sector = "Please select your Sector.";
    } else if (sector === "Other" && !customSector.trim()) {
      newErrors.customSector = "Please specify your custom sector.";
    }

    if (!phoneDigits) {
      newErrors.phone = "Phone number is required.";
    } else if (!INDIAN_PHONE_REGEX.test(phoneDigits)) {
      newErrors.phone = "Enter a valid 10-digit Indian mobile number (starts with 6-9).";
    }

    if (!stage) newErrors.stage = "Please select your Startup Stage.";
    if (!companyType) newErrors.companyType = "Please select your Company Type.";

    if (!companyType) {
      newErrors.regNumber = "Please select Company Type first.";
    } else if (!regNumber) {
      newErrors.regNumber = `${regConfig?.label || "Registration number"} is required.`;
    } else if (regConfig && !regConfig.validate(regNumber)) {
      newErrors.regNumber = regConfig.errorMessage;
    }

    if (!stateName) newErrors.state = "Please select a State.";
    if (!cityName) newErrors.city = "Please select a City.";

    if (monthlyRevenue === "" || Number(monthlyRevenue) < 0 || isNaN(Number(monthlyRevenue))) {
      newErrors.monthlyRevenue = "Please enter a valid non-negative revenue (in Lakhs).";
    }

    if (!website.trim()) {
      newErrors.website = "Website URL is required.";
    } else if (!/^https?:\/\/.+\..+/i.test(website.trim())) {
      newErrors.website = "Enter a valid URL starting with http:// or https://";
    }

    if (!address.trim()) newErrors.address = "Registered Address is required.";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("email", email.trim().toLowerCase());
      formData.append("password", password);
      formData.append("role", "founder");
      formData.append("brand_name", brandName.trim());
      formData.append("legal_name", legalName.trim());
      formData.append("sector", sector);
      if (sector === "Other") {
        formData.append("custom_sector", customSector.trim());
      }
      formData.append("phone", `+91${phoneDigits}`);
      formData.append("stage", stage);
      formData.append("company_type", companyType);
      formData.append("registration_number", regNumber);
      formData.append("country", "India");
      formData.append("state", stateName);
      formData.append("city", cityName);
      formData.append("monthly_revenue", monthlyRevenue);
      formData.append("website", website.trim());
      formData.append("address", address.trim());

      if (productDetailsFile) {
        formData.append("product_details", productDetailsFile);
      }
      if (tractionSummaryFile) {
        formData.append("traction_summary", tractionSummaryFile);
      }
      if (pitchDeckFile) {
        formData.append("pitch_deck", pitchDeckFile);
      }

      const res = await api.post("/auth/register/startup", formData);

      toast.success(res.data?.message || "Startup registered! Please verify your email.");
      router.push(`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, "Registration failed. Please check the form errors.");
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  const cities = stateName ? getCitiesByState(stateName) : [];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Account Credentials */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Email Address */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Founder / Official Email <span className="text-emerald-600">*</span>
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
              placeholder="founder@startup.com"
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
      </div>

      {/* Brand & Legal Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-[#E2E8F0]">
        {/* Brand Name */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Brand Name <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Sparkles className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={brandName}
              onChange={(e) => {
                setBrandName(e.target.value);
                if (errors.brandName) setErrors((p) => ({ ...p, brandName: "" }));
              }}
              placeholder="e.g. NexusMed"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.brandName
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.brandName && <p className="text-xs text-rose-600">{errors.brandName}</p>}
        </div>

        {/* Legal Name */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Legal Entity Name <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Building className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={legalName}
              onChange={(e) => {
                setLegalName(e.target.value);
                if (errors.legalName) setErrors((p) => ({ ...p, legalName: "" }));
              }}
              placeholder="e.g. NexusMed Robotics India Private Limited"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.legalName
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.legalName && <p className="text-xs text-rose-600">{errors.legalName}</p>}
        </div>

        {/* Sector Type (Searchable Combobox) */}
        <div className="flex flex-col gap-1 text-left md:col-span-2">
          <SearchableSelect
            id="sector"
            label="Sector Type"
            options={SECTOR_OPTIONS}
            value={sector}
            onChange={(val) => {
              setSector(val as SectorType);
              if (val !== "Other") setCustomSector("");
              if (errors.sector) setErrors((p) => ({ ...p, sector: "" }));
            }}
            placeholder="Select Sector / Industry Category"
            error={errors.sector}
            required
          />

          {/* Conditional "Other" Sector Input */}
          {sector === "Other" && (
            <div className="mt-3 flex flex-col gap-1 text-left animate-in fade-in-0 slide-in-from-top-1">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
                Specify Your Sector <span className="text-emerald-600">*</span>
              </label>
              <input
                type="text"
                value={customSector}
                onChange={(e) => {
                  setCustomSector(e.target.value);
                  if (errors.customSector) setErrors((p) => ({ ...p, customSector: "" }));
                }}
                placeholder="e.g. SpaceTech Satellite Propulsion"
                className={`h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                  errors.customSector
                    ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                    : "border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
                }`}
                autoFocus
              />
              {errors.customSector && (
                <p className="text-xs text-rose-600">{errors.customSector}</p>
              )}
            </div>
          )}
        </div>

        {/* Phone Number with Static +91 Prefix */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Contact Phone Number <span className="text-emerald-600">*</span>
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
          {errors.phone && <p className="text-xs text-rose-600">{errors.phone}</p>}
        </div>

        {/* Stage */}
        <SearchableSelect
          id="stage"
          label="Startup Stage"
          options={STAGE_OPTIONS}
          value={stage}
          onChange={(val) => {
            setStage(val as StageType);
            if (errors.stage) setErrors((p) => ({ ...p, stage: "" }));
          }}
          placeholder="Select Stage"
          error={errors.stage}
          required
        />
      </div>

      {/* Entity Type & Dynamic Registration Number */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-[#E2E8F0]">
        {/* Startup Type (company_type) */}
        <SearchableSelect
          id="companyType"
          label="Company Type"
          options={COMPANY_TYPE_OPTIONS}
          value={companyType}
          onChange={handleCompanyTypeChange}
          placeholder="Select Entity Type"
          error={errors.companyType}
          required
        />

        {/* Dynamic Registration Number */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            {regConfig ? regConfig.label : "Company Registration Number"}{" "}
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
                  : "Select company type first"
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
              {regConfig ? regConfig.helperText : "Choose company type above to activate format"}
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

      {/* Financials & Online Presence */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-[#E2E8F0]">
        {/* Monthly Revenue in Lakhs */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Monthly Revenue (in Lakhs) <span className="text-emerald-600">*</span>
          </label>
          <div className="flex rounded-xl border border-[#E2E8F0] bg-white shadow-2xs overflow-hidden focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/10">
            <span className="flex items-center px-3.5 bg-slate-50 border-r border-[#E2E8F0] text-sm font-bold text-slate-700 select-none">
              ₹
            </span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={monthlyRevenue}
              onChange={(e) => {
                setMonthlyRevenue(e.target.value);
                if (errors.monthlyRevenue) setErrors((p) => ({ ...p, monthlyRevenue: "" }));
              }}
              placeholder="e.g. 12.5"
              className="h-11 w-full px-3.5 text-sm text-[#17294D] placeholder-slate-400 bg-transparent focus:outline-hidden"
            />
            <span className="flex items-center px-3.5 bg-slate-50 border-l border-[#E2E8F0] text-xs font-semibold text-slate-500 select-none">
              Lakhs / month
            </span>
          </div>
          {errors.monthlyRevenue ? (
            <p className="text-xs text-rose-600">{errors.monthlyRevenue}</p>
          ) : (
            <p className="text-[11px] text-slate-400">Enter 0 if currently pre-revenue</p>
          )}
        </div>

        {/* Website URL */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
            Company Website <span className="text-emerald-600">*</span>
          </label>
          <div className="relative">
            <Globe className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="url"
              value={website}
              onChange={(e) => {
                setWebsite(e.target.value);
                if (errors.website) setErrors((p) => ({ ...p, website: "" }));
              }}
              placeholder="https://nexusmed.in"
              className={`h-11 w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
                errors.website
                  ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
              }`}
            />
          </div>
          {errors.website && <p className="text-xs text-rose-600">{errors.website}</p>}
        </div>
      </div>

      {/* Registered Office Address */}
      <div className="flex flex-col gap-1 text-left pt-3 border-t border-[#E2E8F0]">
        <label className="text-xs font-semibold uppercase tracking-wider text-[#17294D]">
          Registered Company Address <span className="text-emerald-600">*</span>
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
            placeholder="Official incorporation address as registered with MCA"
            className={`w-full rounded-xl border bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#17294D] placeholder-slate-400 shadow-2xs transition-all focus:outline-hidden ${
              errors.address
                ? "border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                : "border-[#E2E8F0] focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/10"
            }`}
          />
        </div>
        {errors.address && <p className="text-xs text-rose-600">{errors.address}</p>}
      </div>

      {/* File Upload Section */}
      <div className="space-y-4 pt-3 border-t border-[#E2E8F0]">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#17294D]">
            Startup Documents & Pitch Deck
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload your verified materials for administrative screening (max 15MB each).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Product Details (PDF only) */}
          <FileUploadCard
            id="product_details"
            label="Product Details"
            description="Architecture, spec sheet or product brief"
            accept=".pdf,application/pdf"
            allowedExtensionsText="PDF only"
            file={productDetailsFile}
            onFileSelect={setProductDetailsFile}
          />

          {/* Traction Summary (PDF only) */}
          <FileUploadCard
            id="traction_summary"
            label="Traction Summary"
            description="MoM growth, pilot contracts or CAC metrics"
            accept=".pdf,application/pdf"
            allowedExtensionsText="PDF only"
            file={tractionSummaryFile}
            onFileSelect={setTractionSummaryFile}
          />

          {/* Pitch Deck (PPT, PPTX, PDF) */}
          <FileUploadCard
            id="pitch_deck"
            label="Pitch Deck"
            description="Comprehensive investor presentation"
            accept=".ppt,.pptx,.pdf,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            allowedExtensionsText="PDF, PPT, PPTX"
            file={pitchDeckFile}
            onFileSelect={setPitchDeckFile}
          />
        </div>
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        loading={loading}
        className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-base rounded-xl shadow-sm transition-all"
      >
        Complete Startup Registration
      </Button>
    </form>
  );
}
