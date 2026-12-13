"use client";
import { Copy, Wifi } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";
import type { guestClient } from "@/lib/supabase/guest";

type WifiInfo = { ssid: string; password: string; security: string };

// Venue WiFi for a seated guest. guest_wifi returns null when unset or not seated.
// A web page cannot join a network, so the guest copies the password (the table card has a WiFi QR).
export function WifiCard({ sb, visitId }: { sb: ReturnType<typeof guestClient>; visitId: string | null }) {
  const { t } = useLang();
  const [wifi, setWifi] = useState<WifiInfo | null>(null);

  useEffect(() => {
    if (!visitId) return;
    sb.rpc("guest_wifi", { p_visit: visitId }).then(({ data }) => setWifi((data as WifiInfo | null) ?? null));
  }, [sb, visitId]);

  if (!wifi) return null;
  return (
    <section aria-labelledby="wifi-h" className="mx-4 mb-4 flex items-center gap-3 rounded-[16px] bg-card p-4">
      <Wifi aria-hidden className="size-5 shrink-0 text-text-2" />
      <div className="min-w-0 flex-1">
        <h2 id="wifi-h" className="text-sm font-bold">{t("wifiTitle")}</h2>
        <p className="truncate font-mono text-sm">{wifi.ssid}</p>
        {wifi.password && <p className="truncate font-mono text-sm text-text-2">{wifi.password}</p>}
      </div>
      {wifi.password && (
        <Button
          type="button"
          variant="secondary"
          className="min-h-12"
          onClick={() => navigator.clipboard.writeText(wifi.password).then(() => toast.success(t("wifiCopied")))}
        >
          <Copy aria-hidden />
          {t("wifiCopy")}
        </Button>
      )}
    </section>
  );
}
