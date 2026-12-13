"use client";
import { Banknote, CreditCard } from "lucide-react";
import type { ReactNode } from "react";
import { AnimatePresence, m } from "motion/react";
import { list } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { formatAge, tableLabel } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { sortRequests } from "@/lib/live";
import type { Lang, Order, ServiceRequest } from "@/lib/types";
import { cn } from "@/lib/utils";

/** ack = "On my way"; done = waiter call handled; cash / card = bill paid at the table (records it and frees the table). */
export type CallAction = (r: ServiceRequest, act: "ack" | "done" | "cash" | "card") => void;

type Props = {
  requests: ServiceRequest[];
  lang: Lang;
  onCall: CallAction;
  now: number;
  busy?: ReadonlySet<string>;
  fresh?: Set<string>;
  /** Rewards to apply before the bill is settled (StaffBoard renders RewardList). */
  rewardList?: (visitId: string) => ReactNode;
};

/** One chip per open waiter/bill call or unhappy rating, above the columns. Hidden when there are none. */
export function CallsTray({ requests, lang, onCall, now, busy, fresh, rewardList }: Props) {
  if (!requests.length) return null;
  return (
    <section aria-label={tr(lang, "callsTitle")} className="shrink-0 border-b bg-card">
      <ul className="flex gap-2 overflow-x-auto px-4 py-2 scroll-cue [scrollbar-width:none]">
        <AnimatePresence initial={false} mode="popLayout">
        {sortRequests(requests).map((r) => {
          const isBusy = !!busy?.has(r.id);
          const unhappy = r.kind === "unhappy";
          // An unhappy guest always gets the warning colour: go to the table before they leave.
          const nudged = unhappy || (!!r.nudged_at && !r.acknowledged_at);
          const bill = r.kind === "bill";
          // The guest's pick goes first; the other method stays one tap away.
          const methods = r.pay_method === "card" ? (["card", "cash"] as const) : (["cash", "card"] as const);
          return (
            <m.li
              key={r.id}
              layout="position"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1, transition: list }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
              transition={{ layout: list }}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-md border bg-background py-1.5 ps-4 pe-1.5 text-sm whitespace-nowrap transition-colors duration-slow",
                fresh?.has(r.id) && "bg-muted",
                nudged && "border-order bg-[color-mix(in_oklab,var(--order)_7%,var(--background))]",
              )}
            >
              <b className="font-mono text-title-3 leading-none font-semibold">{tableLabel(lang, r.table_number)}</b>
              <span>
                {unhappy ? tr(lang, "unhappyGuest").replace("{r}", String(r.rating ?? "")) : tr(lang, bill ? "wantsBill" : "needsWaiter")}
                {bill && r.pay_method && <> · {tr(lang, "payWith").replace("{m}", tr(lang, r.pay_method).toLowerCase())}</>}
              </span>
              {nudged && !unhappy && <span className="font-medium text-order-text">{tr(lang, "nudgedTag")}</span>}
              <time className={cn("font-mono text-sm", nudged ? "font-medium" : "text-muted-foreground")}>
                {formatAge(Math.max(0, now - new Date(r.created_at).getTime()), lang)}
              </time>
              {r.acknowledged_at && r.ack_name && <span className="text-muted-foreground">{tr(lang, "ackBy").replace("{n}", r.ack_name)}</span>}
              {!r.acknowledged_at ? (
                <Button disabled={isBusy} onClick={() => onCall(r, "ack")}>
                  {tr(lang, "onMyWay")}
                </Button>
              ) : bill ? (
                <>
                  {rewardList?.(r.visit_id)}
                  {methods.map((m, i) => (
                  <Button key={m} variant={i === 0 ? "default" : "secondary"} disabled={isBusy} onClick={() => onCall(r, m)}>
                    {m === "cash" ? <Banknote aria-hidden /> : <CreditCard aria-hidden />}
                    {tr(lang, m === "cash" ? "paidCash" : "paidCard")}
                  </Button>
                  ))}
                </>
              ) : (
                <Button disabled={isBusy} onClick={() => onCall(r, "done")}>
                  {tr(lang, "done")}
                </Button>
              )}
            </m.li>
          );
        })}
        </AnimatePresence>
      </ul>
    </section>
  );
}

/** Orders from phones a waiter has not confirmed yet (restaurants.confirm_orders), one chip per guest. */
export function ConfirmTray({ orders, lang, now, busy, onConfirm }: {
  orders: Order[];
  lang: Lang;
  now: number;
  busy?: ReadonlySet<string>;
  onConfirm: (guestId: string, ok: boolean) => void;
}) {
  if (!orders.length) return null;
  const guests = new Map<string, Order[]>();
  for (const o of orders) guests.set(o.guest_id, [...(guests.get(o.guest_id) ?? []), o]);
  return (
    <section aria-label={tr(lang, "confirmTitle")} className="shrink-0 border-b bg-card">
      <ul className="flex gap-2 overflow-x-auto px-4 py-2 scroll-cue [scrollbar-width:none]">
        {[...guests].map(([id, list]) => {
          const first = list[0];
          const items = list.flatMap((o) => o.order_lines.map((l) => `${l.quantity}× ${l.name}`)).join(", ");
          const isBusy = !!busy?.has(id);
          return (
            <li key={id} className="flex shrink-0 items-center gap-3 rounded-md border border-order bg-background py-1.5 ps-4 pe-1.5 text-sm whitespace-nowrap">
              <b className="font-mono text-title-3 leading-none font-semibold">{tableLabel(lang, first.table_number)}</b>
              <span>
                {tr(lang, "confirmTitle")}
                {first.guest_name && <> · {first.guest_name}</>}
              </span>
              <span className="max-w-56 truncate text-muted-foreground">{items}</span>
              <time className="font-mono text-sm text-muted-foreground">
                {formatAge(Math.max(0, now - new Date(first.created_at).getTime()), lang)}
              </time>
              <Button disabled={isBusy} onClick={() => onConfirm(id, true)}>{tr(lang, "confirmGuest")}</Button>
              <Button variant="secondary" disabled={isBusy} onClick={() => onConfirm(id, false)}>{tr(lang, "rejectGuest")}</Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
