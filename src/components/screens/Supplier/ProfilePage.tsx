import { ArrowRight, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { ProfilePage } from "@/components/profile/ProfilePage";
import { useSupplierData } from "./model/store";
import { VERIFY_LABEL } from "./labels";

/** Verification is decided per identity and per production area (B0), so it lives on its own page. */
function VerificationCard() {
  const { profile, areas } = useSupplierData();
  const verified = areas.filter((area) => area.status === "VERIFIED").length;
  return (
    <section className="ph-card pf-section" aria-labelledby="pf-verify">
      <Link to="/supplier/verification" className="pf-aside-link">
        <span>
          <h2 id="pf-verify">Verification & production areas</h2>
          <p>
            <ShieldCheck size={12} /> {VERIFY_LABEL[profile.status]} · {verified} of {areas.length} areas verified
          </p>
        </span>
        <ArrowRight size={16} />
      </Link>
    </section>
  );
}

export default function SupplierProfilePage() {
  return <ProfilePage area="supplier" roleLabel="Supplier" orgLabel="Farm" aside={<VerificationCard />} />;
}
