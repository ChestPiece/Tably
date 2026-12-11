// Nav. Copy and layout follow docs/brand/reference-landing-page.html.
export function Nav() {
  return (
    <header style={{ maxWidth: "1240px", margin: "0 auto", padding: "0 clamp(20px, 5cqi, 64px)", height: "72px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "24px" }}>
      <a href="#top" style={{ display: "flex", alignItems: "center", gap: "10px", color: "#151515", textDecoration: "none" }} aria-label="Tably home"><svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="10" fill="none" stroke="#151515" strokeWidth="5" /><circle cx="20" cy="20" r="7.5" fill="#F2542D" /></svg><span style={{ fontSize: "27px", fontWeight: 800, letterSpacing: "-0.045em", lineHeight: 1 }}>tably</span></a>
      <nav style={{ flex: "1 1 0", minWidth: "0", height: "24px", overflow: "hidden", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 32px", fontSize: "15px" }} aria-label="Main"><span style={{ width: "0", height: "24px" }} aria-hidden="true" /><a href="#how" style={{ color: "#45453F", textDecoration: "none" }}>How it works</a><a href="#kitchen" style={{ color: "#45453F", textDecoration: "none" }}>Kitchen</a><a href="#brand" style={{ color: "#45453F", textDecoration: "none" }}>Your brand</a><a href="#faq" style={{ color: "#45453F", textDecoration: "none" }}>Questions</a></nav>
      <div style={{ display: "flex", alignItems: "center", gap: "20px" }}><a href="/login" style={{ color: "#151515", fontSize: "15px", fontWeight: 500, textDecoration: "none" }}>Log in</a><a href="/signup" style={{ background: "#F2542D", color: "#151515", fontSize: "15px", fontWeight: 700, textDecoration: "none", padding: "11px 18px", borderRadius: "10px", whiteSpace: "nowrap" }}>Start free</a></div>
    </header>
  );
}
