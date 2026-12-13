"use client";
import { OpsBottomNav } from "@/components/ops/BottomNav";
import { useLang } from "@/lib/i18n";
import { OWNER_PAGES, useOwnerActions, type OwnerPage } from "./AdminSidebar";

const TABS: OwnerPage[] = ["home", "board", "orders", "menu"];

/** Owner phone and tablet nav: Home, Board, Orders, Menu, More. */
export function BottomNav({ page, onPage, liveCount, replyCount }: { page: OwnerPage; onPage: (p: OwnerPage) => void; liveCount: number; replyCount: number }) {
  const { t } = useLang();
  const actions = useOwnerActions();
  const tab = (p: (typeof OWNER_PAGES)[number]) => ({ id: p.id, label: t(p.label), icon: p.icon, ...(p.id === "board" && { count: liveCount, countLabel: t("liveOrders") }) });
  return (
    <OpsBottomNav
      id="owner-tab"
      label={t("adminSections")}
      tabs={TABS.map((id) => tab(OWNER_PAGES.find((x) => x.id === id)!))}
      more={OWNER_PAGES.filter((p) => !TABS.includes(p.id)).map(tab)}
      actions={actions}
      active={page}
      onSelect={onPage}
      moreDot={replyCount > 0}
    />
  );
}
