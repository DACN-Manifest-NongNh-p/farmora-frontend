// Demo data for the buyer area, one example of every state the BRDs define, all relative to now so
// the demo always looks current. Supplier names match the producer directory (data/producers.ts).
import { addDays, DAY, formatDate, formatDateRange, HOUR, MINUTE, slotsOn, todayIso } from "./time";
import type {
  Auction,
  AuctionAllocation,
  AwardAllocation,
  Bid,
  BookOrder,
  BuyerProfile,
  BuyOrder,
  ClearingPrice,
  Demand,
  MatchingSession,
  MatchResult,
  Proposal,
  SupplyLot,
  Transaction,
} from "./types";

const now = Date.now();
const today = todayIso();
const d = (days: number) => addDays(today, days);
const ago = (ms: number) => now - ms;

export const SELF = "GreenBasket Supermarkets";
export const DC = "GreenBasket DC, Lot C2, Tan Thuan EPZ, District 7, Ho Chi Minh City";

export const seedProfile: BuyerProfile = {
  businessName: SELF,
  businessType: "RETAILER",
  registrationNumber: "0314 552 908",
  taxCode: "0314552908",
  industry: "Food retail",
  description: "Supermarket chain with 42 stores in Ho Chi Minh City and the south-east.",
  website: "greenbasket.vn",
  businessEmail: "sourcing@greenbasket.vn",
  businessPhone: "028 3775 1200",
  country: "Viet Nam",
  province: "Ho Chi Minh City",
  ward: "Tan Thuan Dong",
  streetAddress: "Lot C2, Tan Thuan Export Processing Zone, District 7",
  representativeName: "Tran Minh Anh",
  representativePosition: "Fresh produce sourcing director",
  representativeEmail: "anh.tran@greenbasket.vn",
  representativePhone: "0903 112 458",
  representativeType: "AUTHORIZED_REPRESENTATIVE",
  procurementCategories: ["Dragon fruit", "Mango", "Pomelo", "Avocado"],
  preferredRegions: ["Binh Thuan", "Lam Dong"],
  expectedVolume: "40–60 t per month",
  procurementFrequency: "Several times a week",
  documents: [
    { id: "DOC-1", type: "BUSINESS_REGISTRATION", fileName: "greenbasket-business-registration.pdf", uploadedAt: ago(40 * DAY), review: { status: "ACCEPTED" } },
    { id: "DOC-2", type: "AUTHORIZATION_DOCUMENT", fileName: "authorisation-tran-minh-anh.pdf", uploadedAt: ago(40 * DAY), review: { status: "ACCEPTED", note: "Valid until 31 Dec 2027." } },
  ],
  status: "VERIFIED",
  verifiedAt: ago(37 * DAY),
  history: [
    { at: ago(41 * DAY), by: "BUYER", action: "Profile created" },
    { at: ago(40 * DAY), by: "BUYER", action: "Submitted for verification" },
    { at: ago(39 * DAY), by: "COORDINATOR", action: "Review started" },
    { at: ago(38 * DAY), by: "COORDINATOR", action: "Business verified", note: "Matches the national business registry." },
    { at: ago(37 * DAY), by: "COORDINATOR", action: "Representative verified", note: "Authorisation signed by the legal representative." },
  ],
};

export const seedLots: SupplyLot[] = [
  { code: "SL-DF-104", supplier: "Hoa Phat Dragon Fruit Cooperative", region: "Ham Thuan Nam, Binh Thuan", zone: "SC-BTH", crop: "Dragon fruit", variety: "Red flesh", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP"], puc: "PUC-BTH-0412", quantity: 5200, available: 2600, unit: "kg", availableFrom: d(0), availableUntil: d(6), status: "PARTIALLY_RESERVED" },
  { code: "SL-DF-107", supplier: "Hoa Phat Dragon Fruit Cooperative", region: "Ham Thuan Nam, Binh Thuan", zone: "SC-BTH", crop: "Dragon fruit", variety: "White flesh", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP"], puc: "PUC-BTH-0412", quantity: 5000, available: 5000, unit: "kg", availableFrom: d(3), availableUntil: d(10), status: "PUBLISHED" },
  { code: "SL-DF-215", supplier: "Ham Kiem Green Farm", region: "Ham Kiem, Binh Thuan", zone: "SC-BTH", crop: "Dragon fruit", variety: "Red flesh", grade: "B", qualityEvidence: "SELF_DECLARED", certifications: [], quantity: 3000, available: 1800, unit: "kg", availableFrom: d(1), availableUntil: d(7), status: "PARTIALLY_RESERVED" },
  { code: "SL-MG-331", supplier: "Thuan Nam Mango Growers", region: "Thuan Nam, Binh Thuan", zone: "SC-BTH", crop: "Mango", variety: "Cat Hoa Loc", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP", "GlobalG.A.P."], puc: "PUC-BTH-0377", quantity: 3500, available: 1500, unit: "kg", availableFrom: d(0), availableUntil: d(5), status: "PARTIALLY_RESERVED" },
  { code: "SL-MG-334", supplier: "Thuan Nam Mango Growers", region: "Thuan Nam, Binh Thuan", zone: "SC-BTH", crop: "Mango", variety: "Cat Chu", grade: "B", qualityEvidence: "SELF_DECLARED", certifications: ["VietGAP"], quantity: 1800, available: 900, unit: "kg", availableFrom: d(1), availableUntil: d(7), status: "PARTIALLY_RESERVED" },
  { code: "SL-MG-118", supplier: "Green Hills Farm", region: "Tanh Linh, Binh Thuan", zone: "SC-BTH", crop: "Mango", variety: "Cat Hoa Loc", grade: "B", qualityEvidence: "SELF_DECLARED", certifications: [], quantity: 1400, available: 1400, unit: "kg", availableFrom: d(1), availableUntil: d(6), status: "PUBLISHED" },
  { code: "SL-PO-140", supplier: "Muong Man Pomelo Cooperative", region: "Muong Man, Binh Thuan", zone: "SC-BTH", crop: "Pomelo", variety: "Da xanh", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP"], puc: "PUC-BTH-0290", quantity: 4000, available: 2000, unit: "kg", availableFrom: d(1), availableUntil: d(12), status: "PARTIALLY_RESERVED" },
  { code: "SL-PO-110", supplier: "Bac Binh Citrus Farm", region: "Bac Binh, Binh Thuan", zone: "SC-BTH", crop: "Pomelo", variety: "Da xanh", grade: "B", qualityEvidence: "SELF_DECLARED", certifications: [], quantity: 3200, available: 3200, unit: "kg", availableFrom: d(4), availableUntil: d(14), status: "PUBLISHED" },
  { code: "SL-AV-077", supplier: "Lam Ha Avocado Cooperative", region: "Lam Ha, Lam Dong", zone: "CH-LDG", crop: "Avocado", variety: "Booth 7", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP"], puc: "PUC-LDG-1180", quantity: 1800, available: 1200, unit: "kg", availableFrom: d(2), availableUntil: d(9), status: "PARTIALLY_RESERVED" },
  { code: "SL-AV-079", supplier: "Lam Ha Avocado Cooperative", region: "Lam Ha, Lam Dong", zone: "CH-LDG", crop: "Avocado", variety: "034", grade: "B", qualityEvidence: "SELF_DECLARED", certifications: [], quantity: 600, available: 600, unit: "kg", availableFrom: d(5), availableUntil: d(11), status: "PUBLISHED" },
  // More sellers across the Mekong, Dong Nai and Binh Thuan, so the market board has a real spread.
  { code: "SL-DF-318", supplier: "Cho Gao Dragon Fruit Co-op", region: "Cho Gao, Tien Giang", zone: "MK-CTO", crop: "Dragon fruit", variety: "Red flesh", grade: "B", qualityEvidence: "SELF_DECLARED", certifications: [], quantity: 4000, available: 2500, unit: "kg", availableFrom: d(0), availableUntil: d(5), status: "PARTIALLY_RESERVED" },
  { code: "SL-DF-322", supplier: "Cho Gao Dragon Fruit Co-op", region: "Cho Gao, Tien Giang", zone: "MK-CTO", crop: "Dragon fruit", variety: "Red flesh", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP", "GlobalG.A.P."], puc: "PUC-TGG-0231", quantity: 3000, available: 2000, unit: "kg", availableFrom: d(1), availableUntil: d(6), status: "PARTIALLY_RESERVED" },
  { code: "SL-MG-412", supplier: "Cao Lanh Mango Cooperative", region: "Cao Lanh, Dong Thap", zone: "MK-CTO", crop: "Mango", variety: "Cat Hoa Loc", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP"], puc: "PUC-DTP-0518", quantity: 6000, available: 3500, unit: "kg", availableFrom: d(0), availableUntil: d(8), status: "PARTIALLY_RESERVED" },
  { code: "SL-MG-418", supplier: "Cao Lanh Mango Cooperative", region: "Cao Lanh, Dong Thap", zone: "MK-CTO", crop: "Mango", variety: "Cat Chu", grade: "B", qualityEvidence: "SELF_DECLARED", certifications: [], quantity: 2500, available: 2500, unit: "kg", availableFrom: d(1), availableUntil: d(6), status: "PUBLISHED" },
  { code: "SL-PO-205", supplier: "Cai Lay Pomelo Farm", region: "Cai Lay, Tien Giang", zone: "MK-CTO", crop: "Pomelo", variety: "Nam Roi", grade: "A", qualityEvidence: "SELF_DECLARED", certifications: ["VietGAP"], quantity: 1800, available: 1800, unit: "kg", availableFrom: d(0), availableUntil: d(8), status: "PUBLISHED" },
  { code: "SL-DU-501", supplier: "Cai Lay Durian Garden", region: "Cai Lay, Tien Giang", zone: "MK-CTO", crop: "Durian", variety: "Ri6", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP"], puc: "PUC-TGG-0907", quantity: 3000, available: 1800, unit: "kg", availableFrom: d(0), availableUntil: d(2), status: "PARTIALLY_RESERVED" },
  { code: "SL-DU-504", supplier: "Dinh Quan Durian Cooperative", region: "Dinh Quan, Dong Nai", zone: "SE-DNI", crop: "Durian", variety: "Monthong", grade: "A", qualityEvidence: "DOCUMENT_VERIFIED", certifications: ["VietGAP", "GlobalG.A.P."], puc: "PUC-DNI-0644", quantity: 5000, available: 3200, unit: "kg", availableFrom: d(1), availableUntil: d(5), status: "PARTIALLY_RESERVED" },
  { code: "SL-DU-507", supplier: "Dinh Quan Durian Cooperative", region: "Dinh Quan, Dong Nai", zone: "SE-DNI", crop: "Durian", variety: "Ri6", grade: "B", qualityEvidence: "SELF_DECLARED", certifications: [], quantity: 1500, available: 900, unit: "kg", availableFrom: d(0), availableUntil: d(1), status: "PARTIALLY_RESERVED" },
];

// ── B3.1 ──

const criteria = [
  { type: "PRICE" as const, weight: 40 },
  { type: "QUALITY" as const, weight: 30 },
  { type: "CAPACITY" as const, weight: 20 },
  { type: "DELIVERY_TIME" as const, weight: 10 },
];

const base = { unit: "kg" as const, deliveryLocation: DC, requiredCertifications: [] as string[], criteria: [] as Demand["criteria"] };

export const seedDemands: Demand[] = [
  {
    ...base,
    code: "DM-0601",
    crop: "Avocado",
    variety: "Booth 7",
    productDescription: "Booth 7 avocado, 250–350 g, for the ready-to-eat shelf",
    quantity: 800,
    qualityStandard: "A",
    qualityNotes: "Ripens in 3–4 days after delivery",
    deliveryFrom: d(9),
    deliveryTo: d(11),
    status: "DRAFT",
    createdAt: ago(2 * HOUR),
    history: [{ at: ago(2 * HOUR), by: "BUYER", action: "Draft created" }],
  },
  {
    ...base,
    code: "DM-0598",
    crop: "Dragon fruit",
    variety: "Red flesh",
    productDescription: "Red-flesh dragon fruit, 350 g and up, export packing",
    quantity: 3000,
    qualityStandard: "A",
    deliveryFrom: d(4),
    deliveryTo: d(6),
    budget: 82_000_000,
    requiredCertifications: ["VietGAP"],
    title: "Red-flesh dragon fruit for the Tet promotion",
    description: "3 t of red-flesh dragon fruit for 42 stores; VietGAP required. Delivery to our District 7 DC between 05:00 and 10:00.",
    scope: { kind: "REGIONS", regions: ["Binh Thuan"] },
    submissionDeadline: now + 6 * HOUR,
    criteria,
    status: "PUBLISHED",
    createdAt: ago(2 * DAY),
    publishedAt: ago(DAY + 20 * HOUR),
    history: [
      { at: ago(2 * DAY), by: "BUYER", action: "Draft created" },
      { at: ago(DAY + 20 * HOUR), by: "BUYER", action: "Published" },
    ],
  },
  {
    ...base,
    code: "DM-0592",
    crop: "Mango",
    variety: "Cat Hoa Loc",
    productDescription: "Cat Hoa Loc mango, 400–500 g, ripe on arrival",
    quantity: 2000,
    qualityStandard: "A",
    deliveryFrom: d(3),
    deliveryTo: d(4),
    title: "Cat Hoa Loc mango for the weekend promotion",
    description: "2 t of Cat Hoa Loc mango for the weekend promotion in District 7 and District 4 stores.",
    scope: { kind: "ALL" },
    submissionDeadline: ago(3 * HOUR),
    criteria,
    status: "CLOSED",
    createdAt: ago(4 * DAY),
    publishedAt: ago(3 * DAY),
    closedAt: ago(3 * HOUR),
    history: [
      { at: ago(4 * DAY), by: "BUYER", action: "Draft created" },
      { at: ago(3 * DAY), by: "BUYER", action: "Published" },
      { at: ago(3 * HOUR), by: "SYSTEM", action: "Closed at the submission deadline", note: "3 proposals received" },
    ],
  },
  {
    ...base,
    code: "DM-0587",
    crop: "Pomelo",
    variety: "Da xanh",
    productDescription: "Da xanh pomelo, 1.2–1.8 kg, green skin",
    quantity: 4000,
    deliveryFrom: d(5),
    deliveryTo: d(8),
    commercialTerms: "Delivered to our DC, unloaded",
    title: "Da xanh pomelo for December",
    description: "4 t of Da xanh pomelo for December, any grade from B up.",
    scope: { kind: "ALL" },
    submissionDeadline: ago(DAY),
    criteria: [],
    status: "UNDER_EVALUATION",
    createdAt: ago(6 * DAY),
    publishedAt: ago(5 * DAY),
    closedAt: ago(DAY),
    history: [
      { at: ago(6 * DAY), by: "BUYER", action: "Draft created" },
      { at: ago(5 * DAY), by: "BUYER", action: "Published" },
      { at: ago(DAY), by: "SYSTEM", action: "Closed at the submission deadline", note: "3 proposals received" },
      { at: ago(20 * HOUR), by: "BUYER", action: "Evaluation started" },
    ],
  },
  {
    ...base,
    code: "DM-0575",
    crop: "Dragon fruit",
    productDescription: "Dragon fruit, any flesh colour, 300 g and up",
    quantity: 2000,
    qualityStandard: "B",
    deliveryFrom: d(1),
    deliveryTo: d(3),
    title: "Dragon fruit for regular stock",
    description: "Weekly stock for all stores.",
    scope: { kind: "ALL" },
    submissionDeadline: ago(3 * DAY),
    criteria,
    status: "AWARDED",
    createdAt: ago(8 * DAY),
    publishedAt: ago(7 * DAY),
    closedAt: ago(3 * DAY),
    history: [
      { at: ago(8 * DAY), by: "BUYER", action: "Draft created" },
      { at: ago(7 * DAY), by: "BUYER", action: "Published" },
      { at: ago(3 * DAY), by: "SYSTEM", action: "Closed at the submission deadline" },
      { at: ago(3 * DAY - HOUR), by: "BUYER", action: "Evaluation started" },
      { at: ago(2 * DAY), by: "BUYER", action: "Award confirmed", note: "2 proposals selected, 2,200 kg" },
    ],
  },
  {
    ...base,
    code: "DM-0569",
    crop: "Durian",
    variety: "Ri6",
    productDescription: "Ri6 durian, 2–4 kg, 80% ripe",
    quantity: 600,
    deliveryFrom: d(2),
    deliveryTo: d(4),
    title: "Ri6 durian trial",
    description: "Trial order of Ri6 durian for 5 stores.",
    scope: { kind: "ALL" },
    submissionDeadline: ago(2 * DAY),
    criteria: [],
    status: "NO_PROPOSAL",
    createdAt: ago(7 * DAY),
    publishedAt: ago(6 * DAY),
    closedAt: ago(2 * DAY),
    history: [
      { at: ago(7 * DAY), by: "BUYER", action: "Draft created" },
      { at: ago(6 * DAY), by: "BUYER", action: "Published" },
      { at: ago(2 * DAY), by: "SYSTEM", action: "Closed at the submission deadline", note: "No proposals received" },
    ],
  },
  {
    ...base,
    code: "DM-0560",
    crop: "Mango",
    productDescription: "Mango for juice bar",
    quantity: 500,
    deliveryFrom: d(-2),
    deliveryTo: d(-1),
    title: "Mango for the juice bar",
    description: "Juice-grade mango.",
    scope: { kind: "ALL" },
    submissionDeadline: ago(6 * DAY),
    criteria: [],
    status: "CANCELLED",
    cancelReason: "The juice bar opening was postponed.",
    createdAt: ago(10 * DAY),
    publishedAt: ago(9 * DAY),
    history: [
      { at: ago(10 * DAY), by: "BUYER", action: "Draft created" },
      { at: ago(9 * DAY), by: "BUYER", action: "Published" },
      { at: ago(7 * DAY), by: "BUYER", action: "Cancelled", note: "The juice bar opening was postponed." },
    ],
  },
];

const proposal = (p: Omit<Proposal, "negotiations" | "agreed" | "deliveryLocation" | "deliveryMethod"> & Partial<Proposal>): Proposal => ({
  deliveryLocation: DC,
  deliveryMethod: "Refrigerated truck, supplier arranges",
  negotiations: [],
  agreed: { price: p.unitPrice, quantity: p.quantity, terms: p.additionalTerms },
  ...p,
});

export const seedProposals: Proposal[] = [
  // DM-0598 (still receiving)
  proposal({ code: "PR-2210", demandCode: "DM-0598", supplier: "Hoa Phat Dragon Fruit Cooperative", lotCode: "SL-DF-104", quantity: 2000, unitPrice: 26_500, qualityDescription: "Grade A, 350–450 g, VietGAP", qualityEvidence: "DOCUMENT_VERIFIED", deliveryDate: d(4), evidence: [{ type: "Certificate", name: "VietGAP-HoaPhat-2026.pdf" }], status: "SUBMITTED", submittedAt: ago(20 * HOUR) }),
  proposal({ code: "PR-2214", demandCode: "DM-0598", supplier: "Ham Kiem Green Farm", lotCode: "SL-DF-215", quantity: 1500, unitPrice: 24_000, qualityDescription: "Grade B, 300–400 g", qualityEvidence: "SELF_DECLARED", deliveryDate: d(5), evidence: [], status: "SUBMITTED", submittedAt: ago(5 * HOUR) }),
  // DM-0592 (closed, ready to evaluate)
  proposal({ code: "PR-2190", demandCode: "DM-0592", supplier: "Thuan Nam Mango Growers", lotCode: "SL-MG-331", quantity: 1500, unitPrice: 38_000, qualityDescription: "Grade A, 420–500 g, VietGAP + GlobalG.A.P.", qualityEvidence: "DOCUMENT_VERIFIED", deliveryDate: d(3), evidence: [{ type: "Certificate", name: "GlobalGAP-ThuanNam.pdf" }, { type: "Photo", name: "orchard-2-harvest.jpg" }], status: "SUBMITTED", submittedAt: ago(2 * DAY) }),
  proposal({ code: "PR-2193", demandCode: "DM-0592", supplier: "Green Hills Farm", lotCode: "SL-MG-118", quantity: 1200, unitPrice: 34_500, qualityDescription: "Grade B, 380–450 g", qualityEvidence: "SELF_DECLARED", deliveryDate: d(4), evidence: [{ type: "Photo", name: "block-c.jpg" }], status: "SUBMITTED", submittedAt: ago(DAY + 4 * HOUR) }),
  proposal({ code: "PR-2196", demandCode: "DM-0592", supplier: "Thuan Nam Mango Growers", lotCode: "SL-MG-334", quantity: 900, unitPrice: 31_000, qualityDescription: "Cat Chu, grade B", qualityEvidence: "SELF_DECLARED", deliveryDate: d(3), evidence: [], status: "INVALID", invalidReason: "Lot variety Cat Chu does not match the demanded Cat Hoa Loc.", submittedAt: ago(DAY) }),
  // DM-0587 (under evaluation, negotiations running)
  proposal({
    code: "PR-2170",
    demandCode: "DM-0587",
    supplier: "Muong Man Pomelo Cooperative",
    lotCode: "SL-PO-140",
    quantity: 2000,
    unitPrice: 35_000,
    qualityDescription: "Grade A, 1.4–1.8 kg",
    qualityEvidence: "DOCUMENT_VERIFIED",
    deliveryDate: d(5),
    evidence: [{ type: "Certificate", name: "VietGAP-MuongMan.pdf" }],
    status: "UNDER_REVIEW",
    submittedAt: ago(3 * DAY),
    negotiations: [{ round: 1, by: "BUYER", price: 33_500, note: "Can you meet 33,500 for the full 2 t?", status: "PENDING", at: ago(2 * HOUR) }],
  }),
  proposal({
    code: "PR-2174",
    demandCode: "DM-0587",
    supplier: "Bac Binh Citrus Farm",
    lotCode: "SL-PO-110",
    quantity: 3000,
    unitPrice: 32_000,
    qualityDescription: "Grade B, 1.2–1.6 kg",
    qualityEvidence: "SELF_DECLARED",
    deliveryDate: d(6),
    evidence: [],
    status: "UNDER_REVIEW",
    submittedAt: ago(2 * DAY),
    negotiations: [
      { round: 1, by: "BUYER", price: 30_000, note: "30,000 if you deliver on day one of the window?", status: "COUNTERED", at: ago(18 * HOUR), respondedAt: ago(10 * HOUR) },
      { round: 2, by: "SUPPLIER", price: 31_000, terms: "Delivery on the first day of the window", note: "31,000 and we deliver on the first day.", status: "PENDING", at: ago(10 * HOUR) },
    ],
  }),
  proposal({ code: "PR-2178", demandCode: "DM-0587", supplier: "Muong Man Pomelo Cooperative", lotCode: "SL-PO-140", quantity: 800, unitPrice: 36_000, qualityDescription: "Grade A, gift boxes of 2", qualityEvidence: "DOCUMENT_VERIFIED", deliveryDate: d(7), evidence: [], status: "WITHDRAWN", submittedAt: ago(4 * DAY) }),
  // DM-0575 (awarded)
  proposal({ code: "PR-2150", demandCode: "DM-0575", supplier: "Ham Kiem Green Farm", lotCode: "SL-DF-215", quantity: 1200, unitPrice: 22_000, qualityDescription: "Grade B, 300–400 g", qualityEvidence: "SELF_DECLARED", deliveryDate: d(1), evidence: [], status: "SELECTED", submittedAt: ago(5 * DAY) }),
  proposal({
    code: "PR-2153",
    demandCode: "DM-0575",
    supplier: "Hoa Phat Dragon Fruit Cooperative",
    lotCode: "SL-DF-107",
    quantity: 1000,
    unitPrice: 25_500,
    qualityDescription: "Grade A white flesh",
    qualityEvidence: "DOCUMENT_VERIFIED",
    deliveryDate: d(3),
    evidence: [{ type: "Certificate", name: "VietGAP-HoaPhat-2026.pdf" }],
    status: "SELECTED",
    submittedAt: ago(4 * DAY),
    negotiations: [{ round: 1, by: "BUYER", price: 25_000, status: "ACCEPTED", at: ago(2 * DAY + 5 * HOUR), respondedAt: ago(2 * DAY + 2 * HOUR) }],
    agreed: { price: 25_000, quantity: 1000 },
  }),
  proposal({ code: "PR-2156", demandCode: "DM-0575", supplier: "Green Hills Farm", lotCode: "SL-MG-118", quantity: 800, unitPrice: 23_500, qualityDescription: "Grade C", qualityEvidence: "SELF_DECLARED", deliveryDate: d(2), evidence: [], status: "NOT_SELECTED", submittedAt: ago(4 * DAY) }),
];

export const seedAwardAllocations: AwardAllocation[] = [
  { id: "AA-701", demandCode: "DM-0575", proposalCode: "PR-2150", supplier: "Ham Kiem Green Farm", lotCode: "SL-DF-215", quantity: 1200, price: 22_000, negotiated: false, status: "CONFIRMED", createdAt: ago(2 * DAY), deadline: ago(DAY), respondedAt: ago(2 * DAY - 3 * HOUR) },
  { id: "AA-702", demandCode: "DM-0575", proposalCode: "PR-2153", supplier: "Hoa Phat Dragon Fruit Cooperative", lotCode: "SL-DF-107", quantity: 1000, price: 25_000, negotiated: true, status: "PENDING_SUPPLIER_CONFIRMATION", createdAt: ago(2 * HOUR), deadline: now + 22 * HOUR },
];

// ── B3.2 ──

export const seedAuctions: Auction[] = [
  { code: "AU-311", name: "Red-flesh dragon fruit, Plot 5", supplier: "Hoa Phat Dragon Fruit Cooperative", lotCode: "SL-DF-104", crop: "Dragon fruit", variety: "Red flesh", grade: "A", zone: "SC-BTH", quantity: 1500, minBidQuantity: 200, startingPrice: 25_000, startTime: ago(5 * HOUR), endTime: now + 3 * HOUR, deliveryLocation: "Hoa Phat packhouse, Ham Thuan Nam", deliveryTerms: "Ex-packhouse; buyer arranges pickup within 2 days", otherBidders: 4, status: "ACTIVE" },
  { code: "AU-314", name: "Booth 7 avocado, Hill 3", supplier: "Lam Ha Avocado Cooperative", lotCode: "SL-AV-077", crop: "Avocado", variety: "Booth 7", grade: "A", zone: "CH-LDG", quantity: 600, minBidQuantity: 100, startingPrice: 42_000, startTime: ago(DAY), endTime: now + 40 * MINUTE, deliveryLocation: "Delivered to buyer's DC in HCMC", deliveryTerms: "Refrigerated truck included", otherBidders: 7, status: "ACTIVE" },
  { code: "AU-318", name: "Da xanh pomelo, Plot 7", supplier: "Bac Binh Citrus Farm", lotCode: "SL-PO-110", crop: "Pomelo", variety: "Da xanh", grade: "B", zone: "SC-BTH", quantity: 1200, minBidQuantity: 300, startingPrice: 29_000, startTime: now + 5 * HOUR, endTime: now + 29 * HOUR, deliveryLocation: "Bac Binh farm gate", otherBidders: 0, status: "SCHEDULED" },
  { code: "AU-305", name: "Cat Hoa Loc mango, Orchard 2", supplier: "Thuan Nam Mango Growers", lotCode: "SL-MG-331", crop: "Mango", variety: "Cat Hoa Loc", grade: "A", zone: "SC-BTH", quantity: 1000, minBidQuantity: 200, startingPrice: 35_000, startTime: ago(2 * DAY), endTime: ago(6 * HOUR), endedAt: ago(6 * HOUR), endReason: "End time reached", deliveryLocation: "Delivered to buyer's DC in HCMC", otherBidders: 6, status: "PENDING_CONFIRMATION" },
  { code: "AU-298", name: "White-flesh dragon fruit", supplier: "Hoa Phat Dragon Fruit Cooperative", lotCode: "SL-DF-107", crop: "Dragon fruit", variety: "White flesh", grade: "A", zone: "SC-BTH", quantity: 800, minBidQuantity: 100, startingPrice: 23_000, startTime: ago(6 * DAY), endTime: ago(5 * DAY), endedAt: ago(5 * DAY + 2 * HOUR), endReason: "Ended early by the supplier", deliveryLocation: "Hoa Phat packhouse", otherBidders: 3, status: "COMPLETED" },
  { code: "AU-301", name: "Cat Chu mango, Orchard 4", supplier: "Thuan Nam Mango Growers", lotCode: "SL-MG-334", crop: "Mango", variety: "Cat Chu", grade: "B", zone: "SC-BTH", quantity: 600, minBidQuantity: 100, startingPrice: 27_000, startTime: ago(4 * DAY), endTime: ago(3 * DAY), endedAt: ago(3 * DAY), endReason: "End time reached", deliveryLocation: "Farm gate", otherBidders: 5, status: "COMPLETED" },
  { code: "AU-322", name: "Ri6 durian, Garden 2", description: "Tree-ripened Ri6, cut to order the morning of pickup.", supplier: "Cai Lay Durian Garden", lotCode: "SL-DU-501", crop: "Durian", variety: "Ri6", grade: "A", zone: "MK-CTO", quantity: 800, minBidQuantity: 100, startingPrice: 92_000, otherBidders: 6, startTime: ago(7 * HOUR), endTime: now + 5 * HOUR, deliveryLocation: "Delivered to buyer's DC in HCMC", deliveryTerms: "Refrigerated truck included; buyer inspects on arrival", status: "ACTIVE" },
  { code: "AU-325", name: "Cat Hoa Loc mango, Block 6", description: "VietGAP block, hand-picked at 85% maturity.", supplier: "Cao Lanh Mango Cooperative", lotCode: "SL-MG-412", crop: "Mango", variety: "Cat Hoa Loc", grade: "A", zone: "MK-CTO", quantity: 1500, minBidQuantity: 250, startingPrice: 33_000, otherBidders: 9, startTime: ago(3 * HOUR), endTime: now + 26 * HOUR, deliveryLocation: "Cao Lanh packhouse", deliveryTerms: "Ex-packhouse; pickup within 2 days", status: "ACTIVE" },
  { code: "AU-328", name: "Red-flesh dragon fruit, Plot 2", supplier: "Cho Gao Dragon Fruit Co-op", lotCode: "SL-DF-322", crop: "Dragon fruit", variety: "Red flesh", grade: "A", zone: "MK-CTO", quantity: 900, minBidQuantity: 150, startingPrice: 24_500, otherBidders: 3, startTime: ago(2 * HOUR), endTime: now + 9 * HOUR, deliveryLocation: "Cho Gao farm gate", deliveryTerms: "Buyer arranges pickup", status: "ACTIVE" },
  { code: "AU-330", name: "Nam Roi pomelo, Orchard 3", supplier: "Cai Lay Pomelo Farm", lotCode: "SL-PO-205", crop: "Pomelo", variety: "Nam Roi", grade: "A", zone: "MK-CTO", quantity: 600, minBidQuantity: 100, startingPrice: 33_500, startTime: now + 20 * HOUR, endTime: now + 44 * HOUR, deliveryLocation: "Cai Lay farm gate", status: "SCHEDULED" },
  { code: "AU-287", name: "Da xanh pomelo, Plot 3", supplier: "Muong Man Pomelo Cooperative", lotCode: "SL-PO-140", crop: "Pomelo", variety: "Da xanh", grade: "A", zone: "SC-BTH", quantity: 1200, minBidQuantity: 200, startingPrice: 31_500, otherBidders: 8, startTime: ago(9 * DAY), endTime: ago(8 * DAY), endedAt: ago(8 * DAY), endReason: "End time reached", deliveryLocation: "Delivered to buyer's DC in HCMC", deliveryTerms: "Refrigerated truck included", status: "COMPLETED" },
];

export const seedBids: Bid[] = [
  { code: "BID-9120", auctionCode: "AU-311", price: 26_500, quantity: 800, deliveryPreference: "Pickup on day 1", status: "SUBMITTED", submittedAt: ago(3 * HOUR), history: [{ at: ago(4 * HOUR), by: "BUYER", action: "Bid submitted", note: "26,000 VND/kg × 800 kg" }, { at: ago(3 * HOUR), by: "BUYER", action: "Bid updated", note: "26,500 VND/kg × 800 kg" }] },
  { code: "BID-9081", auctionCode: "AU-305", price: 37_000, quantity: 600, status: "ACCEPTED", submittedAt: ago(DAY), history: [{ at: ago(DAY), by: "BUYER", action: "Bid submitted", note: "37,000 VND/kg × 600 kg" }, { at: ago(5 * HOUR), by: "SUPPLIER", action: "Bid selected", note: "500 kg allocated" }] },
  { code: "BID-9002", auctionCode: "AU-298", price: 24_500, quantity: 500, status: "CONFIRMED", submittedAt: ago(5 * DAY + 6 * HOUR), history: [{ at: ago(5 * DAY + 6 * HOUR), by: "BUYER", action: "Bid submitted" }, { at: ago(5 * DAY), by: "SUPPLIER", action: "Bid selected", note: "500 kg" }, { at: ago(4 * DAY + 20 * HOUR), by: "BUYER", action: "Result confirmed" }] },
  { code: "BID-9040", auctionCode: "AU-301", price: 27_500, quantity: 400, status: "REJECTED", submittedAt: ago(3 * DAY + 5 * HOUR), history: [{ at: ago(3 * DAY + 5 * HOUR), by: "BUYER", action: "Bid submitted" }, { at: ago(2 * DAY + 20 * HOUR), by: "SUPPLIER", action: "Not selected" }] },
  { code: "BID-9150", auctionCode: "AU-322", price: 94_000, quantity: 300, deliveryPreference: "Morning delivery, before 08:00", conditions: "Fruit cut within 24 h of pickup", status: "SUBMITTED", submittedAt: ago(2 * HOUR), history: [{ at: ago(2 * HOUR), by: "BUYER", action: "Bid submitted", note: "94,000 VND/kg × 300 kg" }] },
  { code: "BID-9155", auctionCode: "AU-325", price: 34_200, quantity: 500, deliveryPreference: "Pickup on day 2", conditions: "Packed in 5 kg cartons", status: "SUBMITTED", submittedAt: ago(HOUR), history: [{ at: ago(2 * HOUR), by: "BUYER", action: "Bid submitted", note: "33,800 VND/kg × 500 kg" }, { at: ago(HOUR), by: "BUYER", action: "Bid updated", note: "34,200 VND/kg × 500 kg" }] },
  { code: "BID-8955", auctionCode: "AU-287", price: 32_800, quantity: 700, status: "CONFIRMED", submittedAt: ago(8 * DAY + 20 * HOUR), history: [{ at: ago(8 * DAY + 20 * HOUR), by: "BUYER", action: "Bid submitted", note: "32,800 VND/kg × 700 kg" }, { at: ago(8 * DAY), by: "SUPPLIER", action: "Bid selected", note: "700 kg allocated" }, { at: ago(7 * DAY + 22 * HOUR), by: "BUYER", action: "Result confirmed" }] },
];

export const seedAuctionAllocations: AuctionAllocation[] = [
  { id: "AL-5301", auctionCode: "AU-305", bidCode: "BID-9081", quantity: 500, acceptedPrice: 37_000, deadline: now + 18 * HOUR, status: "PENDING_CONFIRMATION", createdAt: ago(5 * HOUR) },
  { id: "AL-5280", auctionCode: "AU-298", bidCode: "BID-9002", quantity: 500, acceptedPrice: 24_500, deadline: ago(4 * DAY), status: "CONFIRMED", createdAt: ago(5 * DAY), respondedAt: ago(4 * DAY + 20 * HOUR) },
  { id: "AL-5266", auctionCode: "AU-287", bidCode: "BID-8955", quantity: 700, acceptedPrice: 32_800, deadline: ago(7 * DAY), status: "CONFIRMED", createdAt: ago(8 * DAY), respondedAt: ago(7 * DAY + 22 * HOUR) },
];

// ── B3.3 ──

const history = (at: number, action: string, note?: string) => ({ at, by: "BUYER" as const, action, note });

export const seedBuyOrders: BuyOrder[] = [
  { code: "BO-1042", crop: "Dragon fruit", variety: "Red flesh", grade: "A", requested: 1500, remaining: 1500, unit: "kg", maxPrice: 27_000, certifications: ["VietGAP"], deliveryLocation: DC, zone: "SE-HCM", deliveryStart: d(1), deliveryEnd: d(3), timeInForce: "DAY", priorityTime: ago(50 * MINUTE), status: "OPEN", createdAt: ago(50 * MINUTE), history: [history(ago(50 * MINUTE), "CREATED")] },
  { code: "BO-1039", crop: "Mango", grade: "B", requested: 2000, remaining: 800, unit: "kg", maxPrice: 33_000, certifications: [], deliveryLocation: DC, zone: "SE-HCM", deliveryStart: d(1), deliveryEnd: d(5), timeInForce: "GTC", validUntil: d(5), priorityTime: ago(2 * DAY), status: "PARTIALLY_FILLED", createdAt: ago(2 * DAY), history: [history(ago(2 * DAY), "CREATED"), { at: ago(DAY + 3 * HOUR), by: "SYSTEM", action: "PARTIALLY_FILLED", note: "700 kg in yesterday's afternoon session" }, { at: ago(3 * HOUR), by: "SYSTEM", action: "PARTIALLY_FILLED", note: "500 kg in today's last session" }] },
  { code: "BO-1031", crop: "Pomelo", variety: "Da xanh", grade: "A", requested: 1000, remaining: 0, unit: "kg", maxPrice: 36_000, certifications: [], deliveryLocation: DC, zone: "SE-HCM", deliveryStart: d(-1), deliveryEnd: d(2), timeInForce: "GTC", validUntil: d(2), priorityTime: ago(3 * DAY), status: "FILLED", createdAt: ago(3 * DAY), history: [history(ago(3 * DAY), "CREATED"), { at: ago(2 * DAY + 6 * HOUR), by: "SYSTEM", action: "FILLED", note: "1,000 kg at 34,500" }] },
  { code: "BO-1027", crop: "Avocado", grade: "A", requested: 400, remaining: 400, unit: "kg", maxPrice: 39_000, certifications: [], deliveryLocation: DC, zone: "SE-HCM", deliveryStart: d(-1), deliveryEnd: d(1), timeInForce: "DAY", priorityTime: ago(DAY + 5 * HOUR), status: "EXPIRED", createdAt: ago(DAY + 5 * HOUR), history: [history(ago(DAY + 5 * HOUR), "CREATED"), { at: ago(DAY - 8 * HOUR), by: "SYSTEM", action: "EXPIRED", note: "End of the trading day, nothing matched below 39,000" }] },
  { code: "BO-1020", crop: "Dragon fruit", grade: "B", requested: 600, remaining: 600, unit: "kg", maxPrice: 21_000, certifications: [], deliveryLocation: DC, zone: "SE-HCM", deliveryStart: d(-3), deliveryEnd: d(-1), timeInForce: "DAY", priorityTime: ago(4 * DAY), status: "CANCELLED", createdAt: ago(4 * DAY), history: [history(ago(4 * DAY), "CREATED"), history(ago(4 * DAY - HOUR), "CANCELLED", "Covered by a procurement award")] },
];

/** Everyone else's open orders in the book. Sell orders are the market board's rows, so their asking prices are public; buy orders only count as demand, without owner or price. */
export const seedBook: BookOrder[] = [
  { code: "SO-5501", side: "SELL", owner: "Hoa Phat Dragon Fruit Cooperative", lotCode: "SL-DF-104", crop: "Dragon fruit", variety: "Red flesh", grade: "A", zone: "SC-BTH", remaining: 1100, limitPrice: 25_800, certifications: ["VietGAP"], from: d(0), until: d(6), priorityTime: ago(6 * HOUR) },
  { code: "SO-5504", side: "SELL", owner: "Ham Kiem Green Farm", lotCode: "SL-DF-215", crop: "Dragon fruit", variety: "Red flesh", grade: "B", zone: "SC-BTH", remaining: 1200, limitPrice: 21_500, certifications: [], from: d(1), until: d(7), priorityTime: ago(5 * HOUR) },
  { code: "SO-5510", side: "SELL", owner: "Thuan Nam Mango Growers", lotCode: "SL-MG-334", crop: "Mango", variety: "Cat Chu", grade: "B", zone: "SC-BTH", remaining: 900, limitPrice: 30_500, certifications: ["VietGAP"], from: d(1), until: d(7), priorityTime: ago(DAY) },
  { code: "SO-5512", side: "SELL", owner: "Green Hills Farm", lotCode: "SL-MG-118", crop: "Mango", variety: "Cat Hoa Loc", grade: "B", zone: "SC-BTH", remaining: 600, limitPrice: 32_000, certifications: [], from: d(1), until: d(6), priorityTime: ago(4 * HOUR) },
  { code: "SO-5520", side: "SELL", owner: "Lam Ha Avocado Cooperative", lotCode: "SL-AV-079", crop: "Avocado", variety: "034", grade: "B", zone: "CH-LDG", remaining: 600, limitPrice: 36_000, certifications: [], from: d(5), until: d(11), priorityTime: ago(2 * HOUR) },
  { code: "BX-3301", side: "BUY", owner: "Mekong Export Co.", crop: "Dragon fruit", variety: "Red flesh", grade: "A", zone: "SE-HCM", remaining: 800, limitPrice: 27_500, certifications: ["VietGAP"], from: d(1), until: d(4), priorityTime: ago(3 * HOUR) },
  { code: "BX-3307", side: "BUY", owner: "Saigon Fresh Mart", crop: "Mango", grade: "B", zone: "SE-HCM", remaining: 500, limitPrice: 31_000, certifications: [], from: d(1), until: d(4), priorityTime: ago(90 * MINUTE) },
  // Offers for the other published lots, and for the new ones.
  { code: "SO-5502", side: "SELL", owner: "Hoa Phat Dragon Fruit Cooperative", lotCode: "SL-DF-107", crop: "Dragon fruit", variety: "White flesh", grade: "A", zone: "SC-BTH", remaining: 2200, limitPrice: 24_800, certifications: ["VietGAP"], from: d(0), until: d(7), priorityTime: ago(7 * HOUR) },
  { code: "SO-5506", side: "SELL", owner: "Cho Gao Dragon Fruit Co-op", lotCode: "SL-DF-318", crop: "Dragon fruit", variety: "Red flesh", grade: "B", zone: "MK-CTO", remaining: 1500, limitPrice: 21_900, certifications: [], from: d(0), until: d(5), priorityTime: ago(3 * HOUR) },
  { code: "SO-5507", side: "SELL", owner: "Cho Gao Dragon Fruit Co-op", lotCode: "SL-DF-322", crop: "Dragon fruit", variety: "Red flesh", grade: "A", zone: "MK-CTO", remaining: 1200, limitPrice: 26_400, certifications: ["VietGAP", "GlobalG.A.P."], from: d(1), until: d(6), priorityTime: ago(150 * MINUTE) },
  { code: "SO-5511", side: "SELL", owner: "Thuan Nam Mango Growers", lotCode: "SL-MG-331", crop: "Mango", variety: "Cat Hoa Loc", grade: "A", zone: "SC-BTH", remaining: 1000, limitPrice: 36_200, certifications: ["VietGAP", "GlobalG.A.P."], from: d(0), until: d(6), priorityTime: ago(9 * HOUR) },
  { code: "SO-5514", side: "SELL", owner: "Cao Lanh Mango Cooperative", lotCode: "SL-MG-412", crop: "Mango", variety: "Cat Hoa Loc", grade: "A", zone: "MK-CTO", remaining: 2000, limitPrice: 35_400, certifications: ["VietGAP"], from: d(0), until: d(8), priorityTime: ago(5 * HOUR) },
  { code: "SO-5515", side: "SELL", owner: "Cao Lanh Mango Cooperative", lotCode: "SL-MG-418", crop: "Mango", variety: "Cat Chu", grade: "B", zone: "MK-CTO", remaining: 1800, limitPrice: 29_800, certifications: [], from: d(1), until: d(6), priorityTime: ago(100 * MINUTE) },
  { code: "SO-5530", side: "SELL", owner: "Muong Man Pomelo Cooperative", lotCode: "SL-PO-140", crop: "Pomelo", variety: "Da xanh", grade: "A", zone: "SC-BTH", remaining: 1500, limitPrice: 34_800, certifications: ["VietGAP"], from: d(1), until: d(9), priorityTime: ago(8 * HOUR) },
  { code: "SO-5531", side: "SELL", owner: "Bac Binh Citrus Farm", lotCode: "SL-PO-110", crop: "Pomelo", variety: "Da xanh", grade: "B", zone: "SC-BTH", remaining: 2200, limitPrice: 29_500, certifications: [], from: d(4), until: d(14), priorityTime: ago(2 * DAY) },
  { code: "SO-5533", side: "SELL", owner: "Cai Lay Pomelo Farm", lotCode: "SL-PO-205", crop: "Pomelo", variety: "Nam Roi", grade: "A", zone: "MK-CTO", remaining: 1000, limitPrice: 36_500, certifications: ["VietGAP"], from: d(0), until: d(8), priorityTime: ago(70 * MINUTE) },
  { code: "SO-5521", side: "SELL", owner: "Lam Ha Avocado Cooperative", lotCode: "SL-AV-077", crop: "Avocado", variety: "Booth 7", grade: "A", zone: "CH-LDG", remaining: 800, limitPrice: 43_500, certifications: ["VietGAP"], from: d(2), until: d(9), priorityTime: ago(11 * HOUR) },
  { code: "SO-5540", side: "SELL", owner: "Cai Lay Durian Garden", lotCode: "SL-DU-501", crop: "Durian", variety: "Ri6", grade: "A", zone: "MK-CTO", remaining: 1000, limitPrice: 98_000, certifications: ["VietGAP"], from: d(0), until: d(2), priorityTime: ago(4 * HOUR) },
  { code: "SO-5542", side: "SELL", owner: "Dinh Quan Durian Cooperative", lotCode: "SL-DU-504", crop: "Durian", variety: "Monthong", grade: "A", zone: "SE-DNI", remaining: 2000, limitPrice: 112_000, certifications: ["VietGAP", "GlobalG.A.P."], from: d(1), until: d(5), priorityTime: ago(6 * HOUR) },
  { code: "SO-5543", side: "SELL", owner: "Dinh Quan Durian Cooperative", lotCode: "SL-DU-507", crop: "Durian", variety: "Ri6", grade: "B", zone: "SE-DNI", remaining: 900, limitPrice: 84_500, certifications: [], from: d(0), until: d(1), priorityTime: ago(45 * MINUTE) },
  // Other buyers' waiting orders: they only show on the board as demand, without name or price.
  { code: "BX-3302", side: "BUY", owner: "Saigon Fresh Kitchen", crop: "Avocado", variety: "Booth 7", grade: "A", zone: "SE-HCM", remaining: 500, limitPrice: 44_000, certifications: ["VietGAP"], from: d(2), until: d(5), priorityTime: ago(2 * HOUR) },
  { code: "BX-3305", side: "BUY", owner: "FreshWay Markets", crop: "Mango", variety: "Cat Hoa Loc", grade: "A", zone: "SE-HCM", remaining: 1200, limitPrice: 36_500, certifications: ["VietGAP"], from: d(1), until: d(5), priorityTime: ago(4 * HOUR) },
  { code: "BX-3306", side: "BUY", owner: "Mekong Mart", crop: "Pomelo", variety: "Da xanh", grade: "A", zone: "SE-HCM", remaining: 900, limitPrice: 35_000, certifications: [], from: d(1), until: d(6), priorityTime: ago(5 * HOUR) },
  { code: "BX-3308", side: "BUY", owner: "Phu Tho Wholesale Market", crop: "Dragon fruit", grade: "B", zone: "SE-HCM", remaining: 1500, limitPrice: 22_000, certifications: [], from: d(1), until: d(4), priorityTime: ago(6 * HOUR) },
  { code: "BX-3309", side: "BUY", owner: "Binh Duong School Meals", crop: "Pomelo", grade: "B", zone: "SE-HCM", remaining: 1200, limitPrice: 29_500, certifications: [], from: d(2), until: d(7), priorityTime: ago(DAY) },
  { code: "BX-3310", side: "BUY", owner: "Da Lat Fresh Mart", crop: "Durian", variety: "Ri6", grade: "A", zone: "SE-HCM", remaining: 2200, limitPrice: 100_000, certifications: [], from: d(0), until: d(3), priorityTime: ago(3 * HOUR) },
  { code: "BX-3311", side: "BUY", owner: "Mekong Export Co.", crop: "Durian", variety: "Monthong", grade: "A", zone: "SE-HCM", remaining: 1600, limitPrice: 115_000, certifications: ["VietGAP"], from: d(1), until: d(5), priorityTime: ago(7 * HOUR) },
  { code: "BX-3312", side: "BUY", owner: "Saigon Fresh DC", crop: "Durian", variety: "Ri6", grade: "B", zone: "SE-HCM", remaining: 900, limitPrice: 85_000, certifications: [], from: d(0), until: d(2), priorityTime: ago(90 * MINUTE) },
  { code: "BX-3313", side: "BUY", owner: "Saigon Fresh DC", crop: "Mango", grade: "B", zone: "SE-HCM", remaining: 1500, limitPrice: 31_500, certifications: [], from: d(1), until: d(5), priorityTime: ago(8 * HOUR) },
  { code: "BX-3314", side: "BUY", owner: "Da Lat Fresh Mart", crop: "Avocado", grade: "A", zone: "SE-HCM", remaining: 700, limitPrice: 43_000, certifications: [], from: d(2), until: d(6), priorityTime: ago(10 * HOUR) },
];

const yesterday = slotsOn(d(-1));
const todaySlots = slotsOn(today);

export const seedSessions: MatchingSession[] = [
  ...yesterday.map((slot, index) => ({ ...slot, status: "COMPLETED" as const, buyOrders: [14, 11, 9][index], sellOrders: [12, 10, 8][index], matchedQuantity: [8200, 5400, 3900][index] })),
  ...todaySlots.filter((slot) => slot.scheduled < now).map((slot) => ({ ...slot, status: "COMPLETED" as const, buyOrders: 12, sellOrders: 10, matchedQuantity: 6100 })),
];

const lastToday = seedSessions[seedSessions.length - 1];

/** Earlier sessions of each group, oldest first, so the market page can show a trend. */
const priceHistory = (crop: string, variety: string | undefined, grade: "A" | "B", values: number[]): ClearingPrice[] =>
  values.map((price, index) => {
    const slot = slotsOn(d(-4 + Math.floor(index / 2)))[index % 2 === 0 ? 0 : 2];
    return { sessionCode: slot.code, crop, variety, grade, zone: "SE-HCM", price, volume: 400 + ((index * 370) % 1600), at: slot.scheduled };
  });

export const seedPrices: ClearingPrice[] = [
  ...priceHistory("Mango", undefined, "B", [30_200, 30_600, 30_400, 31_000, 31_200, 30_900]),
  ...priceHistory("Dragon fruit", "Red flesh", "A", [27_400, 27_100, 26_800, 26_900, 26_500, 26_400]),
  ...priceHistory("Avocado", undefined, "A", [41_000, 41_500, 42_000, 41_800, 42_400, 42_600]),
  ...priceHistory("Pomelo", "Da xanh", "A", [33_000, 33_400, 33_800, 34_000, 34_200, 34_300]),
  ...priceHistory("Mango", "Cat Hoa Loc", "A", [34_800, 35_100, 35_400, 35_200, 35_900, 36_100, 35_800, 36_300]),
  ...priceHistory("Dragon fruit", "White flesh", "A", [24_200, 24_500, 24_300, 24_700, 24_900, 25_100, 24_800, 25_000]),
  ...priceHistory("Dragon fruit", "Red flesh", "B", [21_200, 21_000, 21_400, 21_800, 21_600, 21_300, 21_100, 20_900]),
  ...priceHistory("Pomelo", "Da xanh", "B", [28_400, 28_800, 29_000, 29_300, 29_100, 29_600, 29_900, 30_200]),
  ...priceHistory("Avocado", undefined, "B", [34_500, 34_900, 35_300, 35_100, 35_800, 36_200, 36_000, 35_700]),
  ...priceHistory("Durian", "Ri6", "A", [92_000, 94_000, 95_500, 97_000, 96_500, 99_000, 101_000, 103_500]),
  ...priceHistory("Durian", "Ri6", "B", [80_000, 81_500, 83_000, 82_000, 84_500, 85_500, 86_000, 85_200]),
  ...priceHistory("Durian", "Monthong", "A", [108_000, 109_500, 111_000, 110_000, 112_500, 113_000, 114_500, 113_800]),
  { sessionCode: yesterday[0].code, crop: "Pomelo", variety: "Da xanh", grade: "A", zone: "SE-HCM", price: 34_500, volume: 1000, at: yesterday[0].scheduled },
  { sessionCode: yesterday[1].code, crop: "Dragon fruit", variety: "Red flesh", grade: "A", zone: "SE-HCM", price: 26_200, volume: 2400, at: yesterday[1].scheduled },
  { sessionCode: yesterday[2].code, crop: "Mango", grade: "B", zone: "SE-HCM", price: 31_500, volume: 700, at: yesterday[2].scheduled },
  { sessionCode: lastToday.code, crop: "Mango", grade: "B", zone: "SE-HCM", price: 31_800, volume: 500, at: lastToday.scheduled },
  { sessionCode: lastToday.code, crop: "Dragon fruit", variety: "Red flesh", grade: "A", zone: "SE-HCM", price: 26_000, volume: 1800, at: lastToday.scheduled },
  { sessionCode: lastToday.code, crop: "Avocado", grade: "A", zone: "SE-HCM", price: 43_000, volume: 300, at: lastToday.scheduled },
];

export const seedMatches: MatchResult[] = [
  { code: "MR-8840", sessionCode: lastToday.code, buyOrderCode: "BO-1039", sellOrderCode: "SO-5498", supplier: "Thuan Nam Mango Growers", lotCode: "SL-MG-334", crop: "Mango", variety: "Cat Chu", grade: "B", quantity: 500, clearingPrice: 31_800, total: 500 * 31_800, buyer: "PENDING", supplierSide: "CONFIRMED", status: "PARTIALLY_CONFIRMED", deadline: lastToday.scheduled + 24 * HOUR, matchedAt: lastToday.scheduled },
  { code: "MR-8791", sessionCode: yesterday[2].code, buyOrderCode: "BO-1039", sellOrderCode: "SO-5470", supplier: "Green Hills Farm", lotCode: "SL-MG-118", crop: "Mango", variety: "Cat Hoa Loc", grade: "B", quantity: 700, clearingPrice: 31_500, total: 700 * 31_500, buyer: "CONFIRMED", supplierSide: "CONFIRMED", status: "CONFIRMED", deadline: yesterday[2].scheduled + 24 * HOUR, matchedAt: yesterday[2].scheduled, confirmedAt: yesterday[2].scheduled + 2 * HOUR },
  { code: "MR-8702", sessionCode: yesterday[0].code, buyOrderCode: "BO-1031", sellOrderCode: "SO-5433", supplier: "Muong Man Pomelo Cooperative", lotCode: "SL-PO-140", crop: "Pomelo", variety: "Da xanh", grade: "A", quantity: 1000, clearingPrice: 34_500, total: 1000 * 34_500, buyer: "CONFIRMED", supplierSide: "CONFIRMED", status: "CONFIRMED", deadline: yesterday[0].scheduled + 24 * HOUR, matchedAt: yesterday[0].scheduled, confirmedAt: yesterday[0].scheduled + HOUR },
];

// ── Transactions ──

export const seedTransactions: Transaction[] = [
  { code: "TX-3011", mechanism: "ORDER_MATCHING", sourceRef: "MR-8702", sourceParent: "BO-1031", supplier: "Muong Man Pomelo Cooperative", lotCode: "SL-PO-140", crop: "Pomelo", variety: "Da xanh", quantity: 1000, unit: "kg", price: 34_500, total: 34_500_000, qualityTerms: "Grade A, document-verified", deliveryTerms: `To ${DC}, ${formatDateRange(d(-1), d(2))}`, buyerConfirmedAt: yesterday[0].scheduled + 30 * MINUTE, supplierConfirmedAt: yesterday[0].scheduled + HOUR, status: "ACTIVE", createdAt: yesterday[0].scheduled + HOUR},
  { code: "TX-3008", mechanism: "BUYER_LED_PROCUREMENT", sourceRef: "AA-701", sourceParent: "DM-0575", supplier: "Ham Kiem Green Farm", lotCode: "SL-DF-215", crop: "Dragon fruit", variety: "Red flesh", quantity: 1200, unit: "kg", price: 22_000, total: 26_400_000, qualityTerms: "Grade B, 300–400 g, self-declared", deliveryTerms: `To ${DC} on ${formatDate(d(1))}`, buyerConfirmedAt: ago(2 * DAY), supplierConfirmedAt: ago(2 * DAY - 3 * HOUR), status: "PENDING_CONTRACT", createdAt: ago(2 * DAY - 3 * HOUR)},
  { code: "TX-3002", mechanism: "SUPPLIER_LED_AUCTION", sourceRef: "AL-5266", sourceParent: "AU-287", supplier: "Muong Man Pomelo Cooperative", lotCode: "SL-PO-140", crop: "Pomelo", variety: "Da xanh", quantity: 700, unit: "kg", price: 32_800, total: 22_960_000, qualityTerms: "Grade A, document-verified", deliveryTerms: "Delivered to GreenBasket DC, refrigerated truck", buyerConfirmedAt: ago(7 * DAY + 22 * HOUR), supplierConfirmedAt: ago(8 * DAY), status: "COMPLETED", createdAt: ago(7 * DAY + 22 * HOUR) },
  { code: "TX-3004", mechanism: "SUPPLIER_LED_AUCTION", sourceRef: "AL-5280", sourceParent: "AU-298", supplier: "Hoa Phat Dragon Fruit Cooperative", lotCode: "SL-DF-107", crop: "Dragon fruit", variety: "White flesh", quantity: 500, unit: "kg", price: 24_500, total: 12_250_000, qualityTerms: "Grade A, document-verified", deliveryTerms: "Ex-packhouse, Ham Thuan Nam", buyerConfirmedAt: ago(4 * DAY + 20 * HOUR), supplierConfirmedAt: ago(5 * DAY), status: "COMPLETED", createdAt: ago(4 * DAY + 20 * HOUR) },
  { code: "TX-3013", mechanism: "ORDER_MATCHING", sourceRef: "MR-8791", sourceParent: "BO-1039", supplier: "Green Hills Farm", lotCode: "SL-MG-118", crop: "Mango", variety: "Cat Hoa Loc", quantity: 700, unit: "kg", price: 31_500, total: 22_050_000, qualityTerms: "Grade B, self-declared", deliveryTerms: `To ${DC}, ${formatDateRange(d(1), d(5))}`, buyerConfirmedAt: yesterday[2].scheduled + HOUR, supplierConfirmedAt: yesterday[2].scheduled + 2 * HOUR, status: "PENDING_TERM_SHEET", createdAt: yesterday[2].scheduled + 2 * HOUR },
];
