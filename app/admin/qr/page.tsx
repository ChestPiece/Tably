import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { getStaff, serverClient } from "@/lib/supabase/server";
import { BrandMark, VenueMark } from "@/components/brand";
import { brandTokens } from "@/lib/brand";
import { QrToolbar } from "./PrintButton";

export const dynamic = "force-dynamic";

// Fixed print colours (light pearl + indigo), so the card scans and prints the same in dark mode.
const PEARL = "oklch(96.6% 0.004 106)";

// Printable table cards (Sufra brand §5): 100 × 150 mm tent, arch top, indigo QR on pearl.
// Three 100 mm tents don't fit A4 (297 mm), so print scales them to 93% on A4 landscape.
export default async function QrSheet() {
  const staff = await getStaff();
  if (!staff || staff.role !== "owner") redirect("/login");
  const sb = await serverClient();
  const [{ data: r }, { data: tables }] = await Promise.all([
    sb.from("restaurants").select("name, pin_required, accent, logo_url").eq("id", staff.restaurantId).single(),
    sb.from("tables").select("number, qr_slug, pin").eq("restaurant_id", staff.restaurantId).order("number"),
  ]);
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const brand = brandTokens(r?.accent ?? "");
  const cards = await Promise.all(
    (tables ?? []).map(async (t) => ({
      ...t,
      svg: (
        await QRCode.toString(`${origin}/t/${t.qr_slug}`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#0000" } })
      ).replace(/#000000(?![0-9a-f])/gi, "currentColor"),
    })),
  );

  return (
    <main
      className="mx-auto max-w-[340mm] p-4 sm:p-6 print:max-w-none print:p-0"
      // Card text uses the venue colour, darkened where it would be too light to read.
      style={{ "--brand": brand["--brand-text"] } as React.CSSProperties}
    >
      <style>{`@media print { @page { size: A4 landscape; margin: 5mm; } html, body { background: #fff !important; } }`}</style>
      <QrToolbar origin={origin} />
      <div className="flex flex-wrap justify-center gap-6 print:gap-[3mm] print:[zoom:0.93] max-[440px]:[zoom:0.75]">
        {cards.map((c) => (
          <div
            key={c.qr_slug}
            style={{ background: PEARL }}
            className="relative flex h-[150mm] w-[100mm] shrink-0 break-inside-avoid flex-col items-center rounded-[50mm_50mm_2mm_2mm] px-[9mm] pt-[18mm] pb-[7mm] text-center text-brand shadow-float print:shadow-none print:[print-color-adjust:exact]"
          >
            <span aria-hidden className="pointer-events-none absolute inset-[3mm] rounded-[47mm_47mm_1mm_1mm] border-[0.3mm] border-brand/25" />
            <span className="font-mono text-[22mm] leading-none font-semibold tabular-nums">{c.number}</span>
            <span className="mt-[1mm] text-[6mm] leading-[1.3] font-bold">Table {c.number}</span>
            <span className="mt-[5mm] mb-[4mm] block size-[32mm] p-[1.5mm] [&_svg]:block [&_svg]:size-full" role="img" aria-label={`QR · Table ${c.number}`} dangerouslySetInnerHTML={{ __html: c.svg }} />
            <span className="text-[3.4mm] leading-[1.35]">Scan to see the menu and order</span>
            {r?.pin_required && c.pin && (
              <span className="mt-[2mm] text-[3mm] tabular-nums">
                Table code <span className="font-mono">{c.pin}</span>
              </span>
            )}
            {r?.logo_url && <VenueMark name={r.name} logo={r.logo_url} className="mt-auto mb-[2mm] size-[14mm]" />}
            <span className={`${r?.logo_url ? "" : "mt-auto "}text-[5mm] leading-[1.2] font-extrabold tracking-[-0.02em]`}>{r?.name}</span>
            <span className="mt-[4mm] flex items-center gap-[1.5mm] text-[2.6mm] font-extrabold tracking-[-0.045em]">
              <BrandMark className="size-[4mm]" />
              tably
            </span>
          </div>
        ))}
      </div>
    </main>
  );
}
