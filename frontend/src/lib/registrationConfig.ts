export type CompanyType =
  | "Pvt Ltd"
  | "OPC"
  | "LLP"
  | "Partnership"
  | "Proprietorship";

export interface CompanyRegistrationRule {
  label: string;
  formatDescription: string;
  placeholder: string;
  helperText: string;
  maxLength: number;
  errorMessage: string;
  validate: (val: string) => boolean;
}

export const COMPANY_TYPE_OPTIONS: CompanyType[] = [
  "Pvt Ltd",
  "OPC",
  "LLP",
  "Partnership",
  "Proprietorship",
];

export const COMPANY_REGISTRATION_CONFIG: Record<CompanyType, CompanyRegistrationRule> = {
  "Pvt Ltd": {
    label: "CIN (Corporate Identification Number)",
    formatDescription: "21 alphanumeric characters (must contain PTC at characters 13–15)",
    placeholder: "U72900GJ2024PTC123456",
    helperText: "21-character Private Limited CIN (e.g., U72900GJ2024PTC123456)",
    maxLength: 21,
    errorMessage: "Enter a valid 21-character Private Limited CIN (e.g., U72900GJ2024PTC123456).",
    validate: (val: string) => /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}PTC[0-9]{6}$/.test(val),
  },
  "OPC": {
    label: "CIN (Corporate Identification Number)",
    formatDescription: "21 alphanumeric characters (must contain OPC at characters 13–15)",
    placeholder: "U72900GJ2024OPC123456",
    helperText: "21-character One Person Company CIN (e.g., U72900GJ2024OPC123456)",
    maxLength: 21,
    errorMessage: "Enter a valid 21-character OPC CIN (e.g., U72900GJ2024OPC123456).",
    validate: (val: string) => /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}OPC[0-9]{6}$/.test(val),
  },
  "LLP": {
    label: "LLPIN (LLP Identification Number)",
    formatDescription: "7 alphanumeric characters (3 letters + 4 digits, optional hyphen)",
    placeholder: "AAB-1234",
    helperText: "7-character LLPIN (e.g., AAB-1234 or AAB1234)",
    maxLength: 8,
    errorMessage: "Enter a valid LLPIN (e.g., AAB-1234).",
    validate: (val: string) => /^[A-Z]{3}-?[0-9]{4}$/.test(val),
  },
  "Partnership": {
    label: "Partnership Firm PAN",
    formatDescription: "10 alphanumeric characters (4th character must be F)",
    placeholder: "AABFM1234K",
    helperText: "10-character Firm PAN with 'F' as 4th letter (e.g., AABFM1234K)",
    maxLength: 10,
    errorMessage: "Enter a valid 10-character Partnership Firm PAN (4th letter must be 'F', e.g., AABFM1234K).",
    validate: (val: string) => /^[A-Z]{3}F[A-Z][0-9]{4}[A-Z]$/.test(val),
  },
  "Proprietorship": {
    label: "Udyam / GSTIN / PAN",
    formatDescription: "Valid Udyam (19 chars), GSTIN (15 chars), or PAN (10 chars)",
    placeholder: "UDYAM-GJ-24-0012345 or 10-char PAN",
    helperText: "19-char Udyam (UDYAM-XX-00-0000000), 15-char GSTIN, or 10-char PAN",
    maxLength: 19,
    errorMessage: "Enter a valid Udyam Registration Number, 15-character GSTIN, or 10-character PAN.",
    validate: (val: string) => {
      const udyamRegex = /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/;
      const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
      return udyamRegex.test(val) || gstinRegex.test(val) || panRegex.test(val);
    },
  },
};

export const SECTOR_OPTIONS = [
  "FinTech (Payments, Lending, WealthTech, InsurTech)",
  "SaaS & Enterprise Software (B2B tools, DevTools, Cybersecurity)",
  "AI & DeepTech (GenAI, ML, Robotics, SpaceTech)",
  "HealthTech & MedTech (Telemedicine, Diagnostics, Biotech)",
  "EdTech & SkillTech (Upskilling, Test Prep, K-12)",
  "D2C & Consumer Brands (FMCG, Fashion, Food & Beverage)",
  "E-Commerce & Marketplaces (B2B/B2C Commerce, Quick Commerce)",
  "ClimateTech & Clean Energy (EV, Solar, Waste Management, Sustainability)",
  "AgriTech (FarmTech, Supply Chain, Dairy/Food Processing)",
  "Logistics & Supply Chain (Freight, Warehousing, Delivery Tech)",
  "Mobility & Automotive (Ride-sharing, Fleet Management, EV Infra)",
  "PropTech & Real Estate (Co-living, Construction Tech, Rentals)",
  "Media, Gaming & Creator Economy (OTT, Esports, Social Platforms)",
  "Hardware, IoT & Manufacturing (Electronics, Drones, Industrial)",
  "Other",
] as const;

export type SectorType = (typeof SECTOR_OPTIONS)[number];

export const STAGE_OPTIONS = [
  "Ideation",
  "MVP",
  "Early Traction",
  "Early Revenue",
  "Growth",
] as const;

export type StageType = (typeof STAGE_OPTIONS)[number];

export const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;

export function isValidIndianPhone(phone: string): boolean {
  const clean = phone.replace(/\D/g, "");
  // if starts with 91 and has 12 digits, strip 91
  if (clean.length === 12 && clean.startsWith("91")) {
    return INDIAN_PHONE_REGEX.test(clean.slice(2));
  }
  return INDIAN_PHONE_REGEX.test(clean);
}
