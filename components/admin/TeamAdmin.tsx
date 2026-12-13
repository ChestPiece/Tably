"use client";
import { Check, Copy, Loader2, Mail, MessageCircle, QrCode, Send } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { ConfirmAction } from "@/components/app/confirm-action";
import { ResponsiveSheet } from "@/components/app/responsive-sheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, MAX_MINOR, minorToInput, parseMinor } from "@/lib/format";
import { sendErrorText, useLang, type Key } from "@/lib/i18n";
import { inviteState, type InviteStatus } from "@/lib/invites";
import { useVenue } from "@/lib/venue";
import { cn } from "@/lib/utils";
import type { AdminProps } from "./AdminApp";
import { KpiStrip, PANEL } from "./OwnerHome";
import { Qr } from "./TablesAdmin";

// Columns that drop out when the page is narrow (phone, or the rail is open).
const wide = "@max-3xl:hidden";

export type Member = { user_id: string; role: string; display_name: string | null };
export type Invite = { email: string; role: string; token: string } & InviteStatus;

// Two roles: owner and staff. Invites always make staff.
const roleKey = (r: string): Key => (r === "owner" ? "roleOwner" : "roleStaff");

const Avatar = ({ c }: { c: string }) => (
  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold uppercase">
    {c}
  </span>
);

type Shift = { id: string; user_id: string | null; staff_name: string | null; started_at: string; ended_at: string | null; rate_fils: number };
const H14 = 14 * 3600e3;
const shiftMs = (s: Shift) => (s.ended_at ? Date.parse(s.ended_at) : Math.min(Date.now(), Date.parse(s.started_at) + H14)) - Date.parse(s.started_at);

export function TeamAdmin({ sb, me, rid, venue, team, invites, mutate, run }: AdminProps & { me: string; rid: string; venue: string; team: Member[]; invites: Invite[] }) {
  const { t } = useLang();
  const { digits, currency, money } = useVenue();
  const [selId, setSelId] = useState<string | null>(null);
  const sel = team.find((m) => m.user_id === selId) ?? null;
  // Pay and shifts are owner-only tables, loaded here (and reloaded after each change).
  const [rates, setRates] = useState<Record<string, string>>({});
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    sb.from("staff_pay").select("user_id, hourly_rate_fils").eq("restaurant_id", rid).then(({ data }) =>
      setRates(Object.fromEntries((data ?? []).map((p) => [p.user_id, minorToInput(p.hourly_rate_fils, digits)]))),
    );
    sb.from("shifts").select("id, user_id, staff_name, started_at, ended_at, rate_fils").eq("restaurant_id", rid)
      // A shift left open stays listed however old it is, or nobody can close it.
      .or(`ended_at.is.null,started_at.gte.${new Date(Date.now() - 14 * 864e5).toISOString()}`).order("started_at", { ascending: false })
      .then(({ data }) => setShifts((data ?? []) as Shift[]));
  }, [sb, rid, tick, digits]);

  async function saveRate(uid: string) {
    const f = parseMinor(rates[uid] ?? "", digits);
    if (f === null || f > MAX_MINOR) return toast.error(t("badPrice"));
    if (await mutate(() => sb.from("staff_pay").upsert({ restaurant_id: rid, user_id: uid, hourly_rate_fils: f }), t("rateSaved"))) setTick((x) => x + 1);
  }
  async function fixHours(s: Shift, hours: number) {
    const ended = new Date(Date.parse(s.started_at) + hours * 3600e3).toISOString();
    if (await mutate(() => sb.from("shifts").update({ ended_at: ended }).eq("id", s.id), t("hoursSaved"))) setTick((x) => x + 1);
  }
  const [sharing, setSharing] = useState<Invite | null>(null);
  const [now] = useState(() => Date.now());
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [inviting, setInviting] = useState<string | null>(null); // the email being sent
  const n = (s: string, v: string) => s.replace("{n}", v);

  async function invite() {
    const v = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) {
      setErr(t("badEmail"));
      return document.getElementById("invite-email")?.focus();
    }
    setErr("");
    if (await send(v)) setEmail("");
  }

  // Creates or renews the invite and emails it. When only the email fails, the invite exists: offer the link to share.
  async function send(to: string) {
    setInviting(to);
    let sent: { invite: Invite; sent: boolean; error: string | null } | null = null;
    const ok = await mutate(async () => {
      const res = await fetch("/api/invites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: to }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return { error: { message: String(body.error ?? "") } };
      sent = body;
      return { error: null };
    });
    setInviting(null);
    if (!ok || !sent) return false;
    const { invite: i, sent: emailed, error: code } = sent as { invite: Invite; sent: boolean; error: string | null };
    if (emailed) toast.success(n(t("inviteEmailed"), i.email));
    else {
      toast.error(t("inviteFailed").replace("{r}", sendErrorText(code)));
      setSharing(i);
    }
    return true;
  }
  const inviteLine = (i: Invite) => {
    const s = inviteState(i, now);
    return s === "failed" ? t("inviteFailed").replace("{r}", sendErrorText(i.send_error)) : t(s === "expired" ? "inviteExpired" : s === "opened" ? "inviteOpened" : "inviteSent");
  };

  // Totals for the last 14 days. A shift left open from before that is listed, not counted.
  const totals = (xs: Shift[]) =>
    xs
      .filter((x) => Date.parse(x.started_at) >= now - 14 * 864e5)
      .reduce((a, x) => ({ hours: a.hours + shiftMs(x) / 3600e3, pay: a.pay + Math.round((shiftMs(x) / 3600e3) * x.rate_fils) }), { hours: 0, pay: 0 });
  const all = totals(shifts);
  const onShift = new Set(shifts.filter((x) => !x.ended_at).map((x) => x.user_id));

  return (
    <div className="@container flex flex-col gap-4 max-sm:gap-3">
      <KpiStrip
        items={[
          [t("teamMembers"), String(team.length), t("tmMembersD")],
          [t("tmOnShift"), String(onShift.size), t("tmOnShiftD")],
          [t("tmHours"), all.hours.toFixed(1), t("tm14")],
          [t("tmWages"), money(all.pay), t("tm14")],
        ]}
      />
      <div className="grid gap-4 max-sm:gap-3 @4xl:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="members-h" className={cn(PANEL, "min-w-0")}>
          <h2 id="members-h" className="mb-3 text-body font-semibold">{t("teamMembers")}</h2>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-full">{t("colName")}</TableHead>
                <TableHead className={wide}>{t("colRole")}</TableHead>
                <TableHead>{t("colStatus")}</TableHead>
                <TableHead className={cn(wide, "text-end")}>{t("tmRate")}</TableHead>
                <TableHead className={cn(wide, "text-end")}>{t("tmHours")}</TableHead>
                <TableHead className={cn(wide, "text-end")}>{t("tmWages")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {team.map((m) => {
                const name = m.display_name ?? t("staffMember");
                const rate = parseMinor(rates[m.user_id] ?? "", digits);
                const sum = totals(shifts.filter((x) => x.user_id === m.user_id));
                const on = onShift.has(m.user_id);
                const picked = selId === m.user_id;
                return (
                  // Row opens the member in the right rail (rate, shifts, remove).
                  <TableRow key={m.user_id} className={cn("relative", picked && "bg-muted")}>
                    <TableCell className="whitespace-normal">
                      <div className="flex items-center gap-3">
                        <Avatar c={name[0]} />
                        <span className="min-w-0">
                          <button
                            type="button"
                            aria-current={picked || undefined}
                            onClick={() => setSelId(picked ? null : m.user_id)}
                            className="text-start font-medium outline-none [overflow-wrap:anywhere] after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                          >
                            {name}
                            {m.user_id === me && <span className="font-normal text-text-2"> ({t("you")})</span>}
                          </button>
                          <span className="block text-text-2 @3xl:hidden">{t(roleKey(m.role))}, {sum.hours.toFixed(1)} {t("hShort")}, {money(sum.pay)}</span>
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className={wide}>{t(roleKey(m.role))}</TableCell>
                    <TableCell className={on ? "font-medium" : "text-text-2"}>{t(on ? "tmOnShift" : "tmOff")}</TableCell>
                    <TableCell className={cn(wide, "text-end", rate ? "font-mono" : "text-text-2")}>{rate ? money(rate) : t("rateNone")}</TableCell>
                    <TableCell className={cn(wide, "text-end font-mono")}>{sum.hours.toFixed(1)}</TableCell>
                    <TableCell className={cn(wide, "text-end font-mono")}>{money(sum.pay)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {invites.length > 0 && (
            <>
              <h3 className="mt-6 mb-2 text-sm font-medium text-text-2">{t("invitePending")}</h3>
              <ul className="border-t">
              {invites.map((i) => (
                <li key={i.token} className="flex items-center gap-x-4 gap-y-3 border-b py-3 max-sm:flex-wrap">
                  <Avatar c="@" />
                  <span className="min-w-0 flex-1 max-sm:basis-1/2">
                    <span className="block truncate" dir="ltr">{i.email}</span>
                    <span className="block text-sm text-muted-foreground">
                      {inviteLine(i)}
                    </span>
                  </span>
                  {/* Phones: the buttons go under the address, or they squeeze it to nothing. */}
                  <div className="flex items-center gap-2 max-sm:w-full max-sm:flex-wrap max-sm:[&_svg]:hidden">
                    <Button variant="secondary" size="sm" disabled={!!inviting} aria-label={n(t("resendN"), i.email)} onClick={() => send(i.email)}>
                      {inviting === i.email ? <Loader2 aria-hidden className="animate-spin" /> : <Send aria-hidden />}
                      {t("resend")}
                    </Button>
                    {inviteState(i, now) !== "expired" && (
                      <Button variant="secondary" size="sm" aria-label={n(t("shareInviteN"), i.email)} onClick={() => setSharing(i)}>
                        <QrCode aria-hidden />
                        {t("shareInvite")}
                      </Button>
                    )}
                    <Button
                      variant="link"
                      size="sm"
                      aria-label={n(t("cancelInviteN"), i.email)}
                      onClick={() => mutate(() => sb.from("staff_invites").delete().eq("token", i.token), t("inviteCancelled"))}
                    >
                      {t("cancel")}
                    </Button>
                  </div>
                </li>
              ))}
              </ul>
            </>
          )}
        </section>
        <form
          noValidate
          aria-labelledby="invite-h"
          className={PANEL}
          onSubmit={(e) => {
            e.preventDefault();
            invite();
          }}
        >
          <h2 id="invite-h" className="text-body font-semibold">{t("inviteStaff")}</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">{t("inviteDesc")}</p>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="invite-email" className="text-sm font-medium">{t("loginLabel")}</label>
              <Input
                id="invite-email"
                type="email"
                dir="ltr"
                size="sm"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={!!err}
                aria-describedby="invite-err"
                value={email}
                onChange={(e) => (setEmail(e.target.value), err && setErr(""))}
              />
              <p id="invite-err" aria-live="polite" className="min-h-5 text-sm text-destructive">{err}</p>
            </div>
            <Button type="submit" size="sm" disabled={!!inviting}>
              {!!inviting && inviting === email.trim().toLowerCase() && <Loader2 aria-hidden className="animate-spin" />}
              {t(inviting && inviting === email.trim().toLowerCase() ? "inviting" : "invite")}
            </Button>
          </div>
        </form>
      </div>

      <section aria-labelledby="shifts-h" className={PANEL}>
        <h2 id="shifts-h" className="text-body font-semibold">{t("shifts")}</h2>
        <p className="mt-1 mb-3 max-w-[75ch] text-sm text-muted-foreground">{t("shiftsDesc")}</p>
        <Shifts shifts={shifts} team={team} onFix={fixHours} />
      </section>

      <ResponsiveSheet open={!!sel} onOpenChange={(o) => !o && setSelId(null)} title={sel?.display_name ?? t("staffMember")} description={sel ? t(roleKey(sel.role)) : undefined} full rail>
        {sel && (
          <div className="flex flex-col gap-6">
            <form
              className="flex flex-col gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                saveRate(sel.user_id);
              }}
            >
              <label htmlFor="rail-rate" className="text-sm font-medium">{n(t("hourlyRateN"), sel.display_name ?? t("staffMember")).replace("{c}", currency)}</label>
              <div className="relative w-40">
                <Input
                  id="rail-rate"
                  size="sm"
                  inputMode="decimal"
                  dir="ltr"
                  autoComplete="off"
                  placeholder="0.00"
                  className="pe-16 text-start"
                  value={rates[sel.user_id] ?? ""}
                  onChange={(e) => setRates((p) => ({ ...p, [sel.user_id]: e.target.value }))}
                  onBlur={(e) => e.target.value.trim() && saveRate(sel.user_id)}
                />
                <span aria-hidden className="pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-xs text-muted-foreground">{t("perHour").replace("{c}", currency)}</span>
              </div>
            </form>
            <section aria-labelledby="rail-shifts-h">
              <h3 id="rail-shifts-h" className="mb-2 text-sm font-medium">{t("shifts")}</h3>
              <Shifts compact shifts={shifts.filter((x) => x.user_id === sel.user_id)} team={team} onFix={fixHours} />
            </section>
            {sel.user_id !== me && (
              <div className="flex flex-col items-start gap-2 border-t pt-4">
                <ConfirmAction
                  tone="destructive"
                  title={n(t("removeMemberTitle"), sel.display_name ?? t("staffMember"))}
                  description={t("removeMemberBody")}
                  confirmLabel={t("remove")}
                  cancelLabel={t("cancel")}
                  onConfirm={() => run(() => sb.from("staff_members").delete().eq("restaurant_id", rid).eq("user_id", sel.user_id), t("memberRemoved")).then(() => (setSelId(null), setTick((x) => x + 1)))}
                  trigger={
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                      {n(t("removeMemberN"), sel.display_name ?? t("staffMember"))}
                    </Button>
                  }
                />
                {sel.role === "staff" && (
                  <ConfirmAction
                    tone="destructive"
                    title={n(t("deleteStaffTitle"), sel.display_name ?? t("staffMember"))}
                    description={t("deleteStaffBody")}
                    confirmLabel={t("deleteAccount")}
                    cancelLabel={t("cancel")}
                    typed={sel.display_name?.trim() || t("staffMember")}
                    onConfirm={() => run(() => sb.rpc("delete_staff_account", { p_user: sel.user_id }), t("staffDeleted")).then(() => (setSelId(null), setTick((x) => x + 1)))}
                    trigger={
                      <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                        {t("deleteAccount")}
                      </Button>
                    }
                  />
                )}
              </div>
            )}
          </div>
        )}
      </ResponsiveSheet>
      <ShareInvite invite={sharing} venue={venue} roleName={sharing ? t(roleKey(sharing.role)) : ""} onClose={() => setSharing(null)} />
    </div>
  );
}

/** Backup for the invite email (app/api/invites): the owner shares the one-person link by copy, WhatsApp, email or a QR to scan in person. */
function ShareInvite({ invite, venue, roleName, onClose }: { invite: Invite | null; venue: string; roleName: string; onClose: () => void }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  if (!invite) return <Dialog open={false} />;
  const path = `/join/${invite.token}`;
  const link = `${location.origin}${path}`;
  const msg = `${t("inviteMsg").replace("{v}", venue).replace("{r}", roleName)}
${link}`;
  const subject = t("inviteSubject").replace("{v}", venue);
  return (
    <Dialog open onOpenChange={(o) => !o && (setCopied(false), onClose())}>
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("sendInviteTitle").replace("{n}", invite.email)}</DialogTitle>
          <DialogDescription>{t("sendInviteBody")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="invite-link" className="text-sm font-medium">{t("inviteLink")}</label>
          <div className="flex gap-2">
            <Input id="invite-link" readOnly dir="ltr" size="sm" value={link} onClick={(e) => e.currentTarget.select()} className="min-w-0 flex-1" />
            <Button
              type="button"
              size="sm"
              className="w-28 shrink-0"
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              <span aria-live="polite">{t(copied ? "copied" : "copyLink")}</span>
            </Button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="secondary" size="sm" asChild>
            <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">
              <MessageCircle aria-hidden />
              {t("byWhatsApp")}
            </a>
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <a href={`mailto:${invite.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`}>
              <Mail aria-hidden />
              {t("byEmail")}
            </a>
          </Button>
        </div>
        <div className="flex items-center gap-4 border-t pt-4">
          <Qr path={path} label={t("scanToJoin")} />
          <p className="text-sm text-muted-foreground">{t("scanToJoin")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Last 14 days of clock-ins, plus any shift still open. `compact` = the one-person list in the right rail. */
function Shifts({ compact, shifts, team, onFix }: { compact?: boolean; shifts: Shift[]; team: Member[]; onFix: (s: Shift, hours: number) => void }) {
  const { lang, t } = useLang();
  const { money, tz } = useVenue();
  if (!shifts.length) return <p className={compact ? "text-sm text-muted-foreground" : "border-t py-10 text-center text-sm text-text-2"}>{t("noShifts")}</p>;
  const rows = shifts.map((s) => {
    const hours = shiftMs(s) / 3600e3;
    return {
      s,
      name: team.find((m) => m.user_id === s.user_id)?.display_name ?? s.staff_name ?? t("staffMember"),
      hrs: hours.toFixed(2),
      pay: money(Math.round(hours * s.rate_fils)),
      start: formatDateTime(s.started_at, lang, tz),
    };
  });
  if (compact)
    return (
      <ul className="border-t">
        {rows.map(({ s, name, hrs, pay, start }) => (
          <li key={s.id} className="flex items-center gap-4 border-b py-3 text-sm">
            <span className="min-w-0 flex-1">
              {start}
              {!s.ended_at && ` · ${t("onShiftNow")}`}
            </span>
            <span className="text-muted-foreground">{pay}</span>
            <HoursInput name={name} hrs={hrs} onFix={(h) => onFix(s, h)} />
          </li>
        ))}
      </ul>
    );
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>{t("colName")}</TableHead>
          <TableHead className={wide}>{t("tmStarted")}</TableHead>
          <TableHead className={wide}>{t("tmEnded")}</TableHead>
          <TableHead className={cn(wide, "text-end")}>{t("tmPay")}</TableHead>
          <TableHead className="w-28">{t("tmHours")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ s, name, hrs, pay, start }) => (
          <TableRow key={s.id}>
            <TableCell className="whitespace-normal">
              <span className="font-medium [overflow-wrap:anywhere]">{name}</span>
              <span className="block text-text-2 @3xl:hidden">
                {start}
                {!s.ended_at && `, ${t("onShiftNow")}`}
                <span className="block">{pay}</span>
              </span>
            </TableCell>
            <TableCell className={cn(wide, "font-mono")}>{start}</TableCell>
            <TableCell className={cn(wide, s.ended_at ? "font-mono" : "font-medium")}>{s.ended_at ? formatDateTime(s.ended_at, lang, tz) : t("tmOnShift")}</TableCell>
            <TableCell className={cn(wide, "text-end font-mono")}>{pay}</TableCell>
            <TableCell>
              <HoursInput name={name} hrs={hrs} onFix={(h) => onFix(s, h)} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** The owner can correct hours (e.g. a forgotten clock-out, capped at 14 h). Saves on blur. */
function HoursInput({ name, hrs, onFix }: { name: string; hrs: string; onFix: (hours: number) => void }) {
  const { t } = useLang();
  return (
    <label className="relative block w-24 shrink-0">
      <span className="sr-only">{t("hoursFor").replace("{n}", name)}</span>
      <Input
        key={hrs}
        size="sm"
        inputMode="decimal"
        dir="ltr"
        defaultValue={hrs}
        className="pe-7 text-start"
        onBlur={(e) => {
          const h = Number(e.target.value);
          if (e.target.value === hrs) return;
          if (!(h >= 0 && h <= 14)) return (e.target.value = hrs), toast.error(t("badHours"));
          onFix(h);
        }}
      />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 end-2.5 grid place-items-center text-xs text-muted-foreground">{t("hShort")}</span>
    </label>
  );
}
