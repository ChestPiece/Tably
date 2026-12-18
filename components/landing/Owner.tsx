// Example data only (labelled on the page). Table 7 is the order the page follows, so it is the one solid orange tile.
const BUSY = { background: "#232322", color: "#F4F4F2", borderColor: "#232322" };
const FREE = { background: "#151515", color: "#A8A8A2", borderColor: "#3A3A38" };
const TABLES = [
  { name: "T1", state: "Ready at the pass", look: BUSY },
  { name: "T2", state: "Ordered", look: BUSY },
  { name: "T3", state: "Calls a waiter", look: { background: "#151515", color: "#F4F4F2", borderColor: "#F2542D" } },
  { name: "T4", state: "Cooking", look: BUSY },
  { name: "T5", state: "Served", look: BUSY },
  { name: "T6", state: "Free", look: FREE },
  { name: "T7", state: "Asks for the bill", look: { background: "#F2542D", color: "#151515", borderColor: "#F2542D" } },
  { name: "T8", state: "Free", look: FREE },
  { name: "T9", state: "Cooking", look: BUSY },
];
const DISHES = [
  { name: "Smash burger", margin: "19.40", color: "#151515" },
  { name: "Fattoush", margin: "15.10", color: "#151515" },
  { name: "Mixed grill", margin: "4.80", color: "#C23A17" },
];

const MORE = [
  { title: "Guests who come back", body: "Guests rate their visit. A low rating reaches your staff while the table is still there. Guests who leave a number can get an offer from you on WhatsApp." },
  { title: "Your staff stay in control", body: "Ask staff to approve a new phone before it orders. Remove or return a dish, and see what waste cost you." },
  { title: "Your menu, typed for you", body: "Take a photo of your printed menu or upload the PDF. Check the dishes and prices, then save." },
];

// For the owner: bento. Copy and layout follow docs/brand/reference-landing-page.html.
export function Owner() {
  return (
    <section style={{ background: "#EAE9E4" }}>
      <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "var(--section) clamp(20px, 5cqi, 64px)", display: "flex", flexDirection: "column", gap: "48px" }}>
        <h2 style={{ margin: "0", fontSize: "clamp(36px, 3.8cqi, 58px)", fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.04em", maxWidth: "20ch" }}>You see the whole room from one screen</h2>
        <div className="owner-grid">
          {/* Floor map: tables differ in size and place, like a room. Places are set in landing.css. */}
          <div style={{ background: "#151515", color: "#F4F4F2", borderRadius: "28px", padding: "clamp(20px, 5cqi, 32px)", display: "flex", flexDirection: "column", gap: "24px", minWidth: "0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <h3 style={{ margin: "0", fontSize: "26px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1 }}>Every table, live</h3>
              <p style={{ margin: "0", fontSize: "15px", color: "#C9C9C3", maxWidth: "34ch" }}>Who is ordering, what is cooking and who wants the bill.</p>
            </div>
            <div className="floor">
              {TABLES.map((t) => (
                <div key={t.name} className={`table ${t.name.toLowerCase()}`} style={t.look}><span className="table-name">{t.name}</span><span className="table-state">{t.state}</span></div>
              ))}
              <div className="floor-kitchen" aria-hidden="true">Kitchen</div>
            </div>
            <span style={{ fontSize: "12px", color: "#A8A8A2" }}>Example tables</span>
          </div>
          <div style={{ minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* Profit per dish */}
            <div style={{ background: "#FDFDFC", borderRadius: "28px", padding: "clamp(20px, 5cqi, 32px)", display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <h3 style={{ margin: "0", fontSize: "26px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1 }}>What each dish earns</h3>
                <p style={{ margin: "0", fontSize: "15px", color: "#45453F" }}>Add what a dish costs you. Tably does the rest.</p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", fontSize: "14px" }}>
                {DISHES.map((d) => (
                  <div key={d.name} style={{ display: "flex", justifyContent: "space-between", gap: "12px", padding: "10px 0", borderTop: "1px solid #ECEBE6" }}><span style={{ fontWeight: 600, color: d.color }}>{d.name}</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "13px", color: d.color }}>{d.margin}</span></div>
                ))}
              </div>
              <span style={{ fontSize: "12px", color: "#6A6A64" }}>Example data, profit per plate</span>
            </div>
            {/* Price change */}
            <div style={{ flex: "1", background: "#FDFDFC", borderRadius: "28px", padding: "clamp(20px, 5cqi, 32px)", display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <h3 style={{ margin: "0", fontSize: "26px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1 }}>Change a price in a minute</h3>
                <p style={{ margin: "0", fontSize: "15px", color: "#45453F" }}>Every table shows the new price right away. No reprinting.</p>
              </div>
              <div style={{ marginTop: "auto", display: "flex", alignItems: "baseline", gap: "14px", fontFamily: "var(--font-mono)" }}><span style={{ fontSize: "22px", textDecoration: "line-through", color: "#6A6A64" }}>28.00</span><span style={{ fontSize: "40px", fontWeight: 600, color: "#C23A17", letterSpacing: "-0.02em" }}>30.00</span></div>
            </div>
          </div>
        </div>
        <div className="owner-more">
          {MORE.map((m) => (
            <div key={m.title}>
              <h3 style={{ margin: "0", fontSize: "22px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.15 }}>{m.title}</h3>
              <p style={{ margin: "0", fontSize: "15px", color: "#45453F", maxWidth: "38ch" }}>{m.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
