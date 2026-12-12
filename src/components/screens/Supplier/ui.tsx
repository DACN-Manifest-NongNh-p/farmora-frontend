// Small components shared by the supplier pages (labels and helpers are in labels.ts). The building
// blocks themselves (Pill, Field, PageHead, Tabs…) are the buyer area's, so both sides look the same.
import { Link } from "react-router-dom";
import { Lock, ShieldAlert } from "lucide-react";
import { sellingBlockers, useSupplierData } from "./model/store";

/** Shown on every page while identity or areas block selling (FR-B0-30, FR-B0-32). */
export function SellingBanner() {
  const data = useSupplierData();
  const blockers = sellingBlockers(data);
  if (blockers.length === 0) return null;
  return (
    <div className="bf-banner bf-banner--warn" role="status">
      <ShieldAlert size={18} aria-hidden="true" />
      <p>
        <strong>{blockers[0]}</strong> Selling opens once your identity and one production area are verified.
      </p>
      <Link to="/supplier/verification" className="ph-btn">
        {data.profile.status === "NEEDS_ADDITIONAL_INFORMATION" ? "Fix now" : "Open"}
      </Link>
    </div>
  );
}

/** Above an action the gate blocks. */
export function SellingGate() {
  const blockers = sellingBlockers(useSupplierData());
  if (blockers.length === 0) return null;
  return (
    <p className="bf-gate">
      <Lock size={14} aria-hidden="true" />
      <span>
        {blockers[0]} <Link to="/supplier/verification">Verification</Link>
      </span>
    </p>
  );
}


/** Form-level error: a broken rule (`form`) or the verification gate (`gate`). */
export function FormProblem({ errors }: { errors: Record<string, string> }) {
  const text = errors.form || errors.gate;
  if (!text) return null;
  return (
    <p className="bf-form-error" role="alert">
      <ShieldAlert size={16} aria-hidden="true" />
      <span>
        {text}
        {errors.gate && (
          <>
            {" "}
            <Link to="/supplier/verification">Verification</Link>
          </>
        )}
      </span>
    </p>
  );
}
