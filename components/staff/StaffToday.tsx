"use client";
import dynamic from "next/dynamic";
import { KpiStrip, kitchenTime, PANEL } from "@/components/admin/OwnerHome";
import { StatusMix } from "@/components/admin/StatusMix";
import { useLang } from "@/lib/i18n";
import { dayStats, ordersByHour, topDishes } from "@/lib/stats";
import type { Order } from "@/lib/types";
import { useVenue } from "@/lib/venue";

const HourChart = dynamic(() => import("@/components/admin/HourChart").then((m) => m.HourChart), { ssr: false, loading: () => <div className="h-80" /> });

const NO_WEEK = new Array<number>(24).fill(0);

/** Shift summary for staff: today's counts by stage, kitchen time, busiest hours, most ordered. No money (owner only). */
export function StaffToday({ orders }: { orders: Order[] }) {
  const { t } = useLang();
  const { tz } = useVenue();
  const s = dayStats(orders, []);
  const n = (...st: Order["status"][]) => orders.filter((o) => st.includes(o.status)).length;
  const top = topDishes(orders);
  const kpis: [string, string][] = [
    [t("kOrders"), String(s.orders)],
    [t("st_served"), String(n("served"))],
    [t("liveOrders"), String(n("received", "preparing", "ready"))],
    [t("st_cancelled"), String(n("cancelled"))],
    [t("kKitchen"), kitchenTime(s.kitchenMedianMin, t)],
  ];
  return (
    <div className="@container mx-auto flex w-full max-w-[1200px] flex-col gap-4 p-5 max-sm:p-3">
      <KpiStrip items={kpis} />
      <div className="grid items-start gap-4 @4xl:grid-cols-3">
        <div className={`${PANEL} @4xl:col-span-2`}>
          <HourChart today={ordersByHour(orders, tz)} lastWeek={NO_WEEK} />
        </div>
        <div className="flex flex-col gap-4">
          <div className={PANEL}>
            <StatusMix orders={orders} />
          </div>
          <section aria-labelledby="staff-top-h" className={`${PANEL} flex-1`}>
            <h2 id="staff-top-h" className="mb-3 text-body font-semibold">
              {t("topDishes")}
            </h2>
            {top.length === 0 ? (
              <p className="text-sm text-text-2">{t("noOrdersToday")}</p>
            ) : (
              <ol className="divide-y text-sm">
                {top.map((d) => (
                  <li key={d.name} className="flex gap-3 py-2">
                    <span className="min-w-0 flex-1 truncate">{d.name}</span>
                    <b className="font-medium tabular-nums">{d.qty}</b>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
