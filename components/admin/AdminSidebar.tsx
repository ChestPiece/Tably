"use client";
import { ChefHat, House, ListOrdered, LogOut, MessageSquareText, MonitorPlay, Moon, QrCode, Settings, Sun, TrendingUp, UsersRound, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useTheme } from "next-themes";
import { Count, Indicator } from "@/components/app/motion";
import { SidebarBrand, SidebarUserMenu } from "@/components/ops/SidebarChrome";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuBadge,
  SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from "@/components/ui/sidebar";
import { useLang, type Key } from "@/lib/i18n";
import { staffClient } from "@/lib/supabase/browser";

type Group = "today" | "insights" | "venue";
export type OwnerPage = "home" | "board" | "orders" | "profit" | "feedback" | "menu" | "tables" | "team" | "settings";

export const OWNER_PAGES: { id: OwnerPage; label: Key; icon: LucideIcon; group: Group }[] = [
  { id: "home", label: "navHome", icon: House, group: "today" },
  { id: "board", label: "navBoard", icon: MonitorPlay, group: "today" },
  { id: "orders", label: "navOrders", icon: ListOrdered, group: "today" },
  { id: "profit", label: "navProfit", icon: TrendingUp, group: "insights" },
  { id: "feedback", label: "navFeedback", icon: MessageSquareText, group: "insights" },
  { id: "menu", label: "menu", icon: UtensilsCrossed, group: "venue" },
  { id: "tables", label: "navTables", icon: QrCode, group: "venue" },
  { id: "team", label: "navTeam", icon: UsersRound, group: "venue" },
  { id: "settings", label: "navSettings", icon: Settings, group: "venue" },
];

export type OwnerAction = { id: string; label: string; icon: ReactNode; href?: string; lang?: string; onClick?: () => void };

/** Kitchen link, theme, sign out: shared by the sidebar footer and the phone "More" sheet. */
export function useOwnerActions(): OwnerAction[] {
  const { t } = useLang();
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  return [
    { id: "kitchen", label: t("openKitchen"), icon: <ChefHat aria-hidden />, href: "/staff" },
    {
      id: "theme",
      label: t("themeLabel"),
      icon: (
        <>
          <Sun aria-hidden className="hidden dark:block" />
          <Moon aria-hidden className="dark:hidden" />
        </>
      ),
      onClick: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
    },
    {
      id: "signout",
      label: t("signOut"),
      icon: <LogOut aria-hidden />,
      onClick: async () => {
        await staffClient().auth.signOut();
        router.replace("/login");
        router.refresh();
      },
    },
  ];
}

// Active page = quiet pill that slides between rows, with an orange marker; the page title stays the heaviest thing.
export const NAV_ROW = "relative h-10 rounded-lg data-[active=true]:bg-transparent data-[active=true]:font-semibold [&>svg]:relative [&>span:last-child]:relative";
export const NAV_PILL = "absolute inset-0 rounded-lg bg-sidebar-accent dark:bg-foreground/10 before:absolute before:inset-y-2.5 before:start-0 before:w-[3px] before:rounded-full before:bg-ochre group-data-[collapsible=icon]:before:hidden";
export const NAV_BADGE = "top-2.5 font-mono text-muted-foreground tabular-nums";
const GROUPS: { id: Group; label: Key }[] = [
  { id: "today", label: "navToday" },
  { id: "insights", label: "navInsights" },
  { id: "venue", label: "navVenue" },
];

type Props = { page: OwnerPage; onPage: (p: OwnerPage) => void; venue: string; me: string; liveCount: number; replyCount: number; paused: boolean };

export function AdminSidebar({ page, onPage, venue, me, liveCount, replyCount, paused }: Props) {
  const { t } = useLang();
  const { setOpenMobile } = useSidebar();
  const actions = useOwnerActions();
  const item = ({ id, label, icon: Icon }: (typeof OWNER_PAGES)[number]) => (
    <SidebarMenuItem key={id}>
      <SidebarMenuButton
        isActive={page === id}
        className={NAV_ROW}
        tooltip={t(label)}
        aria-current={page === id ? "page" : undefined}
        onClick={() => {
          onPage(id);
          setOpenMobile(false);
        }}
      >
        {page === id && <Indicator id="owner-nav" className={NAV_PILL} />}
        <Icon aria-hidden />
        <span>{t(label)}</span>
      </SidebarMenuButton>
      {id === "board" && liveCount > 0 && <SidebarMenuBadge className={NAV_BADGE}><Count value={liveCount} /></SidebarMenuBadge>}
      {id === "feedback" && replyCount > 0 && (
        <SidebarMenuBadge className={NAV_BADGE}>
          <span className="sr-only">{t("toReply")}: </span>
          <Count value={replyCount} />
        </SidebarMenuBadge>
      )}
    </SidebarMenuItem>
  );
  return (
    <Sidebar variant="floating" collapsible="icon" aria-label={t("adminSections")}>
      <SidebarBrand venue={venue} role={t("roleOwner")} status={paused ? "paused" : "taking"} />
      <SidebarContent>
        {GROUPS.map((g) => (
          <SidebarGroup key={g.id} className="py-1">
            <SidebarGroupLabel>{t(g.label)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{OWNER_PAGES.filter((p) => p.group === g.id).map(item)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t">
        <SidebarUserMenu name={me} role={t("roleOwner")} actions={actions} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
