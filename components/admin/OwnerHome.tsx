"use client";
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { Arch } from "@/components/app/arch";
import { Button } from "@/components/ui/button";
import { useVenue } from "@/lib/venue";
import { useLang, type Key } from "@/lib/i18n";
import { dayStats, ordersByHour, topDishes } from "@/lib/stats";
import { cn } from "@/lib/utils";
import type { MenuItem, Order, TableRow, Visit } from "@/lib/types";
import { FloorPlan } from "./FloorPlan";
import type { AdminProps } from "./AdminApp";
import { OrdersTable } from "./OrdersTable";
import { StatusMix } from "./StatusMix";
import { spanRange, useProfit } from "./use-profit";

// The chart (recharts) loads in its own chunk, after the numbers are on screen.
const HourChart = dynamic(() => import("./HourChart").then((m) => m.HourChart), { ssr: false, loading: () => <div className="h-80" /> });

/** Panel on the owner ground. It ends where its content ends. */
export const PANEL = "rounded-lg bg-card p-6 ring-1 ring-border max-sm:p-4";
/** Bento cell: tighter panel. */
export const BOX = cn(PANEL, "flex min-w-0 flex-col p-5 max-sm:p-4");

/** Four or five figures in one panel, hairlines between them (no icon tiles). Needs an `@container` parent. */
export function KpiStrip({ items }: { items: [label: string, value: string, note?: ReactNode][] }) {
  return (
    <dl className={cn("grid shrink-0 grid-cols-2 rounded-lg bg-card ring-1 ring-border", items.length === 5 ? "@3xl:grid-cols-5" : "@3xl:grid-cols-4")}>
      {items.map(([label, value, note]) => (
        <div key={label} className="flex min-w-0 flex-col border-border px-5 py-4 not-first:border-s @max-3xl:odd:border-s-0 @max-3xl:last:odd:col-span-2 @max-3xl:nth-[n+3]:border-t max-sm:px-4">
          <dt className="order-2 mt-1.5 text-sm font-medium">{label}</dt>
          <dd className="order-1 truncate font-display text-[clamp(20px,4cqi,30px)] leading-none font-semibold tracking-tight">{value}</dd>
          {note && <dd className="order-3 text-small text-muted-foreground">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Median minutes from order to ready; a fast kitchen is not "0 min". */
export const kitchenTime = (min: number | null, t: (k: Key) => string) => (min === null ? "-" : min < 1 ? t("underMin") : `${min} ${t("minShort")}`);

export type TodayData = { orders: Order[]; lastWeek: Order[]; openVisits: Visit[]; paidVisits: Visit[] };

let homeSeen = false;

export function OwnerHome({ sb, today, menu, tables, onOrders, onProfit }: Pick<AdminProps, "sb"> & { today: TodayData; menu: MenuItem[]; tables: TableRow[]; onOrders: (sel?: string) => void; onProfit: () => void }) {
  // Panels cascade in on the first visit only, never on later page switches or refreshes.
  const [first] = useState(() => !homeSeen);
  useEffect(() => void (homeSeen = true), []);
  const { t } = useLang();
  const venue = useVenue();
  const s = dayStats(today.orders, today.paidVisits);
  const profit = useProfit(sb, 1).rep;
  const top = topDishes(today.orders);
  const menuStats = useMenuStats(sb, today.orders.length);
  const max = top[0]?.qty ?? 1;
  const money = (fils: number | null) => (fils === null ? "-" : venue.money(fils));
  const kpis: [string, string, ReactNode][] = [
    [t("kOrders"), String(s.orders), t("kOrdersD")],
    [t("kCollected"), money(s.collectedFils), t("kCollectedD")],
    [t("kProfit"), money(profit?.profit_fils ?? null), (
      <button key="p" type="button" onClick={onProfit} className="underline underline-offset-2 hover:text-foreground">
        {t(profit?.missing_cost_lines ? "pCostsMissing" : "kProfitD")}
      </button>
    )],
    [t("kKitchen"), kitchenTime(s.kitchenMedianMin, t), t("kKitchenD")],
  ];

  return (
    <div className={cn("@container flex flex-col gap-4 max-sm:gap-3", first && "stagger")}>
      <KpiStrip items={kpis} />

      <div className="grid gap-4 max-sm:gap-3 md:grid-cols-2 xl:grid-cols-12">
        <div className={cn(BOX, "md:col-span-2 xl:col-span-8")}>
          <HourChart today={ordersByHour(today.orders, venue.tz)} lastWeek={ordersByHour(today.lastWeek, venue.tz)} />
        </div>
        <div className={cn(BOX, "md:col-span-2 xl:col-span-4")}>
          <StatusMix orders={today.orders} />
        </div>

        <section aria-labelledby="latest-h" className={cn(BOX, "md:col-span-2 xl:col-span-6")}>
          <div className="mb-3 flex shrink-0 items-baseline justify-between gap-3">
            <h2 id="latest-h" className="text-body font-semibold">
              {t("latest")}
            </h2>
            <Button variant="link" size="xs" onClick={() => onOrders()}>
              {t("navOrders")}
            </Button>
          </div>
          <OrdersTable orders={today.orders.slice(0, 6)} empty="noOrdersToday" onOpen={onOrders} />
        </section>
        <div className={cn(BOX, "xl:col-span-3")}>
          <FloorPlan tables={tables} visits={today.openVisits} />
        </div>
        <section aria-labelledby="top-h" className={cn(BOX, "xl:col-span-3")}>
          <h2 id="top-h" className="mb-2 shrink-0 text-body font-semibold">
            {t("topDishes")}
          </h2>
          {top.length === 0 ? (
            <p className="grid flex-1 place-items-center py-6 text-sm text-text-2">{t("noOrdersToday")}</p>
          ) : (
            <ul className="mb-3">
              {top.map((d) => {
                const img = menu.find((m) => m.name === d.name)?.image_url;
                return (
                  <li key={d.name} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 border-b py-2 text-sm last:border-b-0">
                    {img ? <Arch src={img} alt="" width={32} height={38} /> : <span aria-hidden className="h-[38px] w-8 rounded-sm bg-muted" />}
                    <div className="min-w-0">
                      <span className="block truncate">{d.name}</span>
                      <div className="mt-1.5 h-1 rounded-full bg-muted">
                        <i className="block h-full rounded-full bg-foreground" style={{ width: `${Math.round((d.qty / max) * 100)}%` }} />
                      </div>
                    </div>
                    <em className="text-text-2 not-italic tabular-nums">{d.qty}</em>
                  </li>
                );
              })}
            </ul>
          )}
          {menuStats && menuStats.orders > 0 && (
            <dl className="mt-auto grid shrink-0 grid-cols-2 gap-3 border-t pt-3 text-sm">
              <div>
                <dt className="text-muted-foreground">{t("avgOrder")}</dt>
                <dd className="font-semibold">{venue.money(menuStats.avg_basket_fils)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("fromSuggestions")}</dt>
                <dd className="font-semibold tabular-nums">
                  {menuStats.lines ? Math.round((menuStats.suggested_lines / menuStats.lines) * 100) : 0}%
                  <span className="ms-1 font-normal text-muted-foreground">({menuStats.suggested_lines})</span>
                </dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </div>
  );
}

type MenuStats = { orders: number; avg_basket_fils: number; lines: number; suggested_lines: number };

/** Today's menu_stats; refetches when today's order count changes. */
function useMenuStats(sb: AdminProps["sb"], orderCount: number) {
  const { tz } = useVenue();
  const [stats, setStats] = useState<MenuStats | null>(null);
  useEffect(() => {
    const { from, to } = spanRange(1, tz);
    let live = true;
    sb.rpc("menu_stats", { p_from: from, p_to: to }).then(({ data, error }) => {
      if (live && !error) setStats(data as MenuStats);
    });
    return () => void (live = false);
  }, [sb, tz, orderCount]);
  return stats;
}
