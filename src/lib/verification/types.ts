// Entity verification (SRD-01), as the backend sends it. Dates are ISO strings; amounts are numbers.

export type Status = "NOT_SUBMITTED" | "PENDING_VERIFICATION" | "UNDER_REVIEW" | "NEEDS_ADDITIONAL_INFORMATION" | "VERIFIED" | "REJECTED";
export type DocumentStatus = "PENDING" | "ACCEPTED" | "NEEDS_REPLACEMENT" | "REJECTED";
export type Decision = "VERIFIED" | "NEEDS_ADDITIONAL_INFORMATION" | "REJECTED";
export type SubjectType = "SUPPLIER_IDENTITY" | "PRODUCTION_AREA" | "BUYER";
export type SubjectPath = "suppliers" | "areas" | "buyers";

export type SupplierType = "INDIVIDUAL_FARMER" | "HOUSEHOLD_BUSINESS" | "COOPERATIVE" | "ENTERPRISE";
export type OwnershipType = "OWNED" | "LEASED" | "CONTRACT_FARMING" | "COOPERATIVE_MANAGED" | "OTHER";
export type CultivationMethod = "CONVENTIONAL" | "VIETGAP" | "GLOBALGAP" | "ORGANIC";
export type Season = "DONG_XUAN" | "HE_THU" | "THU_DONG" | "MUA_KHO" | "MUA_MUA" | "QUANH_NAM";
export type LocationSource = "SUGGESTION" | "MANUAL";
export type BusinessType = "PROCESSING_COMPANY" | "DISTRIBUTOR" | "WHOLESALER" | "RETAILER" | "FOOD_SERVICE" | "EXPORTER" | "COOPERATIVE" | "HOUSEHOLD_BUSINESS" | "OTHER";
export type RepType = "LEGAL_REPRESENTATIVE" | "AUTHORIZED_REPRESENTATIVE";
export type Frequency = "DAILY" | "WEEKLY" | "MONTHLY" | "SEASONAL" | "AD_HOC";
export type BuyerStage = "BUSINESS" | "REPRESENTATIVE";
export type StageResult = "PASSED" | "NEEDS_ADDITIONAL_INFORMATION" | "REJECTED";

export type Review = {
  status: Status;
  reviewRound: number;
  submittedAt: string | null;
  assignedCoordinatorId: string | null;
  assignedCoordinatorName: string | null;
  assignedAt: string | null;
  verifiedAt: string | null;
  note: string | null;
  resubmitAvailableAt: string | null;
};

export type Doc = {
  id: string;
  documentType: string;
  /** Null when the document was typed in (details) rather than uploaded. */
  fileName: string | null;
  contentType: string | null;
  sizeBytes: number;
  description: string | null;
  uploadedAt: string;
  status: DocumentStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  details: Record<string, string> | null;
};

export type DecisionRecord = {
  id: string;
  reviewRound: number;
  stage: string;
  result: string;
  note: string | null;
  requestedDocumentTypes: string[];
  coordinatorId: string;
  coordinatorName: string | null;
  decidedAt: string;
  fieldInspected: boolean;
  inspectionResult: string | null;
  pucChecked: boolean;
  locationConfirmed: boolean;
  documentIds: string[];
};

export type EventRecord = { eventType: string; reviewRound: number; actorRole: string; actorName: string | null; detail: string | null; at: string };

type Reviewed = { review: Review; requiredDocumentTypes: string[]; documents: Doc[]; decisions: DecisionRecord[]; history: EventRecord[] };

export type SupplierProfileInput = {
  supplierType: SupplierType | "";
  legalName: string;
  address: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  representative: string;
  taxCode: string;
  businessRegNo: string;
  identityDocNo: string;
};

export type SupplierProfile = { [K in keyof SupplierProfileInput]: string | null } & Reviewed & { userId: string; created: boolean };

export type CropInput = {
  varietyId: number | null;
  cultivationAreaHa: number | null;
  cultivationMethod: CultivationMethod | "";
  season: Season | "";
  plantingDate: string;
  harvestDate: string;
  expectedYieldKg: number | null;
};

export type AreaInput = {
  areaName: string;
  province: string;
  ward: string;
  detailAddress: string;
  locationSource: LocationSource;
  placeRef: string | null;
  latitude: number | null;
  longitude: number | null;
  totalAreaHa: number | null;
  ownershipType: OwnershipType | "";
  puc: string;
  crops: CropInput[];
};

export type Crop = {
  cropNo: number;
  varietyId: number;
  productName: string;
  productNameVi: string | null;
  varietyName: string;
  cultivationAreaHa: number;
  cultivationMethod: CultivationMethod | null;
  season: Season | null;
  plantingDate: string | null;
  harvestDate: string | null;
  expectedYieldKg: number | null;
};

export type Inspection = { requested: boolean; requestedAt: string | null; result: string | null; recordedAt: string | null };

export type Area = Reviewed & {
  id: string;
  areaCode: string;
  supplierId: string;
  areaName: string;
  province: string;
  ward: string;
  detailAddress: string;
  locationSource: LocationSource;
  placeRef: string | null;
  latitude: number | null;
  longitude: number | null;
  totalAreaHa: number;
  ownershipType: OwnershipType;
  puc: string | null;
  pucVerified: boolean;
  locationConfirmed: boolean;
  inspection: Inspection;
  crops: Crop[];
};

export type BuyerProfileInput = {
  businessName: string;
  businessType: BusinessType | "";
  businessRegNo: string;
  taxCode: string;
  industry: string;
  businessDescription: string;
  website: string;
  businessEmail: string;
  businessPhone: string;
  country: string;
  province: string;
  ward: string;
  streetAddress: string;
  addressPlaceRef: string | null;
  repName: string;
  repPosition: string;
  repEmail: string;
  repPhone: string;
  repType: RepType | "";
  expectedPurchaseVolume: string;
  procurementFrequency: Frequency | "";
  procurementProductIds: number[];
  preferredProvinces: string[];
};

export type BuyerProfile = { [K in keyof BuyerProfileInput]: BuyerProfileInput[K] extends string ? string | null : BuyerProfileInput[K] } & Reviewed & {
    userId: string;
    created: boolean;
    authorizationExpiryDate: string | null;
    currentStage: BuyerStage | null;
  };

export type QueueItem = {
  subjectType: SubjectType;
  subjectId: string;
  title: string;
  kind: string;
  ownerId: string;
  ownerName: string | null;
  status: Status;
  reviewRound: number;
  submittedAt: string | null;
  assignedCoordinatorId: string | null;
  assignedCoordinatorName: string | null;
  waitingHours: number;
  overdue: boolean;
  currentStage: BuyerStage | null;
};

export type Account = { id: string; username: string; name: string | null; email: string | null; phone: string | null; emailVerified: boolean };

export type SubjectDetail = {
  subjectType: SubjectType;
  subjectId: string;
  owner: Account | null;
  supplier: SupplierProfile | null;
  area: Area | null;
  buyer: BuyerProfile | null;
  autoCheckProblems: Record<string, string>;
};

export type Blocker = { code: string; message: string; step: string };

export type Summary = {
  role: string;
  emailVerified: boolean;
  emailVerificationRequired: boolean;
  supplier: { identityStatus: Status; areasDeclared: number; areasVerified: number } | null;
  buyer: { status: Status; currentStage: BuyerStage | null } | null;
  canSell: boolean;
  canCommit: boolean;
  blockers: Blocker[];
};

export type AddressSuggestion = { placeRef: string; description: string; mainText: string; secondaryText: string };
export type PlaceDetail = { placeRef: string; formattedAddress: string; province: string | null; ward: string | null; latitude: number | null; longitude: number | null };

export type Variety = { id: number; crop: string; name: string; originRegion: string | null; typicalGrowthDays: number | null };
