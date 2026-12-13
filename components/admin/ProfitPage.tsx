"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { useReducedMotion } from "motion/react";
import { Count } from "@/components/app/motion";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useVenue } from "@/lib/venue";
import { errorText, useLang, type Key } from "@/lib/i18n";
import { dishMargins, salesCostSeries, type CostOrder } from "@/lib/stats";
import { cn } from "@/lib/utils";
import type { AdminProps } from "./AdminApp";
import { BOX } from "./OwnerHome";
import { spanRange, useProfit, type Report } from "./use-profit";

type Span = 1 | 7 | 30;
const SPANS: [Span, Key][] = [[1, "today"], [7, "last7"], [30, "last30"]];

/** Order lines in the span, grouped by the database per venue hour/day, dish and price, with snapshotted costs (owner only). */
function useCostOrders(sb: AdminProps["sb"], days: number) {
  const { tz } = useVenue();
  const { lang } = useLang();
  // Rows stay tagged with their span: the chart keeps drawing the old span (dimmed) until the new one lands,
  // instead of re-bucketing old rows into the new span's slots and then jumping again.
  const [got, setGot] = useState<{ days: number; rows: CostOrder[] } | null>(null);
  useEffect(() => {
    const { from, to } = spanRange(days, tz);
    let live = true;
    sb.rpc("margin_report", { p_from: from, p_to: to, p_hourly: days === 1 }).then(({ data, error }) => {
      if (!live) return;
      if (error) toast.error(errorText(lang, error)); // otherwise a failure reads as "no sales"
      setGot({ days, rows: (data ?? []) as CostOrder[] });
    });
    return () => void (live = false);
  }, [sb, days, tz, lang]);
  return { rows: got?.rows ?? null, days: got?.days ?? days, loading: got?.days !== days };
}

const FADE = "transition-opacity duration-base ease-sufra";

type Void = { at: string; kind: "guest_removed" | "returned" | "waste"; qty: number; reason: string | null; name: string; price_fils: number; by_name: string | null };

/** Who took what off a bill in the span, and why (owner only). Waste cost sits on the food cost card. */
function VoidsList({ sb, days }: { sb: AdminProps["sb"]; days: number }) {
  const { lang, t } = useLang();
  const { money, tz } = useVenue();
  const [rows, setRows] = useState<Void[] | null>(null);
  useEffect(() => {
    const { from, to } = spanRange(days, tz);
    let live = true;
    sb.rpc("void_report", { p_from: from, p_to: to }).then(({ data, error }) => {
      if (!live) return;
      if (error) toast.error(errorText(lang, error));
      setRows((data ?? []) as Void[]);
    });
    return () => void (live = false);
  }, [sb, days, tz, lang]);
  const when = new Intl.DateTimeFormat("en-AE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: tz });
  const people = Object.entries(Object.groupBy(rows ?? [], (v) => v.by_name ?? "?")).map(([who, l]) => `${who} ${l!.reduce((n, v) => n + v.qty, 0)}`);
  return (
    <section aria-labelledby="pv-h" className={BOX}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="pv-h" className="text-body font-semibold">{t("voidsTitle")}</h2>
        {people.length > 0 && <p className="text-sm text-text-2">{people.join(" · ")}</p>}
      </div>
      {rows && !rows.length ? (
        <p className="text-sm text-muted-foreground">{t("voidsEmpty")}</p>
      ) : (
        <ul className="divide-y text-sm">
          {(rows ?? []).map((v, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
              <span className="w-28 shrink-0 font-mono text-muted-foreground">{when.format(new Date(v.at))}</span>
              <span className="min-w-0 flex-1">
                <span className="tabular-nums">{v.qty}</span> × {v.name}
                {v.reason && <span className="text-text-2"> · {v.reason}</span>}
              </span>
              <span className="text-text-2">{t(`kind_${v.kind}`)}</span>
              <span className="w-20 shrink-0 truncate">{v.by_name ?? "?"}</span>
              <span className="w-20 shrink-0 text-end font-mono">{money(v.price_fils)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ProfitPage({ sb, onMenu }: Pick<AdminProps, "sb"> & { onMenu: () => void }) {
  const { lang, t } = useLang();
  const [days, setDays] = useState<Span>(7);
  const cur = useProfit(sb, days);
  const orders = useCostOrders(sb, days);
  const prev = useProfit(sb, days, 1);
  const { money } = useVenue();

  if (cur.err) return <p className="text-sm text-destructive">{errorText(lang, cur.err)}</p>;
  const r = cur.rep;
  const p = prev.rep;
  const margin = r && r.sales_fils > 0 ? Math.round((r.profit_fils / r.sales_fils) * 100) : null;
  const cards: [Key, keyof Report, string?][] = [
    ["pSales", "sales_fils", r ? t("pPaidTables").replace("{n}", String(r.paid_visits)) : undefined],
    ["pFood", "food_cost_fils", r?.waste_fils ? `${t("wasteCost")} ${money(r.waste_fils)}` : t("pFoodD")],
    ["pWages", "wages_fils", t("pWagesD")],
    ["pProfit", "profit_fils", r?.missing_cost_lines ? t("pCostsMissing") : margin === null ? undefined : `${t("marginLabel")} ${margin}%`],
  ];
  // Costs going up is bad, sales/profit going up is good.
  const good = (k: keyof Report, d: number) => (k === "food_cost_fils" || k === "wages_fils" ? d < 0 : d > 0);

  return (
    <div className="@container flex flex-col gap-4 max-sm:gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <ToggleGroup type="single" variant="segmented" value={String(days)} onValueChange={(v) => v && setDays(Number(v) as Span)} aria-label={t("pRange")}>
          {SPANS.map(([d, k]) => (
            <ToggleGroupItem key={d} value={String(d)}>
              {t(k)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {r && r.missing_cost_lines > 0 && (
          <p role="note" className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {t("pMissing").replace("{n}", String(r.missing_cost_lines))}
            <Button variant="link" size="xs" className="px-0" onClick={onMenu}>
              {t("pSetCosts")}
            </Button>
          </p>
        )}
      </div>

      <dl className={`grid shrink-0 grid-cols-2 rounded-lg bg-card ring-1 ring-border transition-opacity duration-base ease-sufra @3xl:grid-cols-4 ${cur.loading && r ? "opacity-60" : ""}`} aria-busy={cur.loading}>
        {cards.map(([label, k, note]) => {
          const v = r?.[k] ?? null;
          const d = v !== null && p ? v - p[k] : null;
          return (
            <div key={k} className="flex min-w-0 flex-col border-border px-5 py-4 not-first:border-s @max-3xl:odd:border-s-0 @max-3xl:nth-[n+3]:border-t max-sm:px-4">
              <dt className="order-2 mt-1.5 text-sm font-medium">{t(label)}</dt>
              <dd className={`order-1 truncate font-display text-[clamp(20px,4cqi,30px)] leading-none font-semibold tracking-tight ${k === "profit_fils" && v !== null && v < 0 ? "text-destructive" : ""}`}>
                <Count value={v === null ? "-" : money(v)} />
              </dd>
              <dd className="order-3 text-small text-muted-foreground">{note}</dd>
              {/* Always rendered (blank when there is no change) so cards keep their height between ranges. */}
              {(
                <dd className={cn("order-4 min-h-5 text-small text-muted-foreground", !d && "invisible")}>
                  <span className={d && good(k, d) ? "text-status-ready" : "text-destructive"}>
                    {d && d > 0 ? "+" : "−"}
                    {money(Math.abs(d ?? 0))}
                  </span>{" "}
                  {t(days === 1 ? "vsYesterday" : "vsPrev")}
                </dd>
              )}
            </div>
          );
        })}
      </dl>

      <div className="grid gap-4 max-sm:gap-3 xl:grid-cols-2 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SalesCostChart orders={orders.rows} days={orders.days} loading={orders.loading && orders.rows !== null} />
        <DishMargins orders={orders.rows} loading={orders.loading && orders.rows !== null} />
      </div>
      <VoidsList sb={sb} days={days} />
      <p className="shrink-0 text-small text-muted-foreground">{t("pHow")}</p>
    </div>
  );
}

/** Bars, not lines: each bucket is its own total. Order value is what guests ordered, so it can differ from paid sales. */
function SalesCostChart({ orders, days, loading }: { orders: CostOrder[] | null; days: number; loading: boolean }) {
  const { t } = useLang();
  const { tz, digits, money } = useVenue();
  const config = { sales: { label: t("pOrderValue"), color: "var(--primary)" }, cost: { label: t("pFood"), color: "var(--ochre)" } } satisfies ChartConfig;
  const data = salesCostSeries(orders ?? [], tz, days);
  const locale = "en-AE";
  const day = new Intl.DateTimeFormat(locale, days === 7 ? { weekday: "short", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" });
  const label = (k: string) => {
    if (days === 1) return `${k.padStart(2, "0")}:00`;
    const [y, m, d] = k.split("-").map(Number);
    return day.format(Date.UTC(y, m - 1, d));
  };
  const reduced = useReducedMotion();
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const empty = orders !== null && !data.some((b) => b.sales);
  return (
    <section aria-labelledby="pc-h" aria-busy={loading} className={cn(BOX, FADE, loading && "opacity-60")}>
      <div className="mb-3 flex shrink-0 flex-wrap items-baseline justify-between gap-3">
        <h2 id="pc-h" className="text-body font-semibold">{t("pChart")}</h2>
        <div className="flex gap-4 text-sm text-text-2">
          {(["sales", "cost"] as const).map((k) => (
            <span key={k} className="inline-flex items-center gap-2">
              <i aria-hidden className="size-2.5 rounded-[3px]" style={{ background: config[k].color }} />
              {config[k].label}
            </span>
          ))}
        </div>
      </div>
      <div className="relative" dir="ltr">
        <ChartContainer config={config} className="aspect-auto h-60 w-full sm:h-80">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={2} accessibilityLayer aria-label={t("pChart")}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} tickFormatter={label} />
            <YAxis orientation="left" tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => compact.format(v / 10 ** digits)} />
            {!empty && (
              <ChartTooltip
                cursor={{ fill: "var(--muted)" }}
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, p) => label(String(p?.[0]?.payload?.key ?? ""))}
                    formatter={(v, n) => (
                      <span className="flex w-full justify-between gap-4">
                        <span className="text-muted-foreground">{config[n as "sales" | "cost"].label}</span>
                        <b className="font-medium">{money(Number(v))}</b>
                      </span>
                    )}
                  />
                }
              />
            )}
            <Bar dataKey="sales" fill="var(--color-sales)" radius={[3, 3, 0, 0]} maxBarSize={22} animationDuration={320} animationEasing="ease-out" isAnimationActive={!reduced} />
            <Bar dataKey="cost" fill="var(--color-cost)" radius={[3, 3, 0, 0]} maxBarSize={22} animationDuration={320} animationEasing="ease-out" isAnimationActive={!reduced} />
          </BarChart>
        </ChartContainer>
        {empty && <p className="absolute inset-0 grid place-items-center text-sm text-text-2">{t("pNoOrders")}</p>}
      </div>
    </section>
  );
}

/** Margin = (order value - food cost) / order value. Unknown when any line of the dish had no cost. */
function DishMargins({ orders, loading }: { orders: CostOrder[] | null; loading: boolean }) {
  const { t } = useLang();
  const { money } = useVenue();
  const rows = dishMargins(orders ?? []);
  const th = "sticky top-0 border-b bg-card pb-2 text-start text-sm font-medium whitespace-nowrap text-muted-foreground";
  return (
    <section aria-labelledby="dm-h" aria-busy={loading} className={cn(BOX, FADE, loading && "opacity-60")}>
      <h2 id="dm-h" className="mb-3 shrink-0 text-body font-semibold">{t("pDishes")}</h2>
      {orders !== null && rows.length === 0 ? (
        <p className="grid flex-1 place-items-center py-8 text-sm text-text-2">{t("pNoOrders")}</p>
      ) : (
        <div className="relative max-h-80 panel-scroll">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={cn(th, "w-full")}>{t("pDish")}</th>
                <th className={cn(th, "ps-3 text-end")}>{t("pSold")}</th>
                <th className={cn(th, "ps-3 text-end")}>{t("pOrderValue")}</th>
                <th className={cn(th, "ps-3 text-end")}>{t("marginLabel")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const pct = d.missing || !d.sales ? null : Math.round(((d.sales - d.cost) / d.sales) * 100);
                return (
                  <tr key={d.name} className="border-b last:border-b-0">
                    <td className="min-w-28 py-2 break-words">{d.name}</td>
                    <td className="py-2 ps-3 text-end tabular-nums">{d.qty}</td>
                    <td className="py-2 ps-3 text-end font-mono whitespace-nowrap">{money(d.sales)}</td>
                    <td className={cn("py-2 ps-3 text-end font-mono whitespace-nowrap", pct === null ? "text-muted-foreground" : pct < 0 && "text-destructive")}>
                      {pct === null ? <span title={t("pNoCost")}>-<span className="sr-only">{t("pNoCost")}</span></span> : `${pct}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
