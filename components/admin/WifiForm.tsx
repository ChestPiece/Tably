"use client";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLang } from "@/lib/i18n";
import type { AdminProps } from "./AdminApp";

// Venue WiFi. Seated guests see it in the app (guest_wifi) and on the printed table cards.
// Empty network name = no WiFi shown anywhere (the row is deleted).
export function WifiForm({ sb, rid }: { sb: AdminProps["sb"]; rid: string }) {
  const { t } = useLang();
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    sb.from("restaurant_wifi").select("ssid, password").eq("restaurant_id", rid).maybeSingle().then(({ data }) => {
      if (!data) return;
      setSsid(data.ssid);
      setPassword(data.password);
    });
  }, [sb, rid]);

  async function submit() {
    setBusy(true);
    const name = ssid.trim();
    const { error } = name
      ? await sb.from("restaurant_wifi").upsert({ restaurant_id: rid, ssid: name, password, security: password ? "WPA" : "nopass" })
      : await sb.from("restaurant_wifi").delete().eq("restaurant_id", rid);
    setBusy(false);
    if (error) return toast.error(t("wifiSaveFailed"));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <form
      noValidate
      className="grid gap-x-5 gap-y-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="wf-ssid" className="text-sm font-medium">{t("wifiName")}</label>
        <Input id="wf-ssid" size="sm" maxLength={32} autoComplete="off" value={ssid} onChange={(e) => setSsid(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="wf-pass" className="text-sm font-medium">{t("wifiPassword")}</label>
        <Input id="wf-pass" size="sm" maxLength={63} autoComplete="off" className="font-mono" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="wf-hint" />
      </div>
      <p id="wf-hint" className="text-sm text-muted-foreground sm:col-span-2">{t("wifiHint")}</p>
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? <Loader2 aria-hidden className="animate-spin" /> : saved && <Check aria-hidden />}
          <span aria-live="polite">{t(busy ? "saving" : saved ? "saved" : "save")}</span>
        </Button>
      </div>
    </form>
  );
}
