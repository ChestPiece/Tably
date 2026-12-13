import Image from "next/image";
import { PhoneMockup } from "./PhoneMockup";
import { DemoQr } from "./DemoQr";
import { Dish } from "./Dish";

const ORDER = [
  { name: "Smash burger", qty: 2, price: "64.00", by: "Sara" },
  { name: "Fattoush", qty: 1, price: "22.00", by: "Omar" },
  { name: "Mint lemonade", qty: 1, price: "16.00", by: "Lina" },
];

/** The table's order as one guest sees it: their own line is tinted. */
function SharedOrder({ you }: { you: string }) {
  return ORDER.map((d) => {
    const own = d.by === you;
    return (
      <Dish
        key={d.name}
        name={d.name}
        style={{ padding: "2.82cqi 2.05cqi", borderRadius: "3.59cqi", background: own ? "#FDEDE7" : undefined }}
        sub={<span style={{ fontSize: "3.33cqi", color: own ? "#C23A17" : "#6A6A64", fontWeight: own ? 600 : undefined }}>Added by {own ? "you" : d.by}</span>}
        end={<span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.25, fontFamily: "var(--font-mono)" }}><span style={{ fontSize: "3.33cqi", color: "#6A6A64" }}>×{d.qty}</span><span style={{ fontSize: "3.59cqi" }}>{d.price}</span></span>}
      />
    );
  });
}

/** Text that changes as T7 moves: New, Cooking, Ready. LandingMotion swaps it; without it the first one stays. */
function Steps({ of }: { of: [string, string, string] }) {
  return <span data-steps={of.join("|")}>{of[0]}</span>;
}

// The journey. Copy and layout follow docs/brand/reference-landing-page.html.
export function Journey() {
  return (
    <section id="how" style={{ maxWidth: "1240px", margin: "0 auto", padding: "var(--section) clamp(20px, 5cqi, 64px) calc(var(--section) - 40px)" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "720px", marginBottom: "72px" }}>
        <h2 style={{ margin: "0", fontSize: "clamp(36px, 3.8cqi, 58px)", fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.04em" }}>One order, from the table to the plate</h2>
        <p style={{ margin: "0", fontSize: "clamp(17px, 1.35cqi, 19px)", color: "#45453F", maxWidth: "52ch" }}>Follow Table 7 on a busy Friday. Seventeen minutes, and nobody had to wave at a waiter.</p>
      </div>
      {/* Spine: a line runs down the left, one node per stop */}
      <div style={{ position: "relative", paddingLeft: "clamp(32px, 7cqi, 104px)" }}>
        {/* Stop: scan */}
        <div className="stop" style={{ position: "relative", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "40px 56px", paddingBottom: "var(--section)" }}>
          <span className="spine" style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px))", top: "14px", bottom: "-4px", width: "3px", background: "#F2542D" }} aria-hidden="true" />
          <span style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px) - 8.5px)", top: "4px", width: "20px", height: "20px", borderRadius: "99px", background: "#F4F4F2", border: "3px solid #F2542D", boxSizing: "border-box" }} aria-hidden="true" />
          <div style={{ flex: "0 1 380px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: 600, color: "#151515" }}>8:02 PM, scan</span>
            <h3 style={{ margin: "0", fontSize: "clamp(28px, 2.6cqi, 40px)", fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.035em" }}>The phone camera opens your menu</h3>
            <p style={{ margin: "0", fontSize: "17px", color: "#45453F", maxWidth: "40ch" }}>Every table has its own code, so the order already knows where it is going. Nothing to download, no sign-up.</p>
            <p className="for-you"><strong>For you:</strong> every order arrives with its table number on it. Nobody writes it down or gets it wrong.</p>
          </div>
          <div className="scan-scene">
            <Image src="/landing/scan.webp" alt="A guest pointing a phone camera at the QR code on a restaurant table" fill sizes="(max-width: 900px) 100vw, 720px" />
            <div className="scan-card" style={{ background: "#FDFDFC", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", boxShadow: "0 16px 30px -14px rgba(30, 30, 25, 0.35)" }}><span style={{ fontSize: "16px", fontWeight: 800, letterSpacing: "-0.02em" }}>ChestBest</span><DemoQr style={{ width: "100%", height: "auto" }} /><span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "#45453F" }}>Table 7</span></div>
            <div className="scan-pill" style={{ background: "#151515", color: "#F4F4F2", fontSize: "14px", fontWeight: 600, padding: "12px 18px", borderRadius: "10px", whiteSpace: "nowrap", boxShadow: "0 12px 24px -10px rgba(30, 30, 25, 0.45)" }}>Open ChestBest menu</div>
          </div>
        </div>
        {/* Stop: order together */}
        <div className="stop" style={{ position: "relative", display: "flex", flexDirection: "column", gap: "40px", paddingBottom: "var(--section-lg)" }}>
          <span className="spine" style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px))", top: "14px", bottom: "-4px", width: "3px", background: "#F2542D" }} aria-hidden="true" />
          <span style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px) - 8.5px)", top: "4px", width: "20px", height: "20px", borderRadius: "99px", background: "#F4F4F2", border: "3px solid #F2542D", boxSizing: "border-box" }} aria-hidden="true" />
          <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "640px" }}>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: 600, color: "#151515" }}>8:03 PM, order</span>
            <h3 style={{ margin: "0", fontSize: "clamp(28px, 2.6cqi, 40px)", fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.035em" }}>Three phones, one order</h3>
            <p style={{ margin: "0", fontSize: "17px", color: "#45453F", maxWidth: "48ch" }}>Everyone at the table adds what they want from their own phone. One person sends it, and the whole table sees the same order.</p>
            <p className="for-you"><strong>For you:</strong> one ticket per table instead of three separate orders to match up.</p>
          </div>
          <div className="phones">
            <div className="phone-side">
              <PhoneMockup label="Sara's phone showing the shared Table 7 order" width="100%" time="8:03">
                <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", padding: "1.54cqi 5.13cqi 3.59cqi" }}><svg viewBox="0 0 10 16" style={{ width: "2.56cqi", height: "auto", flex: "none" }} aria-hidden="true"><path d="M8 2L2 8l6 6" fill="none" stroke="#151515" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span style={{ flex: "1", display: "flex", flexDirection: "column", lineHeight: 1.2 }}><span style={{ fontSize: "5.13cqi", fontWeight: 800, letterSpacing: "-0.02em" }}>Table 7 order</span><span style={{ fontSize: "3.33cqi", color: "#6A6A64" }}>ChestBest, 3 people ordering</span></span></div>
                <div style={{ margin: "0 4.10cqi 2.05cqi", background: "#F0EFEB", borderRadius: "3.08cqi", padding: "2.56cqi 3.59cqi", fontSize: "3.33cqi", color: "#45453F" }}>Lina will send the order to the kitchen.</div>
                <div style={{ display: "flex", flexDirection: "column", padding: "0 3.08cqi" }}>
                  <SharedOrder you="Sara" />
                </div>
                <div style={{ margin: "2.05cqi 5.13cqi 0", paddingTop: "3.59cqi", borderTop: "0.26cqi solid #ECEBE6", display: "flex", justifyContent: "space-between", fontSize: "3.85cqi" }}><span style={{ color: "#45453F" }}>Subtotal</span><span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>AED 102.00</span></div>
                <div style={{ position: "absolute", left: "4.10cqi", right: "4.10cqi", bottom: "7.69cqi" }}><span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "2.05cqi", background: "transparent", color: "#151515", border: "0.38cqi solid #151515", borderRadius: "3.08cqi", padding: "3.85cqi 4.62cqi", fontSize: "4.10cqi", fontWeight: 700, whiteSpace: "nowrap" }}><span>Add more dishes</span></span></div>
              </PhoneMockup>
              <span className="phone-caption" style={{ color: "#45453F", fontWeight: 500 }}>Sara&rsquo;s phone</span>
            </div>
            <div className="phone-main">
              <PhoneMockup label="Lina's phone showing the shared Table 7 order" width="100%" time="8:03">
                <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", padding: "1.54cqi 5.13cqi 3.59cqi" }}><svg viewBox="0 0 10 16" style={{ width: "2.56cqi", height: "auto", flex: "none" }} aria-hidden="true"><path d="M8 2L2 8l6 6" fill="none" stroke="#151515" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span style={{ flex: "1", display: "flex", flexDirection: "column", lineHeight: 1.2 }}><span style={{ fontSize: "5.13cqi", fontWeight: 800, letterSpacing: "-0.02em" }}>Table 7 order</span><span style={{ fontSize: "3.33cqi", color: "#6A6A64" }}>ChestBest, 3 people ordering</span></span></div>
                <div style={{ display: "flex", flexDirection: "column", padding: "0 3.08cqi" }}>
                  <SharedOrder you="Lina" />
                </div>
                <div style={{ margin: "2.05cqi 5.13cqi 0", paddingTop: "3.59cqi", borderTop: "0.26cqi solid #ECEBE6", display: "flex", justifyContent: "space-between", fontSize: "3.85cqi" }}><span style={{ color: "#45453F" }}>Subtotal</span><span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>AED 102.00</span></div>
                <div style={{ position: "absolute", left: "4.10cqi", right: "4.10cqi", bottom: "7.69cqi" }}><span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "2.05cqi", background: "#151515", color: "#FDFDFC", border: "0.38cqi solid #151515", borderRadius: "3.08cqi", padding: "4.10cqi 4.62cqi", fontSize: "4.10cqi", fontWeight: 700, whiteSpace: "nowrap" }}><span>Send to kitchen</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "3.59cqi", fontWeight: 500 }}>4 items</span></span></div>
              </PhoneMockup>
              <span className="phone-caption" style={{ color: "#45453F", fontWeight: 700 }}>Lina sends it</span>
            </div>
            <div className="phone-side">
              <PhoneMockup label="Omar's phone showing the shared Table 7 order" width="100%" time="8:03">
                <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", padding: "1.54cqi 5.13cqi 3.59cqi" }}><svg viewBox="0 0 10 16" style={{ width: "2.56cqi", height: "auto", flex: "none" }} aria-hidden="true"><path d="M8 2L2 8l6 6" fill="none" stroke="#151515" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span style={{ flex: "1", display: "flex", flexDirection: "column", lineHeight: 1.2 }}><span style={{ fontSize: "5.13cqi", fontWeight: 800, letterSpacing: "-0.02em" }}>Table 7 order</span><span style={{ fontSize: "3.33cqi", color: "#6A6A64" }}>ChestBest, 3 people ordering</span></span></div>
                <div style={{ margin: "0 4.10cqi 2.05cqi", background: "#F0EFEB", borderRadius: "3.08cqi", padding: "2.56cqi 3.59cqi", fontSize: "3.33cqi", color: "#45453F" }}>Lina will send the order to the kitchen.</div>
                <div style={{ display: "flex", flexDirection: "column", padding: "0 3.08cqi" }}>
                  <SharedOrder you="Omar" />
                </div>
                <div style={{ margin: "2.05cqi 5.13cqi 0", paddingTop: "3.59cqi", borderTop: "0.26cqi solid #ECEBE6", display: "flex", justifyContent: "space-between", fontSize: "3.85cqi" }}><span style={{ color: "#45453F" }}>Subtotal</span><span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>AED 102.00</span></div>
                <div style={{ position: "absolute", left: "4.10cqi", right: "4.10cqi", bottom: "7.69cqi" }}><span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "2.05cqi", background: "transparent", color: "#151515", border: "0.38cqi solid #151515", borderRadius: "3.08cqi", padding: "3.85cqi 4.62cqi", fontSize: "4.10cqi", fontWeight: 700, whiteSpace: "nowrap" }}><span>Add more dishes</span></span></div>
              </PhoneMockup>
              <span className="phone-caption" style={{ color: "#45453F", fontWeight: 500 }}>Omar&rsquo;s phone</span>
            </div>
          </div>
        </div>
        {/* Stop: kitchen */}
        <div id="kitchen" className="stop" style={{ position: "relative", paddingBottom: "var(--section-lg)" }}>
          <span className="spine" style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px))", top: "14px", bottom: "-4px", width: "3px", background: "#F2542D" }} aria-hidden="true" />
          <span style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px) - 8.5px)", top: "4px", width: "20px", height: "20px", borderRadius: "99px", background: "#F4F4F2", border: "3px solid #F2542D", boxSizing: "border-box" }} aria-hidden="true" />
          <div className="kitchen-track">
          <div className="kitchen-card">
            <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 56px", alignItems: "flex-end", justifyContent: "space-between" }}>
              <div style={{ flex: "1 1 380px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: 600, color: "#F2542D" }}><Steps of={["8:03 PM", "8:04 PM", "8:17 PM"]} />, kitchen</span>
                <h3 style={{ margin: "0", fontSize: "clamp(28px, 2.6cqi, 40px)", fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.035em" }}>The ticket is on the board before anyone walks over</h3>
                <p className="for-you"><strong>For you:</strong> no handwritten tickets to read or lose between the floor and the kitchen.</p>
              </div>
              <p style={{ flex: "1 1 300px", minWidth: "0", margin: "0", fontSize: "17px", color: "#C9C9C3", maxWidth: "40ch" }}>Orders, notes and waiter calls appear on any tablet or laptop you already have. The cook taps once to start.</p>
            </div>
            <div>
              <div className="board">
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "#C9C9C3" }}>New, <Steps of={["2", "1", "1"]} /></span>
                  <div className="t7" style={{ background: "#FDFDFC", color: "#151515", borderRadius: "18px", borderTop: "6px solid #F2542D", padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span style={{ fontSize: "30px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}>T7</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "#6A6A64" }}><Steps of={["just now", "1 min", "at the pass"]} /></span></div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: "13px", lineHeight: 1.6 }}>
                      <div>2 × Smash burger</div>
                      <div>1 × Fattoush</div>
                      <div>1 × Mint lemonade</div>
                      <div style={{ color: "#C23A17" }}>Burgers: no onions</div>
                    </div>
                    <span style={{ alignSelf: "flex-start", background: "#F2542D", color: "#151515", fontSize: "13px", fontWeight: 700, padding: "8px 14px", borderRadius: "8px" }}><Steps of={["Start cooking", "Mark ready", "Mark served"]} /></span>
                  </div>
                  <div className="t2" style={{ background: "#232322", borderRadius: "18px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span style={{ fontSize: "24px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}>T2</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "#A8A8A2" }}>1 min</span></div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: "13px", lineHeight: 1.6, color: "#E4E4DF" }}>
                      <div>2 × Chicken shawarma</div>
                      <div>1 × Loaded fries</div>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "#C9C9C3" }}>Cooking, <Steps of={["1", "2", "1"]} /></span>
                  <div className="t4" style={{ background: "#232322", borderRadius: "18px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span style={{ fontSize: "24px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}>T4</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "#A8A8A2" }}>6 min</span></div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: "13px", lineHeight: 1.6, color: "#E4E4DF" }}>
                      <div>1 × Mixed grill</div>
                      <div>2 × Hummus</div>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "#C9C9C3" }}>Ready, <Steps of={["1", "1", "2"]} /></span>
                  <div className="t1" style={{ background: "#232322", borderRadius: "18px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span style={{ fontSize: "24px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1 }}>T1</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "#A8A8A2" }}>at the pass</span></div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: "13px", lineHeight: 1.6, color: "#E4E4DF" }}>
                      <div>2 × Fattoush</div>
                      <div>2 × Mint lemonade</div>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "#C9C9C3" }}>Floor</span>
                  <div style={{ border: "1.5px solid #F2542D", borderRadius: "18px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}><span style={{ fontSize: "15px", fontWeight: 700 }}>T3 calls a waiter</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "#A8A8A2" }}>40 s ago</span></div>
                  <div style={{ border: "1.5px solid #3A3A38", borderRadius: "18px", padding: "18px", display: "flex", flexDirection: "column", gap: "6px" }}><span style={{ fontSize: "15px", fontWeight: 700 }}>T5 asks for the bill</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "#A8A8A2" }}>2 min ago</span></div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>
        {/* Stop: served */}
        <div className="stop" style={{ position: "relative", display: "flex", flexWrap: "wrap-reverse", alignItems: "center", gap: "40px 56px", paddingBottom: "40px" }}>
          <span className="spine" style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px))", top: "14px", bottom: "40px", width: "3px", background: "#F2542D" }} aria-hidden="true" />
          <span style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px) - 8.5px)", top: "4px", width: "20px", height: "20px", borderRadius: "99px", background: "#F4F4F2", border: "3px solid #F2542D", boxSizing: "border-box" }} aria-hidden="true" />
          <span style={{ position: "absolute", left: "calc(-1 * clamp(32px, 7cqi, 104px) + clamp(7px, 1.4cqi, 20px) - 10px)", bottom: "28.5px", width: "23px", height: "23px", borderRadius: "99px", background: "#F2542D" }} aria-hidden="true" />
          <div className="served-scene">
            <Image src="/landing/served.webp" alt="A waiter carrying a board with a burger, a drink and fries" fill sizes="(max-width: 900px) 160vw, 900px" />
            <div className="served-phone" style={{ position: "absolute", right: "7%" }}>
              <PhoneMockup label="Guest phone showing the order at the table, with Call waiter and Ask for the bill" width="100%" time="8:19">
                <div style={{ padding: "2.56cqi 5.64cqi 1.54cqi", display: "flex", flexDirection: "column", gap: "1.03cqi" }}><span style={{ fontSize: "3.33cqi", color: "#6A6A64" }}>ChestBest, Table 7</span><span style={{ fontSize: "6.92cqi", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1 }}>Your food is at the table</span></div>
                <div style={{ display: "flex", gap: "1.28cqi", padding: "3.08cqi 5.64cqi" }}><span style={{ flex: "1", height: "1.28cqi", borderRadius: "99px", background: "#151515" }} /><span style={{ flex: "1", height: "1.28cqi", borderRadius: "99px", background: "#151515" }} /><span style={{ flex: "1", height: "1.28cqi", borderRadius: "99px", background: "#151515" }} /><span style={{ flex: "1", height: "1.28cqi", borderRadius: "99px", background: "#151515" }} /></div>
                <div style={{ display: "flex", flexDirection: "column", gap: "3.08cqi", padding: "1.54cqi 5.64cqi 3.59cqi" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", fontSize: "3.85cqi" }}><span style={{ width: "5.64cqi", height: "5.64cqi", borderRadius: "99px", background: "#151515", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><svg viewBox="0 0 12 12" style={{ width: "3.08cqi", height: "auto" }}><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#FDFDFC" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg></span><span style={{ flex: "1" }}>Received</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "3.33cqi", color: "#6A6A64" }}>8:03</span></div>
                  <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", fontSize: "3.85cqi" }}><span style={{ width: "5.64cqi", height: "5.64cqi", borderRadius: "99px", background: "#151515", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><svg viewBox="0 0 12 12" style={{ width: "3.08cqi", height: "auto" }}><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#FDFDFC" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg></span><span style={{ flex: "1" }}>Cooking</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "3.33cqi", color: "#6A6A64" }}>8:04</span></div>
                  <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", fontSize: "3.85cqi" }}><span style={{ width: "5.64cqi", height: "5.64cqi", borderRadius: "99px", background: "#151515", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><svg viewBox="0 0 12 12" style={{ width: "3.08cqi", height: "auto" }}><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#FDFDFC" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg></span><span style={{ flex: "1" }}>Ready at the pass</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "3.33cqi", color: "#6A6A64" }}>8:17</span></div>
                  <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", fontSize: "3.85cqi" }}><span style={{ width: "5.64cqi", height: "5.64cqi", borderRadius: "99px", background: "#F2542D", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><svg viewBox="0 0 12 12" style={{ width: "3.08cqi", height: "auto" }}><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#151515" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg></span><span style={{ flex: "1", fontWeight: 700 }}>At your table</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "3.33cqi", color: "#6A6A64" }}>8:19</span></div>
                </div>
                <div style={{ margin: "0 5.64cqi", paddingTop: "3.59cqi", borderTop: "0.26cqi solid #ECEBE6", display: "flex", flexDirection: "column", gap: "2.56cqi" }}>
                  <span style={{ fontSize: "3.59cqi", fontWeight: 700 }}>Your order</span>
                  {ORDER.map((d) => <Dish key={d.name} name={d.name} thumb="10.26cqi" end={<span style={{ fontFamily: "var(--font-mono)", fontSize: "3.33cqi", color: "#6A6A64" }}>×{d.qty}</span>} />)}
                </div>
                <div style={{ position: "absolute", left: "4.10cqi", right: "4.10cqi", bottom: "7.69cqi", display: "flex", gap: "2.56cqi" }}><span style={{ flex: "1", display: "flex", alignItems: "center", justifyContent: "center", gap: "2.05cqi", background: "transparent", color: "#151515", border: "0.38cqi solid #151515", borderRadius: "3.08cqi", padding: "3.85cqi 2.56cqi", fontSize: "3.85cqi", fontWeight: 700, whiteSpace: "nowrap" }}><span>Call waiter</span></span><span style={{ flex: "1", display: "flex", alignItems: "center", justifyContent: "center", gap: "2.05cqi", background: "#151515", color: "#FDFDFC", border: "0.38cqi solid #151515", borderRadius: "3.08cqi", padding: "3.85cqi 2.56cqi", fontSize: "3.85cqi", fontWeight: 700, whiteSpace: "nowrap" }}><span>Ask for the bill</span></span></div>
              </PhoneMockup>
            </div>
          </div>
          <div style={{ flex: "1 1 340px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: 600, color: "#151515" }}>8:19 PM, served</span>
            <h3 style={{ margin: "0", fontSize: "clamp(28px, 2.6cqi, 40px)", fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.035em" }}>Food comes to the table. So does the bill, when they ask.</h3>
            <p style={{ margin: "0", fontSize: "17px", color: "#45453F", maxWidth: "40ch" }}>Guests see each step on their phone. Need more water or a second round? One tap reaches your floor staff.</p>
            <p className="for-you"><strong>For you:</strong> waiter calls and bill requests show on the board, so staff go where they are needed.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
