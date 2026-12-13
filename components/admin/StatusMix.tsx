"use client";
import { StatusTag } from "@/components/app/status-badge";
import { useLang } from "@/lib/i18n";
import type { Order, OrderStatus } from "@/lib/types";

const STAGES: [OrderStatus, string][] = [
  ["received", "bg-status-new"],
  ["preparing", "bg-status-cooking"],
  ["ready", "bg-status-ready"],
  ["served", "bg-status-served"],
];

/** Today's orders by status: one stacked bar, and a list that carries the counts (colour never alone). Cancelled orders are counted, not drawn. */
export function StatusMix({ orders }: { orders: Order[] }) {
  const { t } = useLang();
  const count = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  return (
    <section aria-labelledby="mix-h">
      <h2 id="mix-h" className="text-body font-semibold">
        {t("statusMix")}
      </h2>
      <div aria-hidden className="mt-5 mb-3 flex h-3 gap-0.5 overflow-hidden rounded-[4px] bg-muted">
        {STAGES.map(([s, bg]) => count(s) > 0 && <i key={s} className={bg} style={{ flexGrow: count(s) }} />)}
      </div>
      <ul className="text-sm">
        {[...STAGES.map(([s]) => s), "cancelled" as const].map((s) => (
          <li key={s} className="flex h-10 items-center justify-between gap-3 border-b last:border-b-0">
            <StatusTag status={s} />
            <b className="font-medium tabular-nums">{count(s)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
