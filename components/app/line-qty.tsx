import type { OrderLine } from "@/lib/types";

/** Billed quantity; the ordered count struck through before it once anything was removed. */
export function LineQty({ l }: { l: Pick<OrderLine, "quantity" | "billed_qty" | "removed_qty"> }) {
  return (
    <span className="tabular-nums">
      {l.removed_qty > 0 && (
        <s className="me-1 font-normal text-muted-foreground" aria-label={`${l.quantity} ordered`}>
          {l.quantity}
        </s>
      )}
      {l.billed_qty}
    </span>
  );
}
