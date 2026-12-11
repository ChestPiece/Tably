// Example data only (labelled on the page). Colours: ink tiles, orange = needs someone.
const TABLES = [
  { name: "T1", state: "Ready at the pass", bg: "#232322", fg: "#F4F4F2", border: "#232322" },
  { name: "T2", state: "Ordered", bg: "#232322", fg: "#F4F4F2", border: "#232322" },
  { name: "T3", state: "Calls a waiter", bg: "#F2542D", fg: "#151515", border: "#F2542D" },
  { name: "T4", state: "Cooking", bg: "#232322", fg: "#F4F4F2", border: "#232322" },
  { name: "T5", state: "Asks for the bill", bg: "#151515", fg: "#F4F4F2", border: "#F2542D" },
  { name: "T6", state: "Free", bg: "#151515", fg: "#A8A8A2", border: "#3A3A38" },
  { name: "T7", state: "Ordering", bg: "#232322", fg: "#F4F4F2", border: "#232322" },
  { name: "T8", state: "Free", bg: "#151515", fg: "#A8A8A2", border: "#3A3A38" },
  { name: "T9", state: "Cooking", bg: "#232322", fg: "#F4F4F2", border: "#232322" },
];
const DISHES = [
  { name: "Smash burger", margin: "19.40", color: "#151515" },
  { name: "Fattoush", margin: "15.10", color: "#151515" },
  { name: "Mixed grill", margin: "4.80", color: "#C23A17" },
];

// For the owner: bento. Copy and layout follow docs/brand/reference-landing-page.html.
export function Owner() {
  return (
    <section className="reveal" style={{ background: "#EAE9E4" }}>
      <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "112px clamp(20px, 5cqi, 64px)", display: "flex", flexDirection: "column", gap: "48px" }}>
        <h2 style={{ margin: "0", fontSize: "clamp(36px, 3.8cqi, 58px)", fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.04em", maxWidth: "20ch" }}>You see the whole room from one screen.</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
          {/* Floor map */}
          <div style={{ background: "#151515", color: "#F4F4F2", borderRadius: "28px", padding: "32px", display: "flex", flexDirection: "column", gap: "24px", flex: "1.3 1 420px", minWidth: "0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <h3 style={{ margin: "0", fontSize: "26px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1 }}>Every table, live</h3>
              <p style={{ margin: "0", fontSize: "15px", color: "#C9C9C3", maxWidth: "34ch" }}>Who is ordering, what is cooking and who wants the bill.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px", marginTop: "auto" }}>
              {TABLES.map((t) => (
                <div key={t.name} style={{ aspectRatio: "4 / 3", borderRadius: "16px", background: t.bg, color: t.fg, border: `1.5px solid ${t.border}`, padding: "12px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}><span style={{ fontSize: "20px", fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1 }}>{t.name}</span><span style={{ fontSize: "12px", fontWeight: 600, lineHeight: 1.2 }}>{t.state}</span></div>
              ))}
            </div>
            <span style={{ fontSize: "12px", color: "#A8A8A2" }}>Example tables</span>
          </div>
          <div style={{ flex: "1 1 340px", minWidth: "0", display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* Profit per dish */}
            <div style={{ background: "#FDFDFC", borderRadius: "28px", padding: "32px", display: "flex", flexDirection: "column", gap: "20px" }}>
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
            <div style={{ flex: "1", background: "#F2542D", color: "#151515", borderRadius: "28px", padding: "32px", display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <h3 style={{ margin: "0", fontSize: "26px", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.1 }}>Change a price in a minute</h3>
                <p style={{ margin: "0", fontSize: "15px" }}>Every table shows the new price right away. No reprinting.</p>
              </div>
              <div style={{ marginTop: "auto", display: "flex", alignItems: "baseline", gap: "14px", fontFamily: "var(--font-mono)" }}><span style={{ fontSize: "22px", textDecoration: "line-through", opacity: 0.7 }}>28.00</span><span style={{ fontSize: "40px", fontWeight: 600, letterSpacing: "-0.02em" }}>30.00</span></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
