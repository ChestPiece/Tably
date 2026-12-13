"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, Inbox, Loader2, WifiOff } from "lucide-react";
import { AnimatePresence, LayoutGroup, m } from "motion/react";
import { Count, Indicator } from "@/components/app/motion";
import { list } from "@/lib/motion";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CallsTray, ConfirmTray, type CallAction } from "@/components/staff/CallsTray";
import { OrderCard, ageTone } from "@/components/staff/OrderCard";
import { StatusTag } from "@/components/app/status-badge";
import { formatAge, tableLabel } from "@/lib/format";
import { tr } from "@/lib/i18n";
import type { Lang, Order, ServiceRequest } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  lang: Lang;
  now: number;
  loaded: boolean;
  failed: boolean;
  onRetry: () => void;
  orders: Order[];
  recent: Order[];
  requests: ServiceRequest[];
  fresh: Set<string>;
  busy: ReadonlySet<string>;
  onAdvance: (o: Order) => void;
  onCancel: (o: Order) => void;
  onRemove: (o: Order) => void;
  onCall: CallAction;
  onConfirm: (guestId: string, ok: boolean) => void;
  hasReward?: (visitId: string) => boolean;
  rewardList?: (visitId: string) => ReactNode;
};

/** Item totals across the line, biggest first, for batch cooking. */
function totals(list: Order[]) {
  const m = new Map<string, { label: string; q: number; opts: Map<string, number> }>();
  for (const o of list)
    for (const l of o.order_lines) {
      const e = m.get(l.name) ?? { label: l.name, q: 0, opts: new Map() };
      e.q += l.billed_qty;
      if (l.option_name) {
        const k = l.option_name;
        e.opts.set(k, (e.opts.get(k) ?? 0) + l.billed_qty);
      }
      m.set(l.name, e);
    }
  return [...m].sort((a, b) => b[1].q - a[1].q);
}

export function Board({ lang, now, loaded, failed, onRetry, orders, recent, requests, fresh, busy, onAdvance, onCancel, onRemove, onCall, onConfirm, hasReward, rewardList }: Props) {
  // Unconfirmed orders wait in the tray; the kitchen never sees them.
  const waiting = orders.filter((o) => !o.confirmed_at && o.status !== "cancelled");
  const line = orders.filter((o) => o.confirmed_at && (o.status === "received" || o.status === "preparing"));
  const pass = orders.filter((o) => o.confirmed_at && o.status === "ready").sort((a, b) => (a.ready_at ?? "").localeCompare(b.ready_at ?? ""));
  const late = line.filter((o) => ageTone(now - new Date(o.created_at).getTime()) === "late").length;

  const cols = { new: line.filter((o) => o.status === "received"), cooking: line.filter((o) => o.status === "preparing") };
  const [pane, setPane] = useState<"new" | "cooking" | "ready">("new");
  const [showTotals, setShowTotals] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [below, setBelow] = useState(0);

  // "N more below": tickets whose top edge is under the fold of the line.
  const countBelow = () => {
    const el = scroller.current;
    if (!el) return;
    const fold = el.getBoundingClientRect().bottom - 40;
    setBelow([...el.querySelectorAll("article")].filter((t) => t.getBoundingClientRect().top > fold).length);
  };
  useEffect(() => {
    const id = requestAnimationFrame(countBelow);
    return () => cancelAnimationFrame(id);
  }, [orders, pane, showTotals]);

  const toCook = totals(line);
  const hi = highlight && toCook.some(([k]) => k === highlight) ? highlight : null;

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <ConfirmTray orders={waiting} lang={lang} now={now} busy={busy} onConfirm={onConfirm} />
      <CallsTray requests={requests} lang={lang} now={now} busy={busy} fresh={fresh} onCall={onCall} rewardList={rewardList} />

      {/* Phone / narrow: one pane at a time. */}
      <div role="tablist" aria-label={tr(lang, "jumpTo")} className="flex shrink-0 gap-1 border-b p-2 @min-[800px]:hidden">
        {(["new", "cooking", "ready"] as const).map((p) => (
          <button
            key={p}
            role="tab"
            aria-selected={pane === p}
            onClick={() => setPane(p)}
            className="relative h-12 flex-1 rounded-md font-semibold text-muted-foreground aria-selected:text-foreground"
          >
            {pane === p && <Indicator id="board-pane" className="absolute inset-0 rounded-md bg-muted" />}
            <span className="relative">
              {tr(lang, p === "new" ? "colNew" : p === "cooking" ? "colCooking" : "colReady")}{" "}
              <Count className="font-mono" value={p === "ready" ? pass.length : cols[p].length} />
            </span>
          </button>
        ))}
      </div>

      {!loaded ? (
        <div aria-hidden className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(248px,1fr))] content-start gap-3 p-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 rounded-lg" />
          ))}
        </div>
      ) : failed && orders.length === 0 ? (
        <div className="grid flex-1 place-items-center">
          <EmptyState
            icon={WifiOff}
            title={tr(lang, "boardFailed")}
            body={tr(lang, "boardFailedBody")}
            action={
              <Button variant="secondary" onClick={onRetry}>
                {tr(lang, "tryAgain")}
              </Button>
            }
          />
        </div>
      ) : orders.length === 0 ? (
        <div className="grid flex-1 place-items-center">
          <EmptyState icon={Inbox} title={tr(lang, "allClear")} body={tr(lang, "allClearBody")} />
        </div>
      ) : (
        <div className={cn("grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] @min-[800px]:grid-cols-[minmax(0,1fr)_256px]", showTotals && "@min-[1040px]:grid-cols-[232px_minmax(0,1fr)_256px]")}>
          {showTotals && (
            <aside aria-label={tr(lang, "toCook")} className="hidden min-h-0 overflow-y-auto border-e px-3 pt-3 pb-6 @min-[1040px]:block">
              <h2 className="px-2 text-body font-semibold">{tr(lang, "toCook")}</h2>
              <p className="px-2 pb-2 text-sm text-muted-foreground">{tr(lang, "toCookHint")}</p>
              {toCook.map(([k, e]) => (
                <button
                  key={k}
                  aria-pressed={hi === k}
                  onClick={() => setHighlight(hi === k ? null : k)}
                  className="grid w-full grid-cols-[40px_minmax(0,1fr)] items-baseline gap-1.5 rounded-md px-2 py-2.5 text-start aria-pressed:bg-muted"
                >
                  <b className="font-mono text-title-2 leading-none font-semibold">{e.q}</b>
                  <span>
                    {e.label}
                    {[...e.opts].map(([o, q]) => (
                      <small key={o} className="block text-sm text-muted-foreground">
                        <span className="tabular-nums">{q}</span> {o}
                      </small>
                    ))}
                  </span>
                </button>
              ))}
            </aside>
          )}

          <section aria-label={tr(lang, "lineTitle")} className={cn("relative min-h-0 flex-col", pane !== "ready" ? "flex" : "hidden @min-[800px]:flex")}>
            <m.div layoutScroll ref={scroller} onScroll={countBelow} className="relative min-h-0 flex-1 overflow-y-auto">
              {(late > 0 || line.length > 0) && (
                <div className="flex items-center gap-3 px-4 pt-3">
                  {late > 0 && <span className="text-sm font-medium text-destructive tabular-nums">{tr(lang, "overLate").replace("{n}", String(late))}</span>}
                  {line.length > 0 && (
                    <Button
                      variant={showTotals ? "default" : "secondary"}
                      aria-pressed={showTotals}
                      className="ms-auto @max-[1040px]:hidden"
                      onClick={() => (setShowTotals((v) => !v), setHighlight(null))}
                    >
                      {tr(lang, "toCook")}
                    </Button>
                  )}
                </div>
              )}
              <LayoutGroup>
              <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 px-4 pb-24 @min-[800px]:grid-cols-2">
                {(["new", "cooking"] as const).map((k) => (
                  <div key={k} className={cn("min-w-0 flex-col gap-3", pane === k ? "flex" : "hidden @min-[800px]:flex")}>
                    <h2 className="sticky top-0 z-10 flex items-baseline gap-2 bg-background pt-3 pb-1 text-body font-semibold">
                      {tr(lang, k === "new" ? "colNew" : "colCooking")}
                      <Count className="font-mono text-sm font-medium text-muted-foreground" value={cols[k].length} />
                      <span className="text-sm font-normal text-muted-foreground">{tr(lang, "oldestFirst")}</span>
                    </h2>
                    {cols[k].length === 0 && (
                      <p className="rounded-lg border border-dashed py-10 text-center text-sm text-text-2 animate-in fade-in duration-base">{tr(lang, k === "new" ? "emptyNew" : "emptyPrep")}</p>
                    )}
                    <AnimatePresence initial={false} mode="popLayout">
                      {cols[k].map((o) => (
                        <OrderCard key={o.id} order={o} now={now} lang={lang} busy={!!busy?.has(o.id)} fresh={fresh.has(o.id)} highlight={hi} reward={hasReward?.(o.visit_id)} onAdvance={onAdvance} onCancel={onCancel} onRemove={onRemove} />
                      ))}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
              </LayoutGroup>
            </m.div>
            {below > 0 && (
              <Button
                className="absolute end-6 bottom-4 shadow-float"
                onClick={() => scroller.current?.scrollBy({ top: scroller.current.clientHeight * 0.8, behavior: "smooth" })}
              >
                {tr(lang, "moreBelow").replace("{n}", String(below))}
                <ArrowDown aria-hidden />
              </Button>
            )}
          </section>

          <section aria-label={tr(lang, "colReady")} className={cn("min-h-0 flex-col border-s @max-[800px]:border-s-0", pane === "ready" ? "flex" : "hidden @min-[800px]:flex")}>
            <h2 className="flex items-baseline gap-2 px-4 pt-3 pb-2 text-body font-semibold">
              {tr(lang, "colReady")} <Count className="font-mono text-sm font-medium text-muted-foreground" value={pass.length} />
            </h2>
            {pass.length === 0 && (
              <p className="mx-2.5 rounded-lg border border-dashed px-4 py-10 text-center text-sm text-text-2">{tr(lang, "emptyReady")}</p>
            )}
            {pass.length > 0 && (
              <ul className="grid min-h-0 content-start gap-1.5 overflow-y-auto px-2.5 pb-6">
                <AnimatePresence initial={false} mode="popLayout">
                {pass.map((o) => {
                  const ms = Math.max(0, now - new Date(o.ready_at ?? o.created_at).getTime());
                  const waiting = ms >= 5 * 60e3;
                  return (
                    <m.li
                      key={o.id}
                      layout="position"
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0, transition: list }}
                      exit={{ opacity: 0, x: 12, transition: { duration: 0.14 } }}
                      transition={{ layout: list }}
                      className={cn("grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-card py-1.5 ps-3 pe-1.5", waiting && "ring-[1.5px] ring-ochre ring-inset")}
                    >
                      <b className="font-mono text-title-2 leading-none font-semibold">
                        <span className="sr-only">{tr(lang, "table")} </span>
                        {tableLabel(lang, o.table_number)}
                      </b>
                      <span className="min-w-0 text-sm">
                        <span className="block truncate font-mono text-muted-foreground">#{o.number}</span>
                        <span className={cn("block font-mono font-semibold text-text-2", waiting && "text-ochre-text")}>
                          {formatAge(ms, lang)}
                        </span>
                      </span>
                      <Button disabled={!!busy?.has(o.id)} onClick={() => onAdvance(o)} aria-label={`${tr(lang, "actServed")}: ${tableLabel(lang, o.table_number)} #${o.number}`}>
                        {!!busy?.has(o.id) && <Loader2 aria-hidden className="animate-spin" />}
                        {tr(lang, "actServed")}
                      </Button>
                    </m.li>
                  );
                })}
                </AnimatePresence>
              </ul>
            )}
          </section>
        </div>
      )}

      {recent.length > 0 && (
        <details className="shrink-0 border-t bg-card px-4 py-2 text-sm">
          <summary className="min-h-8 cursor-pointer font-medium text-muted-foreground">
            {tr(lang, "recentOrders")} ({recent.length})
          </summary>
          <ul className="mt-2 max-h-40 divide-y overflow-y-auto">
            {recent.map((o) => (
              <li key={o.id} className="flex gap-3 py-1.5">
                <b className="w-12 font-mono text-base font-semibold">{tableLabel(lang, o.table_number)}</b>
                <span className="w-14 font-mono text-muted-foreground">#{o.number}</span>
                <span className="flex-1 truncate">{o.order_lines.filter((l) => l.billed_qty > 0).map((l) => `${l.billed_qty}× ${l.name}`).join(", ")}</span>
                <StatusTag status={o.status} lang={lang} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
