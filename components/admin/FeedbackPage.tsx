"use client";
import { Star, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/app/empty-state";
import { ResponsiveSheet } from "@/components/app/responsive-sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatDateTime, tableLabel } from "@/lib/format";
import { useLang, type Key } from "@/lib/i18n";
import type { MenuItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useVenue } from "@/lib/venue";
import type { AdminProps } from "./AdminApp";
import { KpiStrip, PANEL } from "./OwnerHome";
import { ReplyForm, type QueueRow } from "./ReplyQueue";
import { spanRange } from "./use-profit";

type Row = {
  id: string; user_id: string; rating: number; note: string | null; created_at: string; handled_action: "offer" | "thanked" | "dismissed" | null;
  visits: { table_number: number; visit_guests: { user_id: string | null; display_name: string | null; guest_id: string | null }[] } | null;
};
type Data = { rows: Row[]; queue: Map<string, QueueRow> };
type Props = { sb: AdminProps["sb"]; rid: string; venue: string; menu: MenuItem[]; selected: string | null; onSelect: (id: string | null) => void };

type Filter = "all" | "low" | "reply";
const FILTERS: [Filter, Key][] = [["all", "fAll"], ["low", "fbLowCount"], ["reply", "rqTitle"]];
// Columns that drop out when the page is narrow (phone, or the rail is open); the comment cell carries them instead.
const wide = "@max-3xl:hidden";

/** Guest ratings from the last 30 days, newest first. A row opens the full comment, and the reply form when the guest left a phone number. */
export function FeedbackPage({ sb, rid, venue, menu, selected, onSelect }: Props) {
  const { lang, t } = useLang();
  const { tz } = useVenue();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    const { from } = spanRange(30, tz);
    let live = true;
    Promise.all([
      sb
        .from("visit_feedback")
        .select("id, user_id, rating, note, created_at, handled_action, visits(table_number, visit_guests!visit_guests_visit_id_fkey(user_id, display_name, guest_id))")
        .gte("created_at", from)
        .order("created_at", { ascending: false })
        .limit(500),
      sb.rpc("reply_queue"),
    ]).then(([f, q]) => {
      if (!live) return;
      setFailed(!!(f.error || q.error));
      if (f.error || q.error) return;
      setData({ rows: f.data as unknown as Row[], queue: new Map((q.data as QueueRow[]).map((r) => [r.feedback_id, r])) });
    });
    return () => {
      live = false;
    };
  }, [sb, tz, tick]);

  if (!data)
    return (
      <div className={cn(PANEL, "flex flex-1 flex-col", failed && "justify-center")}>
        {failed ? (
          <EmptyState icon={WifiOff} title={t("fbFailed")} body={t("pageFailed")} action={<Button size="sm" onClick={() => setTick((x) => x + 1)}>{t("tryAgain")}</Button>} />
        ) : (
          <div role="status" aria-label={t("fbLoading")} className="grid gap-3">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-11" />)}
          </div>
        )}
      </div>
    );

  const { rows, queue } = data;
  if (!rows.length)
    return (
      <div className={cn(PANEL, "flex flex-1 flex-col justify-center")}>
        <EmptyState icon={Star} title={t("fbEmptyTitle")} body={t("fbEmpty")} />
      </div>
    );

  const when = (r: Row) => formatDateTime(r.created_at, lang, tz);
  const seat = (r: Row) => r.visits?.visit_guests.find((g) => g.user_id === r.user_id);
  const guest = (r: Row) => queue.get(r.id)?.guest_name || seat(r)?.display_name || t("rqGuest");
  const status = (r: Row): Key => (r.handled_action ? (r.handled_action === "dismissed" ? "fbDismissed" : "fbReplied") : seat(r)?.guest_id ? "rqTitle" : "fbNoPhone");
  const match = (f: Filter, r: Row) => f === "all" || (f === "low" ? r.rating <= 3 : status(r) === "rqTitle");
  const count = (f: Filter) => rows.filter((r) => match(f, r)).length;
  const shown = rows.filter((r) => match(filter, r));
  const open = rows.find((r) => r.id === selected) ?? null;
  const reply = open && queue.get(open.id);

  return (
    <div className="@container flex flex-col gap-4 max-sm:gap-3">
      <KpiStrip
        items={[
          [t("fbAvg"), (rows.reduce((n, r) => n + r.rating, 0) / rows.length).toFixed(1), t("fbAvgD")],
          [t("fbCount"), String(rows.length), t("fbCountD")],
          [t("fbLowCount"), String(count("low")), t("fbLowCountD")],
          [t("rqTitle"), String(count("reply")), t("fbWaitD")],
        ]}
      />
      <div className="grid items-start gap-4 max-sm:gap-3 @4xl:grid-cols-[minmax(0,1fr)_260px]">
        <section aria-label={t("navFeedback")} className={cn(PANEL, "min-w-0")}>
          <ToggleGroup type="single" variant="segmented" value={filter} onValueChange={(v) => v && setFilter(v as Filter)} aria-label={t("navFeedback")} className="mb-4 max-w-full overflow-x-auto scroll-cue">
            {FILTERS.map(([id, label]) => (
              <ToggleGroupItem key={id} value={id} className="h-9 px-4 whitespace-nowrap max-sm:px-3">
                {t(label)}
                <span className="text-text-2 tabular-nums">{count(id)}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {!shown.length ? (
            <p className="py-12 text-center text-sm text-text-2">{t("fbNone")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("fbRating")}</TableHead>
                  <TableHead className="w-full">{t("fbComment")}</TableHead>
                  <TableHead className={wide}>{t("guest")}</TableHead>
                  <TableHead className={wide}>{t("table")}</TableHead>
                  <TableHead className={wide}>{t("fbWhen")}</TableHead>
                  <TableHead className={wide}>{t("colStatus")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((r) => {
                  const picked = r.id === selected;
                  const st = status(r);
                  return (
                    <TableRow key={r.id} className={cn("relative", picked && "bg-muted")}>
                      <TableCell className="align-top">
                        <Rating n={r.rating} />
                      </TableCell>
                      <TableCell className="min-w-40 align-top whitespace-normal">
                        <button
                          type="button"
                          aria-current={picked || undefined}
                          onClick={() => onSelect(picked ? null : r.id)}
                          className={cn(
                            "block w-full text-start outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
                            !r.note && "text-text-2",
                          )}
                        >
                          <span className="line-clamp-3 [overflow-wrap:anywhere]">{r.note ?? t("fbNoComment")}</span>
                        </button>
                        {r.rating <= 3 && !r.handled_action && <span className="mt-0.5 block font-medium text-destructive">{t("fbLow")}</span>}
                        <span className="mt-0.5 block text-text-2 @3xl:hidden">
                          {guest(r)}
                          {r.visits && `, ${t("table").toLowerCase()} ${r.visits.table_number}`}
                          <span className="block">{when(r)}</span>
                          <span className={cn("block", st === "rqTitle" && "font-medium text-foreground")}>{t(st)}</span>
                        </span>
                      </TableCell>
                      <TableCell className={cn(wide, "max-w-36 truncate align-top")}>{guest(r)}</TableCell>
                      <TableCell className={cn(wide, "align-top font-mono")}>{r.visits ? tableLabel(lang, r.visits.table_number) : "-"}</TableCell>
                      <TableCell className={cn(wide, "align-top font-mono")}>{when(r)}</TableCell>
                      <TableCell className={cn(wide, "align-top", st === "rqTitle" ? "font-medium" : "text-text-2")}>{t(st)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </section>

        <section aria-labelledby="fb-mix-h" className={PANEL}>
          <h2 id="fb-mix-h" className="mb-3 text-body font-semibold">{t("fbBreakdown")}</h2>
          <ul className="grid gap-2.5 text-sm">
            {[5, 4, 3, 2, 1].map((n) => {
              const c = rows.filter((r) => r.rating === n).length;
              return (
                <li key={n} className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3">
                  <span className="whitespace-nowrap">{n === 1 ? t("fbStar1") : t("fbStarsN").replace("{n}", String(n))}</span>
                  <span aria-hidden className="h-1.5 rounded-full bg-muted">
                    <i className="block h-full rounded-full bg-foreground" style={{ width: `${(c / rows.length) * 100}%` }} />
                  </span>
                  <span className="min-w-5 text-end text-text-2 tabular-nums">{c}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <ResponsiveSheet open={!!open} onOpenChange={(o) => !o && onSelect(null)} title={open ? guest(open) : ""} full rail>
        {open &&
          (reply ? (
            <ReplyForm
              key={open.id}
              sb={sb}
              rid={rid}
              venue={venue}
              menu={menu}
              row={reply}
              onDone={() => {
                onSelect(null);
                setTick((x) => x + 1);
              }}
            />
          ) : (
            <div className="grid gap-4 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Rating n={open.rating} />
                {open.visits && <span>{t("table")} {open.visits.table_number}</span>}
                <span className="text-text-2">{when(open)}</span>
              </div>
              <p className={cn("text-body [overflow-wrap:anywhere]", !open.note && "text-text-2")}>{open.note ?? t("fbNoComment")}</p>
              <p className="border-t pt-4 text-text-2">{t(status(open) === "fbNoPhone" ? "fbNoPhoneBody" : status(open))}</p>
            </div>
          ))}
      </ResponsiveSheet>
    </div>
  );
}

function Rating({ n }: { n: number }) {
  return (
    <span className={cn("inline-flex items-center gap-1 font-medium whitespace-nowrap tabular-nums", n <= 3 && "text-destructive")}>
      <Star aria-hidden className="size-4" fill="currentColor" />
      {n}/5
    </span>
  );
}
