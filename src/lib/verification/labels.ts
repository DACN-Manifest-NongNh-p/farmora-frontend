// Short labels for every value set of entity verification.
import type { BusinessType, CultivationMethod, DocumentStatus, Frequency, OwnershipType, RepType, Season, Status, SubjectType, SupplierType } from "./types";

export type Tone = "neutral" | "info" | "good" | "warn" | "bad" | "muted";

export const STATUS_LABEL: Record<Status, string> = {
  NOT_SUBMITTED: "Not submitted",
  PENDING_VERIFICATION: "Waiting for review",
  UNDER_REVIEW: "Under review",
  NEEDS_ADDITIONAL_INFORMATION: "Action needed",
  VERIFIED: "Verified",
  REJECTED: "Rejected",
};

export const STATUS_TONE: Record<Status, Tone> = {
  NOT_SUBMITTED: "neutral",
  PENDING_VERIFICATION: "info",
  UNDER_REVIEW: "info",
  NEEDS_ADDITIONAL_INFORMATION: "warn",
  VERIFIED: "good",
  REJECTED: "bad",
};

/** The owner can change the profile only when nobody is reviewing it. */
export const ownerCanEdit = (status: Status) => status === "NOT_SUBMITTED" || status === "NEEDS_ADDITIONAL_INFORMATION" || status === "VERIFIED" || status === "REJECTED";
export const canSubmit = (status: Status) => status === "NOT_SUBMITTED" || status === "NEEDS_ADDITIONAL_INFORMATION" || status === "REJECTED";
export const isOpen = (status: Status) => status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW";

export const SUBJECT_LABEL: Record<SubjectType, string> = { SUPPLIER_IDENTITY: "Supplier", PRODUCTION_AREA: "Production area", BUYER: "Buyer" };

export const SUPPLIER_TYPE_LABEL: Record<SupplierType, string> = {
  INDIVIDUAL_FARMER: "Individual farmer",
  HOUSEHOLD_BUSINESS: "Household business",
  COOPERATIVE: "Cooperative",
  ENTERPRISE: "Enterprise",
};

export const DOCUMENT_LABEL: Record<string, string> = {
  IDENTITY_CARD: "Citizen ID card",
  HOUSEHOLD_BUSINESS_CERT: "Household business certificate",
  COOPERATIVE_CERT: "Cooperative registration",
  BUSINESS_REGISTRATION_CERT: "Business registration",
  TAX_DOCUMENT: "Tax document",
  LAND_USE_PROOF: "Land use right proof",
  FIELD_PHOTO: "Field photo",
  CULTIVATION_PROOF: "Cultivation proof",
  PRODUCTION_STANDARD_CERT: "VietGAP / GlobalGAP / organic certificate",
  PUC_CERTIFICATE: "PUC certificate",
  FIELD_INSPECTION_REPORT: "Field inspection report",
  BUSINESS_REGISTRATION: "Business registration",
  REPRESENTATIVE_DOCUMENT: "Representative's citizen ID",
  AUTHORIZATION_DOCUMENT: "Letter of authorisation",
  OTHER: "Other",
};

export const SUPPLIER_DOCUMENTS = ["IDENTITY_CARD", "HOUSEHOLD_BUSINESS_CERT", "COOPERATIVE_CERT", "BUSINESS_REGISTRATION_CERT", "OTHER"];
export const AREA_DOCUMENTS = ["LAND_USE_PROOF", "CULTIVATION_PROOF", "PRODUCTION_STANDARD_CERT", "PUC_CERTIFICATE", "FIELD_INSPECTION_REPORT", "OTHER"];
export const BUYER_DOCUMENTS = ["BUSINESS_REGISTRATION", "TAX_DOCUMENT", "REPRESENTATIVE_DOCUMENT", "AUTHORIZATION_DOCUMENT", "OTHER"];

export const DOC_STATUS_LABEL: Record<DocumentStatus, string> = { PENDING: "Received", ACCEPTED: "Accepted", NEEDS_REPLACEMENT: "Replace", REJECTED: "Rejected" };
export const DOC_STATUS_TONE: Record<DocumentStatus, Tone> = { PENDING: "info", ACCEPTED: "good", NEEDS_REPLACEMENT: "warn", REJECTED: "bad" };

export const OWNERSHIP_LABEL: Record<OwnershipType, string> = {
  OWNED: "Owned",
  LEASED: "Leased",
  CONTRACT_FARMING: "Contract farming",
  COOPERATIVE_MANAGED: "Cooperative managed",
  OTHER: "Other",
};

export const METHOD_LABEL: Record<CultivationMethod, string> = { CONVENTIONAL: "Conventional", VIETGAP: "VietGAP", GLOBALGAP: "GlobalG.A.P.", ORGANIC: "Organic" };

export const SEASON_LABEL: Record<Season, string> = {
  DONG_XUAN: "Winter–Spring",
  HE_THU: "Summer–Autumn",
  THU_DONG: "Autumn–Winter",
  MUA_KHO: "Dry season",
  MUA_MUA: "Rainy season",
  QUANH_NAM: "Year-round",
};

export const BUSINESS_TYPE_LABEL: Record<BusinessType, string> = {
  PROCESSING_COMPANY: "Processing company",
  DISTRIBUTOR: "Distributor",
  WHOLESALER: "Wholesaler",
  RETAILER: "Retailer",
  FOOD_SERVICE: "Food service",
  EXPORTER: "Exporter",
  COOPERATIVE: "Cooperative",
  HOUSEHOLD_BUSINESS: "Household business",
  OTHER: "Other",
};

export const REP_TYPE_LABEL: Record<RepType, string> = { LEGAL_REPRESENTATIVE: "Legal representative", AUTHORIZED_REPRESENTATIVE: "Authorised representative" };

export const FREQUENCY_LABEL: Record<Frequency, string> = { DAILY: "Daily", WEEKLY: "Weekly", MONTHLY: "Monthly", SEASONAL: "Seasonal", AD_HOC: "As needed" };

export const EVENT_LABEL: Record<string, string> = {
  CREATED: "Profile created",
  UPDATED: "Saved",
  EDITED: "Saved",
  DOCUMENT_ADDED: "Document uploaded",
  REVERIFICATION_ON_EDIT: "Changed after verification",
  BUSINESS_DETAILS_CHANGED: "Business details changed",
  SUBMITTED: "Submitted",
  RESUBMITTED: "Submitted again",
  REVERIFICATION: "Sent for re-verification",
  REVERIFICATION_REQUESTED: "Re-verification requested",
  CLAIMED: "Review started",
  RELEASED: "Returned to the queue",
  DOCUMENT_UPLOADED: "Document uploaded",
  DOCUMENT_REMOVED: "Document removed",
  DOCUMENT_REVIEWED: "Document checked",
  STAGE_DECIDED: "Check recorded",
  DECIDED: "Decision",
  VERIFIED: "Verified",
  NEEDS_ADDITIONAL_INFORMATION: "More information requested",
  REJECTED: "Rejected",
  INSPECTION_REQUESTED: "Field inspection assigned",
  INSPECTION_RECORDED: "Field inspection recorded",
};

export const eventLabel = (type: string) => EVENT_LABEL[type] ?? type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, " ");

/** The 34 provinces and cities (from 1 July 2025). Free text is still accepted. */
export const PROVINCES = [
  "Ha Noi", "Ho Chi Minh City", "Hai Phong", "Da Nang", "Hue", "Can Tho",
  "An Giang", "Bac Ninh", "Ca Mau", "Cao Bang", "Dak Lak", "Dien Bien", "Dong Nai", "Dong Thap", "Gia Lai", "Ha Tinh",
  "Hung Yen", "Khanh Hoa", "Lai Chau", "Lam Dong", "Lang Son", "Lao Cai", "Nghe An", "Ninh Binh", "Phu Tho", "Quang Ngai",
  "Quang Ninh", "Quang Tri", "Son La", "Tay Ninh", "Thai Nguyen", "Thanh Hoa", "Tuyen Quang", "Vinh Long",
];

export const formatWhen = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

export const formatDay = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "");

export const formatSize = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export const formatWait = (hours: number) => (hours < 1 ? "< 1 h" : hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} d`);
