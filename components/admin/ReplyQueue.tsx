"use client";
import { MessageCircle, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ResponsiveSheet } from "@/components/app/responsive-sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { parseMinor, tableLabel } from "@/lib/format";
import { errorText, useLang, type Key } from "@/lib/i18n";
import { offerLabel, offerMessage, thankMessage, waLink } from "@/lib/offers";
import { dayRange } from "@/lib/stats";
import { pick, type MenuItem, type OfferKind } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useVenue } from "@/lib/venue";
import type { AdminProps } from "./AdminApp";

export type QueueRow = {
  feedback_id: string; visit_id: string; guest_id: string; guest_name: string | null; phone: string;
  visit_count: number; rating: number; note: string | null; table_number: number | null; created_at: string;
};
type Handled = "offer" | "thanked" | "dismissed";
type Props = { sb: AdminProps["sb"]; rid: string; venue: string; menu: MenuItem[]; selected: string | null; onSelect: (id: string | null) => void };

/** Linked guests who rated a visit and have not had a reply yet. The owner answers from their own WhatsApp. */
export function ReplyQueue({ sb, rid, venue, menu, selected, onSelect }: Props) {
  const { lang, t } = useLang();
  const { tz } = useVenue();
  const [rows, setRows] = useState<QueueRow[] | null>(null);

  useEffect(() => {
    let live = true;
    sb.rpc("reply_queue").then(({ data, error }) => {
      if (!live) return;
      if (error) toast.error(errorText(lang, error));
      setRows((data ?? []) as QueueRow[]);
    });
    return () => {
      live = false;
    };
  }, [sb, lang]);

  const when = new Intl.DateTimeFormat(lang === "ar" ? "ar-AE-u-nu-latn" : "en-AE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: tz });
  const open = rows?.find((r) => r.feedback_id === selected) ?? null;
  const done = (id: string) => {
    setRows((rs) => rs?.filter((r) => r.feedback_id !== id) ?? null);
    onSelect(null);
  };

  return (
    <section aria-labelledby="rq-h" className="mb-6">
      <h2 id="rq-h" className="text-base font-semibold">
        {t("rqTitle")}
        {!!rows?.length && <span className="ms-2 text-muted-foreground tabular-nums">{rows.length}</span>}
      </h2>
      {rows === null ? (
        <p className="mt-2 text-sm text-muted-foreground">{t("fbLoading")}</p>
      ) : !rows.length ? (
        <p className="mt-2 text-sm text-muted-foreground">{t("rqEmpty")}</p>
      ) : (
        <ul className="relative mt-2 max-h-56 divide-y overflow-y-auto border-y">
          {rows.map((r) => (
            <li key={r.feedback_id}>
              <button
                type="button"
                onClick={() => onSelect(r.feedback_id === selected ? null : r.feedback_id)}
                aria-current={r.feedback_id === selected || undefined}
                className={cn("grid w-full gap-1 px-3 py-3 text-start hover:bg-muted aria-[current]:bg-muted", r.rating <= 2 && "bg-danger-bg")}
              >
                <span className="flex flex-wrap items-center gap-x-3 text-sm">
                  <span className="inline-flex items-center gap-1 font-medium tabular-nums">
                    <Star aria-hidden className="size-4" fill="currentColor" />
                    {r.rating}/5
                  </span>
                  <span className="font-medium">{r.guest_name || t("rqGuest")}</span>
                  <span>{t("rqVisit")} {r.visit_count}</span>
                  {r.table_number != null && <span>{tableLabel(lang, r.table_number)}</span>}
                  <span className="text-muted-foreground">{when.format(new Date(r.created_at))}</span>
                  {r.rating <= 2 && <span className="font-medium text-destructive">{t("fbLow")}</span>}
                </span>
                {r.note && <span className="line-clamp-2 text-sm [overflow-wrap:anywhere]">{r.note}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ResponsiveSheet open={!!open} onOpenChange={(o) => !o && onSelect(null)} title={open ? open.guest_name || t("rqGuest") : ""} full rail>
        {open && <ReplyForm key={open.feedback_id} sb={sb} rid={rid} venue={venue} menu={menu} row={open} onDone={() => done(open.feedback_id)} />}
      </ResponsiveSheet>
    </section>
  );
}

const KINDS: [OfferKind, Key][] = [["percent", "rqKindPercent"], ["fixed", "rqKindFixed"], ["free_item", "rqKindFree"], ["min_spend", "rqKindMin"]];
const ymd = (ms: number, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(ms);

function ReplyForm({ sb, rid, venue, menu, row, onDone }: { sb: Props["sb"]; rid: string; venue: string; menu: MenuItem[]; row: QueueRow; onDone: () => void }) {
  const { lang, t } = useLang();
  const { tz, money, digits } = useVenue();
  const [kind, setKind] = useState<OfferKind>("percent");
  const [pct, setPct] = useState("15");
  const [amount, setAmount] = useState("");
  const [min, setMin] = useState("");
  const [label, setLabel] = useState("");
  const [item, setItem] = useState("");
  const [today] = useState(() => ymd(Date.now(), tz));
  const [until, setUntil] = useState(() => ymd(Date.now() + 30 * 864e5, tz));
  const [note, setNote] = useState("");
  const [text, setText] = useState<string | null>(null); // null = follow the form
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const pctN = /^\d+$/.test(pct) ? Number(pct) : NaN;
  const amountF = parseMinor(amount, digits);
  const minF = parseMinor(min, digits);
  const errors: Record<string, string> = {};
  if (kind === "percent" && !(pctN >= 1 && pctN <= 100)) errors.pct = t("rqErrPercent");
  if ((kind === "fixed" || kind === "min_spend") && !amountF) errors.amount = t("rqErrAmount");
  if (kind === "min_spend" && !(minF && amountF && minF > amountF)) errors.min = t("rqErrMin");
  if (kind === "free_item" && !(label.trim() && label.trim().length <= 60)) errors.label = t("rqErrLabel");
  if (!until || until < today) errors.until = t("rqErrDate");

  const offer = {
    kind,
    percent: kind === "percent" ? pctN : null,
    amount_fils: kind === "fixed" || kind === "min_spend" ? amountF : null,
    min_spend_fils: kind === "min_spend" ? minF : null,
    item_id: kind === "free_item" && item ? item : null,
    label: kind === "free_item" ? label.trim() : "",
  };
  const name = offerLabel(offer, money, lang).slice(0, 60);
  const untilText = until ? new Intl.DateTimeFormat(lang === "ar" ? "ar-AE-u-nu-latn" : "en-AE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(until + "T12:00:00Z")) : "";
  const message = text ?? offerMessage({ lang, guestName: row.guest_name, venue, label: name, expires: untilText, note });

  const blur = (k: string) => () => setTouched((s) => ({ ...s, [k]: true }));
  const err = (k: string) =>
    touched[k] && errors[k] ? <p id={`rq-${k}-err`} className="text-sm text-destructive">{errors[k]}</p> : null;
  const aria = (k: string) => ({ onBlur: blur(k), "aria-invalid": !!(touched[k] && errors[k]), "aria-describedby": `rq-${k}-err` });

  const mark = async (action: Handled) => {
    const { error } = await sb.from("visit_feedback").update({ handled_at: new Date().toISOString(), handled_action: action }).eq("id", row.feedback_id);
    if (error) throw error;
  };
  // Open the tab inside the click so pop-up blockers allow it, then point it at WhatsApp once saved.
  const act = async (work: () => Promise<void>, link: string | null, ok: string) => {
    const tab = link ? window.open("about:blank", "_blank") : null;
    setBusy(true);
    try {
      await work();
      if (tab && link) tab.location.href = link;
      toast.success(ok);
      onDone();
    } catch (e) {
      tab?.close();
      toast.error(errorText(lang, e));
    } finally {
      setBusy(false);
    }
  };

  const send = () => {
    if (Object.keys(errors).length) {
      setTouched({ pct: true, amount: true, min: true, label: true, until: true });
      return;
    }
    act(async () => {
      const { error } = await sb.from("offers").insert({
        ...offer,
        label: name,
        restaurant_id: rid,
        guest_id: row.guest_id,
        source_visit_id: row.visit_id,
        note: note.trim() || null,
        expires_at: dayRange(new Date(until + "T12:00:00Z"), tz).end,
        sent_at: new Date().toISOString(),
      });
      if (error) throw error;
      await mark("offer");
    }, waLink(row.phone, message), t("rqSaved"));
  };

  return (
    <div className="grid gap-5">
      <div className="grid gap-1 text-sm">
        <span dir="ltr" className="font-medium tabular-nums">{row.phone}</span>
        <span className="text-muted-foreground">
          {row.rating}/5 · {t("rqVisit")} {row.visit_count}
        </span>
        {row.note && <p className="[overflow-wrap:anywhere]">{row.note}</p>}
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">{t("rqReward")}</legend>
        <ToggleGroup type="single" variant="segmented" value={kind} onValueChange={(v) => v && setKind(v as OfferKind)} className="grid w-full grid-cols-2">
          {KINDS.map(([k, key]) => (
            <ToggleGroupItem key={k} value={k} className="h-10 px-3">{t(key)}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </fieldset>

      {kind === "percent" && (
        <div className="grid gap-1.5">
          <Label htmlFor="rq-pct">{t("rqPercent")}</Label>
          <Input id="rq-pct" inputMode="numeric" className="w-28" value={pct} onChange={(e) => setPct(e.target.value)} {...aria("pct")} />
          {err("pct")}
        </div>
      )}
      {(kind === "fixed" || kind === "min_spend") && (
        <div className="grid gap-1.5">
          <Label htmlFor="rq-amount">{t("rqAmount")}</Label>
          <Input id="rq-amount" inputMode="decimal" className="w-36" value={amount} onChange={(e) => setAmount(e.target.value)} {...aria("amount")} />
          {err("amount")}
        </div>
      )}
      {kind === "min_spend" && (
        <div className="grid gap-1.5">
          <Label htmlFor="rq-min">{t("rqMinSpend")}</Label>
          <Input id="rq-min" inputMode="decimal" className="w-36" value={min} onChange={(e) => setMin(e.target.value)} {...aria("min")} />
          {err("min")}
        </div>
      )}
      {kind === "free_item" && (
        <>
          <div className="grid gap-1.5">
            <Label htmlFor="rq-label">{t("rqItemLabel")}</Label>
            <Input id="rq-label" maxLength={60} placeholder={t("rqItemPh")} value={label} onChange={(e) => setLabel(e.target.value)} {...aria("label")} />
            {err("label")}
          </div>
          <div className="grid gap-1.5">
            <Label id="rq-item-l">{t("rqItem")}</Label>
            <Select value={item || "none"} onValueChange={(v) => setItem(v === "none" ? "" : v)}>
              <SelectTrigger className="w-full" aria-labelledby="rq-item-l">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("rqItemNone")}</SelectItem>
                {menu.map((i) => <SelectItem key={i.id} value={i.id}>{pick(lang, i.name, i.name_ar)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor="rq-until">{t("rqExpires")}</Label>
        <Input id="rq-until" type="date" className="w-44" min={today} value={until} onChange={(e) => setUntil(e.target.value)} {...aria("until")} />
        {err("until")}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="rq-note">{t("rqNote")}</Label>
        <Input id="rq-note" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="rq-msg">{t("rqMessage")}</Label>
        <p id="rq-msg-hint" className="text-sm text-muted-foreground">{t("rqMessageHint")}</p>
        <Textarea id="rq-msg" rows={6} aria-describedby="rq-msg-hint" value={message} onChange={(e) => setText(e.target.value)} />
      </div>

      <div className="grid gap-2">
        <Button data-primary disabled={busy} onClick={send}>
          <MessageCircle aria-hidden />
          {t("rqSend")}
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => act(() => mark("thanked"), waLink(row.phone, thankMessage({ lang, guestName: row.guest_name, venue })), t("rqHandled"))}>
            {t("rqThank")}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => act(() => mark("dismissed"), null, t("rqHandled"))}>
            {t("rqDismiss")}
          </Button>
          <Button variant="ghost" className="ms-auto text-destructive" disabled={busy} onClick={() => setConfirmDelete(true)}>
            {t("rqDelete")}
          </Button>
        </div>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("rqDeleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("rqDeleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                act(async () => {
                  const { error } = await sb.from("guests").delete().eq("id", row.guest_id);
                  if (error) throw error;
                }, null, t("rqDeleted"))
              }
            >
              {t("rqDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
