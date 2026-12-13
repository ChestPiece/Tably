"use client";
import { useState } from "react";
import { Loader2, Minus, Plus } from "lucide-react";
import { ResponsiveSheet } from "@/components/app/responsive-sheet";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { tr } from "@/lib/i18n";
import { tableLabel } from "@/lib/format";
import { lineExtras } from "@/lib/menu";
import type { Lang, MenuItem, Order } from "@/lib/types";

export type VoidKind = "returned" | "waste";

type Props = {
  order: Order | null;
  menu: MenuItem[];
  lang: Lang;
  onClose: () => void;
  onConfirm: (lineId: string, qty: number, kind: VoidKind, reason: string) => Promise<boolean>;
};

// Staff take units off a line after the kitchen started: returned (unopened, returnable dishes only)
// or written off as waste. "Charge anyway" writes nothing and keeps the line on the bill.
export function RemoveItemDialog({ order, menu, lang, onClose, onConfirm }: Props) {
  const lines = order?.order_lines.filter((l) => l.billed_qty > 0) ?? [];
  const [lineId, setLineId] = useState(lines[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<VoidKind | null>(null);
  const line = lines.find((l) => l.id === lineId);
  const max = line?.billed_qty ?? 1;
  const returnable = !!line && !!menu.find((i) => i.id === line.item_id)?.returnable;
  const ready = !!line && !!reason.trim() && !pending;
  const submit = async (kind: VoidKind) => {
    if (!line || !ready) return;
    setPending(kind);
    await onConfirm(line.id, qty, kind, reason.trim());
    setPending(null);
  };
  return (
    <ResponsiveSheet
      open={!!order}
      onOpenChange={(o) => !o && !pending && onClose()}
      title={tr(lang, "removeTitle")}
      description={order ? `${tableLabel(lang, order.table_number)} #${order.number} · ${tr(lang, "removeBody")}` : tr(lang, "removeBody")}
      footer={
        <div className="grid gap-2">
          {returnable && (
            <Button data-primary disabled={!ready} onClick={() => submit("returned")}>
              {pending === "returned" && <Loader2 aria-hidden className="animate-spin" />}
              {tr(lang, "voidReturn")}
            </Button>
          )}
          <Button variant={returnable ? "secondary" : "default"} disabled={!ready} onClick={() => submit("waste")}>
            {pending === "waste" && <Loader2 aria-hidden className="animate-spin" />}
            {tr(lang, "voidWaste")}
          </Button>
          <Button variant="secondary" disabled={!!pending} onClick={onClose}>
            {tr(lang, "chargeAnyway")}
          </Button>
        </div>
      }
    >
      <p className="mb-1.5 text-sm font-medium">{tr(lang, "removeWhich")}</p>
      <RadioGroup
        value={lineId}
        onValueChange={(v) => {
          setLineId(v);
          setQty(1);
        }}
        className="gap-1"
      >
        {lines.map((l) => (
          <Label key={l.id} htmlFor={`l-${l.id}`} className="flex min-h-12 items-center gap-3 rounded-md border border-input bg-card px-4 font-medium has-data-[state=checked]:border-foreground has-data-[state=checked]:shadow-[inset_0_0_0_1px_var(--foreground)]">
            <RadioGroupItem id={`l-${l.id}`} value={l.id} />
            <span className="min-w-0 flex-1">
              <span className="tabular-nums">{l.billed_qty}</span> × {l.name}
              {lineExtras(lang, l) && <small className="block text-sm font-normal text-text-2">{lineExtras(lang, l)}</small>}
            </span>
          </Label>
        ))}
      </RadioGroup>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span id="remove-qty" className="text-sm font-medium">
          {tr(lang, "removeQty")}
        </span>
        <div role="group" aria-labelledby="remove-qty" className="flex items-center gap-2">
          <Button variant="secondary" size="icon" className="size-12" aria-label="−1" disabled={qty <= 1} onClick={() => setQty((n) => n - 1)}>
            <Minus aria-hidden />
          </Button>
          <output aria-live="polite" className="w-8 text-center font-mono text-body font-semibold">
            {qty}
          </output>
          <Button variant="secondary" size="icon" className="size-12" aria-label="+1" disabled={qty >= max} onClick={() => setQty((n) => n + 1)}>
            <Plus aria-hidden />
          </Button>
        </div>
      </div>
      <Label htmlFor="remove-reason" className="mt-4 mb-1.5">
        {tr(lang, "removeReason")}
      </Label>
      <Textarea id="remove-reason" maxLength={200} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
    </ResponsiveSheet>
  );
}
