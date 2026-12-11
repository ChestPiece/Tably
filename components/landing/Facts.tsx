// Facts strip. Copy and layout follow docs/brand/reference-landing-page.html.
export function Facts() {
  return (
    <div className="reveal" style={{ borderTop: "1px solid #E2E1DC", borderBottom: "1px solid #E2E1DC" }}>
      <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "22px clamp(20px, 5cqi, 64px)", display: "flex", flexWrap: "wrap", gap: "12px 40px", fontSize: "15px", color: "#45453F" }}><span>No app for guests</span><span>Works on any phone</span><span>Runs on the tablet you already have</span><span style={{ color: "#151515", fontWeight: 700 }}>Free during the beta</span></div>
    </div>
  );
}
