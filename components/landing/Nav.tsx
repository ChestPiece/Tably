import { NavMenu } from "./NavMenu";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#kitchen", label: "Kitchen" },
  { href: "#brand", label: "Your brand" },
  { href: "#faq", label: "Questions" },
];

// Nav. Links sit in the bar from 860px up; below that they move into NavMenu (landing.css).
export function Nav() {
  return (
    <header className="nav">
      <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "0 clamp(20px, 5cqi, 64px)", height: "72px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
      <a href="#top" style={{ display: "flex", alignItems: "center", gap: "10px", color: "#151515", textDecoration: "none" }} aria-label="Tably home"><svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="10" fill="none" stroke="#151515" strokeWidth="5" /><circle cx="20" cy="20" r="7.5" fill="#F2542D" /></svg><span style={{ fontSize: "27px", fontWeight: 800, letterSpacing: "-0.045em", lineHeight: 1 }}>tably</span></a>
      <nav className="nav-wide" aria-label="Main">
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} style={{ color: "#45453F", textDecoration: "none" }}>{l.label}</a>
        ))}
      </nav>
      <div style={{ display: "flex", alignItems: "center", gap: "clamp(8px, 2cqi, 20px)" }}>
        <a className="nav-login" href="/login" style={{ color: "#151515", fontSize: "15px", fontWeight: 500, textDecoration: "none", whiteSpace: "nowrap" }}>Log in</a>
        <a className="nav-start" href="/signup" style={{ background: "#F2542D", color: "#151515", fontSize: "15px", fontWeight: 700, textDecoration: "none", padding: "11px 18px", borderRadius: "10px", whiteSpace: "nowrap" }}>Start free</a>
        <NavMenu links={LINKS} />
      </div>
      </div>
    </header>
  );
}
