const FAQS = [
  { q: "Do guests need to download an app?", a: "No. The phone camera reads the code on the table and opens your menu in the browser." },
  { q: "What do I need in the kitchen?", a: "Any tablet, laptop or computer with a browser. Orders show up on the kitchen board as soon as a guest sends them." },
  { q: "Can several people at one table order together?", a: "Yes. Everyone adds dishes from their own phone to the same table order, and one person sends it." },
  { q: "Will my restaurant\u2019s name and colours show?", a: "Yes. Guests see your name, your colour, your dishes and your prices." },
  { q: "How do I change a price or hide a dish?", a: "Edit it in your menu. Every table sees the change straight away, with nothing to reprint." },
  { q: "What does it cost?", a: "Tably is free during the beta, and no card is needed to sign up." },
];

// Questions. Copy and layout follow docs/brand/reference-landing-page.html.
export function Faq() {
  return (
    <section id="faq" style={{ maxWidth: "1240px", margin: "0 auto", padding: "0 clamp(20px, 5cqi, 64px) var(--section)", display: "flex", flexWrap: "wrap", gap: "32px 64px" }}>
      <h2 style={{ flex: "1 1 280px", minWidth: "0", margin: "0", fontSize: "clamp(34px, 3.2cqi, 48px)", fontWeight: 800, lineHeight: 1.04, letterSpacing: "-0.04em" }}>Questions owners ask</h2>
      <div style={{ flex: "2 1 520px", minWidth: "0", display: "flex", flexDirection: "column" }}>
        {FAQS.map((f) => (
          <details key={f.q} name="faq" style={{ borderTop: "1px solid #DAD9D3", padding: "22px 0" }}>
            <summary style={{ cursor: "pointer", fontSize: "19px", fontWeight: 700, letterSpacing: "-0.01em", listStyle: "none", display: "flex", justifyContent: "space-between", gap: "16px" }}><span>{f.q}</span><span style={{ color: "#C23A17", fontWeight: 500 }} aria-hidden="true">+</span></summary>
            <p style={{ margin: "12px 0 0", fontSize: "16px", color: "#45453F", maxWidth: "60ch" }}>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
