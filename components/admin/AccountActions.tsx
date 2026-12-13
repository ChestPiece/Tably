"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ConfirmAction } from "@/components/app/confirm-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLang } from "@/lib/i18n";
import type { Restaurant } from "@/lib/types";
import { useVenue } from "@/lib/venue";
import type { AdminProps } from "./AdminApp";
import type { Member } from "./TeamAdmin";

function Row({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
  return (
    <section className="flex flex-col items-start gap-3 border-t py-5 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex flex-col gap-1">
        <h2 className="font-medium">{title}</h2>
        <p className="text-sm text-muted-foreground">{desc}</p>
      </div>
      {children}
    </section>
  );
}

/** Settings, Account: hand over, close or reopen the restaurant, delete the owner's own login. The database holds the rules. */
export function AccountActions({ sb, run, restaurant, email, team }: AdminProps & { restaurant: Restaurant; email: string; team: Member[] }) {
  const { t } = useLang();
  const { tz } = useVenue();
  const router = useRouter();
  const [heir, setHeir] = useState("");
  const [password, setPassword] = useState("");
  const staff = team.filter((m) => m.role === "staff");
  const nameOf = (m?: Member) => m?.display_name ?? t("staffMember");
  const heirName = nameOf(staff.find((m) => m.user_id === heir));
  const closed = restaurant.closed_at;
  const leave = (to: string) => {
    router.replace(to);
    router.refresh();
  };

  const setClosed = (at: string | null) =>
    run(() => sb.from("restaurants").update({ closed_at: at }).eq("id", restaurant.id), t(at ? "venueClosed" : "venueReopened"));

  async function transfer() {
    const { error } = await sb.rpc("transfer_ownership", { p_user: heir });
    if (error) throw error;
    leave("/staff");
  }

  async function deleteMe() {
    // Same re-check as a password change: an unattended laptop must not be enough.
    const check = await sb.auth.signInWithPassword({ email, password });
    if (check.error) throw new Error(check.error.code === "invalid_credentials" ? "WRONG_PASSWORD" : "");
    const { error } = await sb.rpc("delete_my_account");
    if (error) throw error;
    await sb.auth.signOut({ scope: "local" }); // the login is gone, only this browser's cookies are left
    leave("/login");
  }

  return (
    <div className="flex flex-col">
      <Row title={t("transferTitle")} desc={t(staff.length ? "transferDesc" : "transferNobody")}>
        {staff.length > 0 && (
          <div className="flex w-full flex-wrap gap-3">
            <Select value={heir} onValueChange={setHeir}>
              <SelectTrigger size="sm" className="min-w-0 flex-1 basis-48 sm:max-w-64" aria-label={t("transferPick")}>
                <SelectValue placeholder={t("transferPick")} />
              </SelectTrigger>
              <SelectContent>
                {staff.map((m) => <SelectItem key={m.user_id} value={m.user_id}>{nameOf(m)}</SelectItem>)}
              </SelectContent>
            </Select>
            <ConfirmAction
              title={t("transferConfirm").replace("{n}", heirName)}
              description={t("transferBody")}
              confirmLabel={t("transfer")}
              cancelLabel={t("cancel")}
              onConfirm={transfer}
              trigger={<Button type="button" size="sm" variant="secondary" disabled={!heir}>{t("transfer")}</Button>}
            />
          </div>
        )}
      </Row>

      <Row
        title={t(closed ? "reopenTitle" : "closeVenueTitle")}
        desc={
          closed
            ? t("closedSince").replace("{d}", new Intl.DateTimeFormat("en-AE", { dateStyle: "long", timeStyle: "short", timeZone: tz }).format(new Date(closed)))
            : t("closeDesc")
        }
      >
        {closed ? (
          <ConfirmAction
            title={t("reopenConfirm").replace("{n}", restaurant.name)}
            description={t("reopenBody")}
            confirmLabel={t("reopen")}
            cancelLabel={t("cancel")}
            onConfirm={() => setClosed(null)}
            trigger={<Button type="button" size="sm" variant="secondary">{t("reopenTitle")}</Button>}
          />
        ) : (
          <ConfirmAction
            tone="destructive"
            title={t("closeConfirm").replace("{n}", restaurant.name)}
            description={t("closeVenueBody")}
            confirmLabel={t("closeVenue")}
            cancelLabel={t("cancel")}
            onConfirm={() => setClosed(new Date().toISOString())}
            trigger={<Button type="button" size="sm" variant="secondary">{t("closeVenueTitle")}</Button>}
          />
        )}
      </Row>

      <Row title={t("deleteMeTitle")} desc={t("deleteMeDesc")}>
        <ConfirmAction
          tone="destructive"
          title={t("deleteMeConfirm")}
          description={t("deleteMeBody")}
          confirmLabel={t("deleteAccount")}
          cancelLabel={t("cancel")}
          ready={!!password}
          onClose={() => setPassword("")}
          onConfirm={deleteMe}
          trigger={<Button type="button" size="sm" variant="ghost" className="-ms-3 text-destructive hover:text-destructive">{t("deleteMeTitle")}</Button>}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="del-pw" className="text-sm font-medium">{t("currentPassword")}</label>
            <Input id="del-pw" type="password" size="sm" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </ConfirmAction>
      </Row>
    </div>
  );
}
