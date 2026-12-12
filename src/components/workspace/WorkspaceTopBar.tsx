// The top bar of the supplier, buyer and coordinator areas: wordmark, the pages that exist, announcements and
// the area's own notices, and the account menu.
import { Link, NavLink } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { NotificationBell, type Notice } from "@/components/notifications/NotificationBell";
import { useAnnouncementNotices } from "@/components/notifications/announcements";
import { ProfileMenu } from "@/components/profile/ProfileMenu";
import type { Audience } from "@/lib/site";
import type { Tone } from "@/lib/verification/labels";
import "./workspace-topbar.css";

export type TopBarPage = { label: string; to: string; icon: LucideIcon; end?: boolean; count?: number };
export type TopBarStatus = { label: string; value: string; tone: Tone; to: string };

type Props = {
  area: "supplier" | "buyer" | "coordinator";
  audience: Audience;
  roleLabel: string;
  pages: TopBarPage[];
  status?: TopBarStatus | null;
  menu: { label: string; to: string; icon: LucideIcon }[];
  /** Notices of the area itself, shown under the announcements. */
  notices?: Notice[];
};

export function WorkspaceTopBar({ area, audience, roleLabel, pages, status, menu, notices = [] }: Props) {
  const announcements = useAnnouncementNotices(audience);
  return (
    <header className="ph-topbar wt-bar">
      <Link to={`/${area}`} className="wt-brand" aria-label="Farmora home">
        <Wordmark size="sm" />
      </Link>

      <nav className="wt-nav" aria-label="Pages">
        {pages.map((page) => (
          <NavLink key={page.to} to={page.to} end={page.end} className={({ isActive }) => (isActive ? "wt-link is-active" : "wt-link")}>
            <page.icon size={16} aria-hidden="true" />
            {page.label}
            {!!page.count && <span className="wt-count">{page.count}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="wt-right">
        {status && (
          <Link to={status.to} className={`wt-status is-${status.tone}`}>
            <span className="wt-status-dot" aria-hidden="true" />
            <span className="wt-status-text">
              <small>{status.label}</small>
              <strong>{status.value}</strong>
            </span>
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        )}
        <NotificationBell items={[...announcements.notices, ...notices]} onDismiss={(id) => void announcements.dismiss(id)} />
        <ProfileMenu area={area} roleLabel={roleLabel} links={menu} profilePage={area !== "coordinator"} />
      </div>
    </header>
  );
}
