import { Building2, House } from "lucide-react";
import { WorkspaceTopBar } from "@/components/workspace/WorkspaceTopBar";

export function BuyerTopBar() {
  return (
    <WorkspaceTopBar
      area="buyer"
      audience="BUYER"
      roleLabel="Buyer"
      pages={[
        { label: "Home", to: "/buyer", end: true, icon: House },
        { label: "Business profile", to: "/buyer/company", icon: Building2 },
      ]}
      menu={[{ label: "Business profile & verification", to: "/buyer/company", icon: Building2 }]}
    />
  );
}
