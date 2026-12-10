// Site configuration an admin edits in /admin instead of in code: page text, operating rules,
// the product catalog and announcements. Loaded once at start-up from /api/public/site; every
// value has a built-in default, so the app still works when the API is not running.
import { useSyncExternalStore } from "react";
import { getPublic } from "@/lib/api";

/** System configuration parameters (BRD M02 SYSTEM_CONFIGURATION), edited by an admin. */
export type RuleKey =
  | "confirmationHours"
  | "sessionCutoffMinutes"
  | "termSheetReviewHours"
  | "contractSigningDays"
  | "transportPlanConfirmHours"
  | "acceptanceWindowHours"
  | "quantityTolerancePercent"
  | "discrepancyResponseHours"
  | "settlementConfirmHours"
  | "paymentReminderDays"
  | "maxEvidenceFileSizeMb";

export type Rule = {
  key: RuleKey;
  label: string;
  description: string;
  unit: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  updatedAt?: string | null;
  updatedBy?: string | null;
};

export type ProductCategory = "FRUIT" | "VEGETABLE" | "OTHER";

export type CatalogProduct = {
  id?: number;
  name: string;
  nameVi?: string | null;
  category: ProductCategory;
  active: boolean;
  sortOrder: number;
};

export type Audience = "PUBLIC" | "SUPPLIER" | "BUYER" | "COORDINATOR";
export type AnnouncementTone = "INFO" | "WARNING" | "URGENT";

export type Announcement = {
  id: number;
  message: string;
  tone: AnnouncementTone;
  audiences: Audience[];
  startsAt?: string | null;
  endsAt?: string | null;
  active: boolean;
  live: boolean;
  updatedAt?: string;
  updatedBy?: string | null;
};

export type SiteState = {
  /** Page text overrides by content key; missing keys use the default text in siteContent.ts. */
  content: Record<string, string>;
  rules: Rule[];
  products: CatalogProduct[];
  announcements: Announcement[];
  /** "api" once loaded from the server; "defaults" when it could not be reached. */
  source: "api" | "defaults";
};

const DEFAULT_RULES: Rule[] = [
  { key: "confirmationHours", label: "Match confirmation window", unit: "h", value: 24, defaultValue: 24, min: 1, max: 168, description: "CONFIRMATION_SLA_HOURS: hours both sides have to confirm a match result, an award or an allocation before it lapses (B3)." },
  { key: "sessionCutoffMinutes", label: "Matching session cut-off", unit: "min", value: 30, defaultValue: 30, min: 5, max: 240, description: "MATCHING_SESSION_CUTOFF: orders placed less than this many minutes before a session run wait for the next session (B3.3)." },
  { key: "termSheetReviewHours", label: "Term sheet review", unit: "h", value: 48, defaultValue: 48, min: 1, max: 336, description: "Hours a side has to complete or review the term sheet before the coordinator is reminded (B4)." },
  { key: "contractSigningDays", label: "Contract confirmation", unit: "days", value: 3, defaultValue: 3, min: 1, max: 30, description: "Days both sides have to confirm the contract once the term sheet is agreed (B4)." },
  { key: "transportPlanConfirmHours", label: "Transport plan confirmation", unit: "h", value: 24, defaultValue: 24, min: 1, max: 168, description: "Hours the other side has to confirm or answer a proposed transportation plan (B5)." },
  { key: "acceptanceWindowHours", label: "Acceptance window", unit: "h", value: 24, defaultValue: 24, min: 1, max: 168, description: "Hours after arrival the buyer has to record delivery and acceptance (B7)." },
  { key: "quantityTolerancePercent", label: "Quantity tolerance", unit: "%", value: 3, defaultValue: 3, min: 0, max: 20, description: "Default shortfall allowed without a recorded discrepancy; the term sheet can change it (B4, B7)." },
  { key: "discrepancyResponseHours", label: "Discrepancy response", unit: "h", value: 48, defaultValue: 48, min: 1, max: 336, description: "Hours the supplier has to agree with or dispute an acceptance result (B7)." },
  { key: "settlementConfirmHours", label: "Settlement confirmation", unit: "h", value: 72, defaultValue: 72, min: 1, max: 720, description: "Hours both sides have to confirm the settlement amount (B8)." },
  { key: "paymentReminderDays", label: "Payment reminder", unit: "days", value: 2, defaultValue: 2, min: 0, max: 30, description: "Days before a payment obligation is due that both sides are reminded (B8)." },
  { key: "maxEvidenceFileSizeMb", label: "Evidence file size", unit: "MB", value: 10, defaultValue: 10, min: 1, max: 100, description: "MAX_EVIDENCE_FILE_SIZE_MB: largest file accepted as a document or evidence." },
];

const DEFAULT_PRODUCTS: CatalogProduct[] = [
  ["Dragon fruit", "Thanh long"],
  ["Mango", "Xoài"],
  ["Pomelo", "Bưởi"],
  ["Avocado", "Bơ"],
  ["Durian", "Sầu riêng"],
  ["Rambutan", "Chôm chôm"],
  ["Longan", "Nhãn"],
  ["Lychee", "Vải thiều"],
  ["Mangosteen", "Măng cụt"],
  ["Banana", "Chuối"],
  ["Pineapple", "Dứa"],
].map(([name, nameVi], index) => ({ name, nameVi, category: "FRUIT" as const, active: true, sortOrder: (index + 1) * 10 }));

let state: SiteState = { content: {}, rules: DEFAULT_RULES, products: DEFAULT_PRODUCTS, announcements: [], source: "defaults" };
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** Replaces part of the site state (after loading, or after an admin saves) and re-renders readers. */
export function updateSite(change: Partial<SiteState>) {
  state = { ...state, ...change };
  emit();
}

export function getSite() {
  return state;
}

/** Reads the site configuration in a component; re-renders when an admin saves. */
export function useSite() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

/** Current value of an operating rule, for logic outside React (matching, deadlines). */
export function rule(key: RuleKey): number {
  return state.rules.find((item) => item.key === key)?.value ?? DEFAULT_RULES.find((item) => item.key === key)!.value;
}

type SiteResponse = {
  content: Record<string, string>;
  rules: (Omit<Rule, "value" | "defaultValue" | "min" | "max"> & { value: number | string; defaultValue: number | string; min: number | string; max: number | string })[];
  products: CatalogProduct[];
  announcements: Announcement[];
};

export function normalizeRules(rules: SiteResponse["rules"]): Rule[] {
  return rules.map((item) => ({ ...item, value: Number(item.value), defaultValue: Number(item.defaultValue), min: Number(item.min), max: Number(item.max) }));
}

/** Loads the configuration; gives up after `timeoutMs` and keeps the defaults. */
export async function loadSite(timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const site = await getPublic<SiteResponse>("api/public/site", controller.signal);
    updateSite({ content: site.content, rules: normalizeRules(site.rules), products: site.products, announcements: site.announcements, source: "api" });
  } catch (error) {
    console.warn("Site configuration not loaded; using the built-in defaults.", error);
  } finally {
    window.clearTimeout(timer);
  }
}

/** Operating rules as properties (RULES.confirmationHours), read at the moment they are used. */
export const RULES = {
  get confirmationHours() {
    return rule("confirmationHours");
  },
  get sessionCutoffMinutes() {
    return rule("sessionCutoffMinutes");
  },
  get termSheetReviewHours() {
    return rule("termSheetReviewHours");
  },
  get contractSigningDays() {
    return rule("contractSigningDays");
  },
  get transportPlanConfirmHours() {
    return rule("transportPlanConfirmHours");
  },
  get acceptanceWindowHours() {
    return rule("acceptanceWindowHours");
  },
  get quantityTolerancePercent() {
    return rule("quantityTolerancePercent");
  },
  get discrepancyResponseHours() {
    return rule("discrepancyResponseHours");
  },
  get settlementConfirmHours() {
    return rule("settlementConfirmHours");
  },
  get paymentReminderDays() {
    return rule("paymentReminderDays");
  },
  get maxEvidenceFileSizeMb() {
    return rule("maxEvidenceFileSizeMb");
  },
};
