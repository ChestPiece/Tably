import { PhoneMockup } from "./PhoneMockup";
import { Dish } from "./Dish";

const VENUES = [
  { name: "ChestBest", color: "#151515", currency: "AED", table: 7, menu: [["Smash burger", "AED 32.00"], ["Loaded fries", "AED 18.00"], ["Fattoush", "AED 22.00"], ["Mint lemonade", "AED 16.00"]] },
  { name: "Forno Rosso", color: "#7A2620", currency: "GBP", table: 4, menu: [["Margherita", "£12.00"], ["Diavola", "£14.50"], ["Garlic bread", "£6.50"], ["Tiramisu", "£7.00"]] },
  { name: "Sumaq Grill", color: "#1F5B5E", dark: true, currency: "KWD", table: 12, menu: [["Mixed grill", "KWD 4.250"], ["Hummus", "KWD 1.500"], ["Fattoush", "KWD 1.750"], ["Ayran", "KWD 0.750"]] },
];

// Your brand: the same menu in three venues' own colours, food and currency.
export function Brands() {
  return (
    <section id="brand" style={{ paddingTop: "var(--section)" }}>
      <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "0 clamp(20px, 5cqi, 64px) 48px", display: "flex", flexDirection: "column", gap: "16px" }}>
        <h2 style={{ margin: "0", fontSize: "clamp(36px, 3.8cqi, 58px)", fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.04em", maxWidth: "18ch" }}>Your name on every table. Not ours.</h2>
        <p style={{ margin: "0", fontSize: "clamp(17px, 1.35cqi, 19px)", color: "#45453F", maxWidth: "52ch" }}>Pick one of six looks, light or dark. Guests see your logo, your colour and your dishes, in your own currency. Tably stays in the background.</p>
      </div>
      <div className="venues">
        {VENUES.map((v) => (
          <div key={v.name} className="venue" style={{ background: v.color }}>
            <div className="venue-head"><span className="venue-name">{v.name}</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", opacity: 0.8 }}>{v.currency}</span></div>
            <div className="venue-phone">
              <PhoneMockup label={`${v.name} menu on a phone, in its own colours`} dark={v.dark} width="100%" time="8:03" bar={{ bg: v.color, fg: "#FFFFFF" }} head={<div style={{ padding: "2.05cqi 5.64cqi 5.13cqi", display: "flex", flexDirection: "column", gap: "0.51cqi" }}><span style={{ fontSize: "6.67cqi", fontWeight: 700, letterSpacing: "-0.01em" }}>{v.name}</span><span style={{ fontSize: "3.59cqi", opacity: 0.85 }}>Table {v.table}</span></div>}>
                <div style={{ display: "flex", flexDirection: "column", padding: "1.54cqi 5.13cqi" }}>
                  {v.menu.map(([name, price]) => (
                    <Dish key={name} name={name} style={{ padding: "3.08cqi 0", borderBottom: `0.26cqi solid ${v.dark ? "#36312C" : "#F0EFEB"}` }} sub={<span style={{ fontFamily: "var(--font-mono)", fontSize: "3.46cqi", color: v.dark ? "#D2CAC0" : "#45453F" }}>{price}</span>} end={<span style={{ background: v.color, color: "#FFFFFF", borderRadius: "2.56cqi", padding: "1.79cqi 3.59cqi", fontSize: "3.59cqi", fontWeight: 700 }}>Add</span>} />
                  ))}
                </div>
              </PhoneMockup>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
