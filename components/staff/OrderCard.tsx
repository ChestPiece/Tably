"use client";
import { Loader2 } from "lucide-react";
import { m } from "motion/react";
import { list, travel } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { formatAge, tableLabel } from "@/lib/format";
import { tr } from "@/lib/i18n";
import type { Lang, Order } from "@/lib/types";
import { lineExtras } from "@/lib/menu";
import { LineQty } from "@/components/app/line-qty";
import { cn } from "@/lib/utils";

type Props = {
  order: Order;
  now: number;
  lang: Lang;
  onAdvance: (o: Order) => void;
  onCancel: (o: Order) => void;
  onRemove: (o: Order) => void;
  busy: boolean;
  fresh?: boolean;
  /** Item name highlighted from the "To cook" panel; tickets without it fade. */
  highlight?: string | null;
  /** The guest's visit has an unused reward: staff apply it at the bill. */
  reward?: boolean;
  /** AnimatePresence popLayout measures the leaving card through this. */
  ref?: React.Ref<HTMLElement>;
};

/** Age thresholds for tickets on the line (minutes since the order came in). */
export const ageTone = (ms: number) => (ms >= 15 * 60e3 ? "late" : ms >= 10 * 60e3 ? "warn" : "");

// A ticket on the kitchen line. New = orange top edge, cooking = plain card; the button names the next step.
export function OrderCard({ order: o, now, lang, onAdvance, onCancel, onRemove, busy, fresh, highlight, reward, ref }: Props) {
  const isNew = o.status === "received";
  const ms = Math.max(0, now - new Date(o.created_at).getTime());
  const tone = ageTone(ms);
  const guest = o.guest_name ?? `${tr(lang, "guest")} ${o.guest_seq ?? "?"}`;
  const dim = highlight && !o.order_lines.some((l) => l.name === highlight);
  return (
    // layoutId: the same ticket flies from New to Cooking; siblings close the gap. New arrivals drop in once.
    <m.article
      ref={ref}
      layout="position"
      layoutId={o.id}
      initial={fresh ? { opacity: 0, y: -8 } : false}
      animate={{ opacity: 1, y: 0, transition: list }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
      transition={{ layout: travel }}
      className={cn(
        "flex flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground transition-[background-color] duration-slow ease-sufra",
        isNew && "border-t-4 border-t-order",
        fresh && "bg-muted",
      )}
      style={dim ? { opacity: 0.35 } : undefined}
    >
      <header className="flex items-baseline gap-2.5">
        <h3 className="font-mono text-title-2 leading-[0.9] font-semibold">
          <span className="sr-only">{tr(lang, "table")} </span>
          {tableLabel(lang, o.table_number)}
        </h3>
        <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          <span className="font-mono">#{o.number}</span> · {guest}
          {o.is_first_of_visit && ` · ${tr(lang, "newTable")}`}
        </p>
        {reward && <span className="shrink-0 rounded-sm border border-ochre px-1.5 text-sm font-medium whitespace-nowrap text-ochre-text">{tr(lang, "rewardBadge")}</span>}
        {o.guest_visit_no === 1 ? (
          <span className="shrink-0 rounded-sm border border-ochre px-1.5 text-sm font-medium whitespace-nowrap text-ochre-text">{tr(lang, "newGuest")}</span>
        ) : o.guest_visit_no ? (
          <span className="shrink-0 text-sm whitespace-nowrap text-muted-foreground">{tr(lang, "visitN").replace("{n}", String(o.guest_visit_no))}</span>
        ) : null}
        <p
          className={cn(
            "shrink-0 rounded-sm font-mono text-body font-semibold whitespace-nowrap text-text-2",
            tone === "warn" && "text-ochre-text",
            tone === "late" && "bg-danger-bg px-2 text-destructive",
          )}
        >
          {formatAge(ms, lang)}
          {tone === "late" && <span className="sr-only"> · {tr(lang, "late")}</span>}
        </p>
      </header>
      <ul className="grid gap-0.5 text-base">
        {o.order_lines.map((l) => (
          <li key={l.id} className={cn("grid grid-cols-[minmax(26px,auto)_minmax(0,1fr)] gap-x-1 leading-[1.35]", highlight === l.name && "text-ochre-text")}>
            <b className="font-semibold">
              <LineQty l={l} />
            </b>
            <span className={cn(!l.billed_qty && "text-muted-foreground line-through")}>
              {l.name}
              {lineExtras(lang, l) && <small className="text-sm text-text-2"> · {lineExtras(lang, l)}</small>}
            </span>
          </li>
        ))}
      </ul>
      {o.note && <p className="rounded-sm bg-danger-bg px-3 py-1.5 text-sm text-destructive">{o.note}</p>}
      <div className="flex items-center gap-1">
        <Button className="flex-1" disabled={busy} onClick={() => onAdvance(o)}>
          {busy && <Loader2 aria-hidden className="animate-spin" />}
          {tr(lang, isNew ? "actStart" : "actReady")}
        </Button>
        <Button
          variant="link"
          size="xs"
          className="h-12 shrink-0 text-muted-foreground"
          onClick={() => onRemove(o)}
          aria-label={`${tr(lang, "removeItem")}: ${tableLabel(lang, o.table_number)} #${o.number}`}
        >
          {tr(lang, "removeItem")}
        </Button>
        <Button
          variant="link"
          size="xs"
          className="h-12 shrink-0 text-muted-foreground"
          onClick={() => onCancel(o)}
          aria-label={`${tr(lang, "cancelOrder")}: ${tableLabel(lang, o.table_number)} #${o.number}`}
        >
          {tr(lang, "cancel")}
        </Button>
      </div>
    </m.article>
  );
}
