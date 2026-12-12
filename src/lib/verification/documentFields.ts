// What each document asks for, typed in instead of uploaded. Mirrors DocumentFields.java on the backend.
// A document asks only for what is printed on it and not already in the profile: names, the citizen ID number,
// the enterprise or tax code, the representative and the PUC code are entered once, in the profile.

export type FieldKind = "text" | "long" | "date" | "id" | "choice";
export type DocField = { key: string; label: string; kind: FieldKind; required: boolean; placeholder?: string; options?: { value: string; label: string }[] };

const req = (key: string, label: string, placeholder?: string): DocField => ({ key, label, kind: "text", required: true, placeholder });
const opt = (key: string, label: string, placeholder?: string): DocField => ({ key, label, kind: "text", required: false, placeholder });
const date = (key: string, label: string, required: boolean): DocField => ({ key, label, kind: "date", required });
const note = (key: string, label: string, required: boolean, placeholder?: string): DocField => ({ key, label, kind: "long", required, placeholder });
const id = (key: string, label: string): DocField => ({ key, label, kind: "id", required: true, placeholder: "12 digits" });
const choice = (key: string, label: string, options: Record<string, string>): DocField => ({ key, label, kind: "choice", required: true, options: Object.entries(options).map(([value, text]) => ({ value, label: text })) });

const CITIZEN_ID_CARD = [date("dateOfBirth", "Date of birth", true), date("issueDate", "ID issued on", true), req("issuedBy", "ID issued by", "Police Dept. for Administrative Management…"), date("expiryDate", "ID valid until", false)];
const OTHER = [req("title", "Document name"), opt("referenceNo", "Number"), opt("issuedBy", "Issued by"), date("issueDate", "Issue date", false), note("note", "Details", false)];
const TAX = [req("taxOffice", "Tax office"), date("issueDate", "Issue date", false)];

export const DOCUMENT_FIELDS: Record<string, DocField[]> = {
  // Supplier identity
  IDENTITY_CARD: CITIZEN_ID_CARD,
  HOUSEHOLD_BUSINESS_CERT: [req("issuedBy", "Registered at", "Commune People's Committee"), date("firstIssueDate", "First registered on", true), note("businessLines", "Business lines", true, "e.g. Growing and trading fruit"), opt("capital", "Business capital (VND)")],
  COOPERATIVE_CERT: [req("issuedBy", "Registered at", "Dept. of Finance – province"), date("firstIssueDate", "First registered on", true), note("businessLines", "Business lines", true), opt("charterCapital", "Charter capital (VND)"), opt("memberCount", "Members")],
  BUSINESS_REGISTRATION_CERT: [
    choice("enterpriseType", "Enterprise type", { SOLE_LLC: "Single-member LLC", MULTI_LLC: "Multi-member LLC", JOINT_STOCK: "Joint stock company", PRIVATE: "Private enterprise", PARTNERSHIP: "Partnership" }),
    req("issuedBy", "Registered at", "Dept. of Finance – province"),
    date("firstIssueDate", "First registered on", true),
    req("charterCapital", "Charter capital (VND)"),
  ],
  TAX_DOCUMENT: TAX,
  OTHER,
  // Production area
  // What the coordinator looks up: the document's number and who holds it. The kind of proof follows the
  // area's ownership type; leases and farming contracts also end on a date.
  LAND_USE_PROOF: [req("documentNo", "Document number"), req("holderName", "Holder"), date("validUntil", "Valid until", false)],
  PUC_CERTIFICATE: [req("issuedBy", "Issued by", "Provincial plant protection sub-dept."), date("issueDate", "Issue date", true)],
  // The standard follows the crops' method.
  PRODUCTION_STANDARD_CERT: [req("certificateNo", "Certificate number"), req("certifiedBy", "Certified by"), date("validUntil", "Valid until", true)],
  CULTIVATION_PROOF: [req("title", "Record"), opt("referenceNo", "Number"), note("note", "Details", true)],
  FIELD_INSPECTION_REPORT: [req("inspector", "Inspector"), date("inspectionDate", "Inspection date", true), note("note", "Findings", true)],
  // Buyer
  BUSINESS_REGISTRATION: [req("issuedBy", "Registered at", "Dept. of Finance – province"), date("firstIssueDate", "First registered on", true), opt("charterCapital", "Charter capital (VND)")],
  REPRESENTATIVE_DOCUMENT: [id("idNumber", "Citizen ID number"), ...CITIZEN_ID_CARD],
  AUTHORIZATION_DOCUMENT: [req("documentNo", "Document number"), req("authorizedBy", "Authorized by"), date("issueDate", "Signed on", true), date("validUntil", "Valid until", true), note("scope", "Scope of authority", true)],
};

export const fieldsOf = (type: string) => DOCUMENT_FIELDS[type] ?? OTHER;

/** Required fields left empty, by key. */
export function missingFields(type: string, values: Record<string, string>) {
  return fieldsOf(type).filter((field) => field.required && !values[field.key]?.trim()).map((field) => field.key);
}

/** How a value reads: the option's label for a choice. */
export function displayValue(field: DocField, value: string) {
  return field.options?.find((option) => option.value === value)?.label ?? value;
}
