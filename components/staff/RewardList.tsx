"use client";
import { Gift } from "lucide-react";
import { useState } from "react";
import { ConfirmAction } from "@/components/app/confirm-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseMinor } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import type { Reward } from "@/lib/types";
import { useVenue } from "@/lib/venue";

/** null = the server works the discount out itself. Throws the DB error. */
export type ApplyReward = (r: Reward, discount: number | null) => Promise<void>;

/** A visit's rewards at the bill. Staff confirm the guest in person (name + last 4 digits) before applying. */
export function RewardList({ rewards, onApply }: { rewards: Reward[]; onApply: ApplyReward }) {
  if (!rewards.length) return null;
  return (
    <ul className="contents">
      {rewards.map((r) => (
        <li key={r.offer_id} className="contents">
          <RewardRow r={r} onApply={onApply} />
        </li>
      ))}
    </ul>
  );
}

function RewardRow({ r, onApply }: { r: Reward; onApply: ApplyReward }) {
  const { t } = useLang();
  const { money, digits } = useVenue();
  const [amount, setAmount] = useState("");
  if (r.used) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <Gift aria-hidden className="size-4" />
        {r.label} · {t("rewardUsed").replace("{a}", money(r.discount_fils ?? 0))}
      </span>
    );
  }
  // A free item without a menu dish has no price on the server: staff type the amount.
  const ask = r.kind === "free_item" && !r.item_id;
  return (
    <ConfirmAction
      title={r.label}
      description={t("rewardCheck").replace("{n}", r.guest_name || t("guest")).replace("{d}", r.phone_last4)}
      confirmLabel={t("rewardApply")}
      cancelLabel={t("cancel")}
      onConfirm={async () => {
        const d = ask ? parseMinor(amount, digits) : null;
        if (ask && !d) throw { message: "INVALID_DISCOUNT" };
        await onApply(r, d);
      }}
      trigger={
        <Button variant="outline" size="lg">
          <Gift aria-hidden />
          {r.label}
        </Button>
      }
    >
      {ask && (
        <div className="grid gap-1.5">
          <Label htmlFor={`rw-${r.offer_id}`}>{t("rewardAmount")}</Label>
          <Input id={`rw-${r.offer_id}`} inputMode="decimal" className="w-36" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
      )}
    </ConfirmAction>
  );
}
