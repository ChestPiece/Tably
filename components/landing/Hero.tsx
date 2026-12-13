import Image from "next/image";
import { PhoneMockup } from "./PhoneMockup";
import { DemoQr } from "./DemoQr";
import { HeroCart } from "./HeroCart";


// Hero: copy beside the phone, and the table it belongs to running wide underneath. The order line goes from
// the table code to the phone, and the ticket drops out of the phone. Sizes and positions live in landing.css.
export function Hero() {
  return (
    <section id="top" className="hero">
      <div className="hero-copy">
        <h1 className="hero-title">Table to kitchen in one scan</h1>
        <p style={{ margin: "0", fontSize: "clamp(17px, 1.5cqi, 21px)", lineHeight: 1.5, color: "#45453F", maxWidth: "38ch" }}>Guests scan the code on their table and order from their phone. The order lands in your kitchen straight away.</p>
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}><a href="/signup" className="btn" style={{ background: "#F2542D", color: "#151515" }}>Start free</a><a href="#how" className="btn" style={{ background: "#EAE9E4", color: "#151515" }}>Follow an order</a></div>
      </div>
      <div className="hero-stage">
        <div className="hero-photo">
          <Image src="/landing/hero-table.webp" alt="Friends sharing burgers and fries around a small restaurant table, seen from above" fill preload sizes="(max-width: 680px) 640px, (max-width: 1400px) 100vw, 1360px" />
        </div>
        <svg className="hero-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100 C 55 100, 45 0, 100 0" pathLength={1} fill="none" stroke="#F2542D" strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg>
        <div className="hero-card" role="img" aria-label="Table card with a QR code for Table 7">
          <span style={{ fontSize: "17px", fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1 }}>ChestBest</span>
          <DemoQr style={{ width: "100%", height: "auto" }} />
          <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "#45453F", lineHeight: 1, whiteSpace: "nowrap" }}>Table 7, 8:02</span>
        </div>
        <div className="hero-ticket" role="img" aria-label="Kitchen ticket for Table 7, new at 8:03: 2 smash burgers, no onions, and 1 mint lemonade">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}>T7</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "13px", color: "#A8A8A2" }}>New, 8:03</span></div>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: "14px", lineHeight: 1.55 }}>
            <div>2 × Smash burger</div>
            <div style={{ color: "#F2542D" }}>No onions</div>
            <div>1 × Mint lemonade</div>
          </div>
          <span style={{ background: "#F2542D", color: "#151515", fontSize: "14px", fontWeight: 700, padding: "10px 14px", borderRadius: "10px", textAlign: "center" }}>Start cooking</span>
        </div>
      </div>
      <div className="hero-phone">
        <PhoneMockup interactive label="Try the ChestBest demo menu" width="100%" time="8:03">
          <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", padding: "1.54cqi 5.13cqi 3.59cqi" }}><span style={{ width: "10.77cqi", height: "10.77cqi", borderRadius: "2.82cqi", background: "#151515", color: "#FDFDFC", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "3.85cqi", fontWeight: 800, letterSpacing: "-0.02em", flex: "none" }}>CB</span><span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", lineHeight: 1.2 }}><span style={{ fontSize: "5.13cqi", fontWeight: 800, letterSpacing: "-0.02em" }}>ChestBest</span><span style={{ fontSize: "3.33cqi", color: "#6A6A64" }}>Table 7, dine in</span></span></div>
          <div style={{ display: "flex", gap: "5.64cqi", padding: "4.10cqi 5.13cqi 0", borderBottom: "0.26cqi solid #ECEBE6" }}><span style={{ paddingBottom: "2.56cqi", fontSize: "3.85cqi", fontWeight: 800, borderBottom: "0.64cqi solid #151515" }}>Burgers</span><span style={{ paddingBottom: "2.56cqi", fontSize: "3.85cqi", color: "#6A6A64" }}>Salads</span><span style={{ paddingBottom: "2.56cqi", fontSize: "3.85cqi", color: "#6A6A64" }}>Sides</span><span style={{ paddingBottom: "2.56cqi", fontSize: "3.85cqi", color: "#6A6A64" }}>Drinks</span></div>
          <HeroCart />
        </PhoneMockup>
      </div>
    </section>
  );
}
