// Logistics Partner Directory (B5): carriers a coordinator lists so suppliers and buyers can find and
// contact one. Carriers have no Farmora account and Farmora does not book or dispatch them; the two
// sides agree on the carrier themselves and record it in their transportation plan.
import { createStore } from "./store";

export type LogisticsPartner = {
  id: string;
  name: string;
  /** Delivery zones the carrier serves (zone codes from the catalog). */
  serviceZones: string[];
  vehicleTypes: string[];
  /** Largest single load, in tonnes. */
  capacityTonnes: number;
  contactName: string;
  phone: string;
  email: string;
  website?: string;
  note?: string;
  active: boolean;
  updatedAt: number;
  updatedBy: string;
};

export const VEHICLE_TYPES = ["Light truck (≤ 2.5 t)", "Medium truck (5–8 t)", "Heavy truck (15 t+)", "Refrigerated truck", "Container (20/40 ft)", "Motorbike / three-wheeler"];

const now = Date.now();
const DAY = 86_400_000;

const seed = (): LogisticsPartner[] => [
  {
    id: "LP-01",
    name: "Delta Cold Chain",
    serviceZones: ["SC-BTH", "SE-HCM", "MK-CTO"],
    vehicleTypes: ["Refrigerated truck", "Medium truck (5–8 t)"],
    capacityTonnes: 8,
    contactName: "Dispatch desk",
    phone: "028 3812 4455",
    email: "dispatch@deltacold.vn",
    note: "Daily Binh Thuan – Ho Chi Minh City runs.",
    active: true,
    updatedAt: now - 20 * DAY,
    updatedBy: "Le Thu Ha",
  },
  {
    id: "LP-02",
    name: "Mekong Express Freight",
    serviceZones: ["MK-CTO", "SE-HCM"],
    vehicleTypes: ["Light truck (≤ 2.5 t)", "Medium truck (5–8 t)", "Heavy truck (15 t+)"],
    capacityTonnes: 15,
    contactName: "Pham Quoc Bao",
    phone: "0903 112 778",
    email: "booking@mekongexpress.vn",
    active: true,
    updatedAt: now - 12 * DAY,
    updatedBy: "Le Thu Ha",
  },
  {
    id: "LP-03",
    name: "North–South Container Lines",
    serviceZones: ["SE-HCM", "N-HNI", "SE-DNI"],
    vehicleTypes: ["Container (20/40 ft)", "Heavy truck (15 t+)"],
    capacityTonnes: 25,
    contactName: "Customer service",
    phone: "1900 6868",
    email: "cs@nscl.vn",
    note: "Rail and road, 3–4 days to Ha Noi.",
    active: true,
    updatedAt: now - 5 * DAY,
    updatedBy: "Le Thu Ha",
  },
  {
    id: "LP-04",
    name: "Highland Agri Transport",
    serviceZones: ["CH-LDG", "SE-HCM"],
    vehicleTypes: ["Medium truck (5–8 t)", "Refrigerated truck"],
    capacityTonnes: 6,
    contactName: "Tran Minh Duc",
    phone: "0263 3822 901",
    email: "duc@highlandagri.vn",
    active: false,
    note: "Paused: licence renewal pending.",
    updatedAt: now - 2 * DAY,
    updatedBy: "Le Thu Ha",
  },
];

const store = createStore<LogisticsPartner[]>("farmora.logisticsDirectory.v1", seed);

export const useLogisticsPartners = store.use;
export const getLogisticsPartners = store.get;

export type PartnerDraft = Omit<LogisticsPartner, "id" | "updatedAt" | "updatedBy">;

export function validatePartner(draft: PartnerDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.name.trim()) errors.name = "Enter the carrier's name.";
  if (draft.serviceZones.length === 0) errors.serviceZones = "Choose at least one zone it serves.";
  if (draft.vehicleTypes.length === 0) errors.vehicleTypes = "Choose at least one vehicle type.";
  if (!(draft.capacityTonnes > 0)) errors.capacityTonnes = "Above 0.";
  if (!/^[0-9 +]{8,14}$/.test(draft.phone.trim())) errors.phone = "Enter a valid phone number.";
  if (draft.email.trim() && !/^\S+@\S+\.\S+$/.test(draft.email.trim())) errors.email = "Enter a valid email.";
  const clash = store.get().find((item) => item.name.trim().toLowerCase() === draft.name.trim().toLowerCase());
  if (clash && clash.name !== draft.name) errors.name = errors.name ?? "";
  return errors;
}

export function savePartner(draft: PartnerDraft, by: string, id?: string): Record<string, string> | null {
  const errors = validatePartner(draft);
  const duplicate = store.get().find((item) => item.id !== id && item.name.trim().toLowerCase() === draft.name.trim().toLowerCase());
  if (duplicate) errors.name = "This carrier is already in the directory.";
  Object.keys(errors).forEach((key) => !errors[key] && delete errors[key]);
  if (Object.keys(errors).length) return errors;
  store.set((all) =>
    id
      ? all.map((item) => (item.id === id ? { ...item, ...draft, updatedAt: Date.now(), updatedBy: by } : item))
      : [...all, { ...draft, id: `LP-${String(all.length + 1).padStart(2, "0")}-${Date.now() % 1000}`, updatedAt: Date.now(), updatedBy: by }],
  );
  return null;
}

export function setPartnerActive(id: string, active: boolean, by: string) {
  store.set((all) => all.map((item) => (item.id === id ? { ...item, active, updatedAt: Date.now(), updatedBy: by } : item)));
}
