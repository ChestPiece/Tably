import type { Lang, OfferKind } from "./types.ts";

type OfferShape = { kind: OfferKind; percent?: number | null; amount_fils?: number | null; min_spend_fils?: number | null; label?: string | null };

/** Short name of a reward, e.g. "15% off" or "AED 50 off a bill over AED 200". Free items use their own label. */
export function offerLabel(o: OfferShape, money: (fils: number) => string, lang: Lang): string {
  const ar = lang === "ar";
  switch (o.kind) {
    case "percent":
      return ar ? `خصم ${o.percent}%` : `${o.percent}% off`;
    case "fixed":
      return ar ? `خصم ${money(o.amount_fils ?? 0)}` : `${money(o.amount_fils ?? 0)} off`;
    case "min_spend":
      return ar
        ? `خصم ${money(o.amount_fils ?? 0)} على فاتورة فوق ${money(o.min_spend_fils ?? 0)}`
        : `${money(o.amount_fils ?? 0)} off a bill over ${money(o.min_spend_fils ?? 0)}`;
    case "free_item":
      return o.label ?? "";
  }
}

/** The WhatsApp text the owner sends from their own phone, signed with the restaurant's name. */
export function offerMessage(p: { lang: Lang; guestName: string | null; venue: string; label: string; expires: string; note?: string | null }): string {
  const note = p.note?.trim() ? ` ${p.note.trim()}` : "";
  if (p.lang === "ar") {
    const hi = p.guestName ? `مرحباً ${p.guestName}،` : "مرحباً،";
    return `${hi} شكراً لزيارتك ${p.venue}. في زيارتك القادمة، استمتع بـ${p.label} هدية منّا (حتى ${p.expires}). فقط أظهر هذه الرسالة أو أخبر النادل.${note}\n— ${p.venue}`;
  }
  const hi = p.guestName ? `Hi ${p.guestName},` : "Hi,";
  return `${hi} thank you for visiting ${p.venue}. Next time you're here, enjoy ${p.label} on us (until ${p.expires}). Just show this message or tell your waiter.${note}\n— ${p.venue}`;
}

/** Opens the owner's own WhatsApp with the text ready. No API, no sending on our side. */
export function waLink(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

/** "Just thank" text: no reward, same greeting and signature. */
export function thankMessage(p: { lang: Lang; guestName: string | null; venue: string }): string {
  if (p.lang === "ar") {
    const hi = p.guestName ? `مرحباً ${p.guestName}،` : "مرحباً،";
    return `${hi} شكراً لزيارتك ${p.venue} ولرأيك. نتمنى أن نراك قريباً.\n— ${p.venue}`;
  }
  const hi = p.guestName ? `Hi ${p.guestName},` : "Hi,";
  return `${hi} thank you for visiting ${p.venue} and for your feedback. We hope to see you again soon.\n— ${p.venue}`;
}
