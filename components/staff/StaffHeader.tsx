"use client";
import { ChartNoAxesColumn, LayoutGrid, Settings, Table2, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { SidebarBrand, SidebarUserMenu } from "@/components/ops/SidebarChrome";
import { NAV_BADGE, NAV_PILL, NAV_ROW, useOwnerActions } from "@/components/admin/AdminSidebar";
import { Count, Indicator } from "@/components/app/motion";
import { OpsBottomNav } from "@/components/ops/BottomNav";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuBadge,
  SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import { useLang, type Key } from "@/lib/i18n";
import type { StaffRole } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STAFF_TABS = ["board", "today", "tables", "menu"] as const;
export type StaffTab = (typeof STAFF_TABS)[number];

const ROLE_LABEL: Record<StaffRole, Key> = { owner: "roleOwner", staff: "roleStaff" };

type Counts = { board: number; tables: number; soldOut: number };

function staffTabs(counts: Counts): [StaffTab, Key, LucideIcon, number][] {
  return [
    ["board", "tabBoard", LayoutGrid, counts.board],
    ["today", "today", ChartNoAxesColumn, 0],
    ["tables", "tabTables", Table2, counts.tables],
    ["menu", "tabMenu", UtensilsCrossed, counts.soldOut],
  ];
}

// Same actions as the owner sidebar, minus the link back to this board; owners get Admin instead.
function useStaffActions(role: StaffRole) {
  const { t } = useLang();
  const actions = useOwnerActions().filter((a) => a.id !== "kitchen");
  if (role === "owner") actions.unshift({ id: "admin", label: t("adminLink"), icon: <Settings aria-hidden />, href: "/admin" });
  return actions;
}

/** Staff phone and tablet nav (below lg): the four tabs and More (account actions). */
export function StaffBottomNav({ tab, onTab, counts, role }: { tab: StaffTab; onTab: (t: StaffTab) => void; counts: Counts; role: StaffRole }) {
  const { t } = useLang();
  const actions = useStaffActions(role);
  return (
    <OpsBottomNav
      id="staff-tab"
      label={t("boardSections")}
      tabs={staffTabs(counts).map(([id, label, icon, n]) => ({ id, label: t(label), icon, count: n }))}
      actions={actions}
      active={tab}
      onSelect={onTab}
    />
  );
}

type SidebarProps = {
  venue: string;
  tab: StaffTab;
  onTab: (t: StaffTab) => void;
  counts: Counts;
  role: StaffRole;
  me: string;
};

export function StaffSidebar({ venue, tab, onTab, counts, role, me }: SidebarProps) {
  const { t } = useLang();
  const { setOpenMobile } = useSidebar();
  const actions = useStaffActions(role);
  const tabs = staffTabs(counts);
  return (
    <Sidebar variant="floating" collapsible="icon" aria-label={t("boardSections")}>
      <SidebarBrand venue={venue} role={t(ROLE_LABEL[role])} />
      <SidebarContent>
        <SidebarGroup className="py-0">
          <SidebarGroupContent>
            <SidebarMenu>
              {tabs.map(([id, label, Icon, n]) => (
                  <SidebarMenuItem key={id}>
                    <SidebarMenuButton
                      isActive={tab === id}
                      className={cn(NAV_ROW, "h-12 group-data-[collapsible=icon]:size-12! group-data-[collapsible=icon]:p-4!")}
                      tooltip={t(label)}
                      aria-current={tab === id ? "page" : undefined}
                      onClick={() => {
                        onTab(id);
                        setOpenMobile(false);
                      }}
                    >
                      {tab === id && <Indicator id="staff-nav" className={NAV_PILL} />}
                      <Icon aria-hidden />
                      <span>{t(label)}</span>
                    </SidebarMenuButton>
                    {/* Zero is noise: "Menu 0" read as "no dishes". */}
                    {n > 0 && <SidebarMenuBadge className={cn(NAV_BADGE, "top-3.5")}><Count value={n} /></SidebarMenuBadge>}
                  </SidebarMenuItem>
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t">
        <SidebarUserMenu name={me} role={t(ROLE_LABEL[role])} actions={actions} tall />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

type BarProps = { title: string; online: boolean; shift: boolean; onToggleShift: () => void };

/** Thin top bar: page title (phones navigate with StaffBottomNav; desktop has the sidebar), connection and shift switch. */
export function StaffTopBar({ title, online, shift, onToggleShift }: BarProps) {
  const { t } = useLang();
  return (
    <header className="z-20 flex h-15 shrink-0 items-center gap-3 border-b bg-card px-3 max-lg:px-4 short:h-12">
      <h1 className="min-w-0 truncate text-title-3 heading">{title}</h1>
      <div className="ms-auto flex shrink-0 items-center gap-5 max-[600px]:gap-3">
        {/* A chip, not a lone dot: reconnecting must be noticed (new orders may be missing until it recovers). */}
        <span
          role="status"
          className={cn(
            "inline-flex h-8 items-center gap-2 rounded-full px-3 text-sm font-medium whitespace-nowrap ring-1 ring-border max-[600px]:px-2.5",
            online ? "text-text-2" : "bg-[color-mix(in_oklch,var(--ochre)_14%,transparent)] text-ochre-text ring-ochre",
          )}
        >
          <i aria-hidden className={cn("size-2 rounded-full", online ? "bg-status-ready" : "bg-ochre motion-safe:animate-pulse")} />
          <span className="max-[600px]:sr-only">{t(online ? "connLive" : "connReconnecting")}</span>
        </span>
        <span title={t("shiftHint")}>
          <Switch checked={shift} onCheckedChange={onToggleShift} label={<span className="max-[600px]:sr-only">{t("shiftOn")}</span>} />
        </span>
      </div>
    </header>
  );
}
