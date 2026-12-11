// Footer. Copy and layout follow docs/brand/reference-landing-page.html.
export function Footer() {
  return (
    <footer style={{ background: "#151515", color: "#F4F4F2" }}>
      <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "72px clamp(20px, 5cqi, 64px) 32px", display: "flex", flexDirection: "column", gap: "56px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "40px 64px", justifyContent: "space-between" }}>
          <div style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: "20px", maxWidth: "360px" }}>
            <p style={{ margin: "0", fontSize: "17px", color: "#C9C9C3" }}>QR menus and table ordering for restaurants and cafes. Free during the beta.</p>
            <a href="/signup" style={{ alignSelf: "flex-start", background: "#F2542D", color: "#151515", fontSize: "15px", fontWeight: 700, textDecoration: "none", padding: "12px 20px", borderRadius: "10px" }}>Start free</a>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "32px 64px", fontSize: "15px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}><span style={{ fontWeight: 700 }}>Product</span><a href="#how" style={{ color: "#C9C9C3", textDecoration: "none" }}>How it works</a><a href="#kitchen" style={{ color: "#C9C9C3", textDecoration: "none" }}>Kitchen</a><a href="#brand" style={{ color: "#C9C9C3", textDecoration: "none" }}>Your brand</a></div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}><span style={{ fontWeight: 700 }}>Account</span><a href="/signup" style={{ color: "#C9C9C3", textDecoration: "none" }}>Create account</a><a href="/login" style={{ color: "#C9C9C3", textDecoration: "none" }}>Log in</a></div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}><span style={{ fontWeight: 700 }}>Legal</span><a href="/terms" style={{ color: "#C9C9C3", textDecoration: "none" }}>Terms</a><a href="/privacy" style={{ color: "#C9C9C3", textDecoration: "none" }}>Privacy</a></div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "clamp(12px, 2.4cqi, 36px)" }}><svg viewBox="0 0 40 40" style={{ width: "clamp(56px, 13cqi, 190px)", height: "auto", flex: "none" }} aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="10" fill="none" stroke="#F4F4F2" strokeWidth="5" /><circle cx="20" cy="20" r="7.5" fill="#F2542D" /></svg><span style={{ fontSize: "clamp(84px, 21cqi, 300px)", fontWeight: 800, letterSpacing: "-0.06em", lineHeight: 0.8 }}>tably</span></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#A8A8A2" }}><span>© 2026 Tably</span></div>
      </div>
    </footer>
  );
}
