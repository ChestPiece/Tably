// One phone for the whole landing. Real proportions (71.6 x 147.6), Dynamic Island, status bar and home
// indicator. The frame is a size container: everything inside is sized in cqi (1cqi = 1% of the phone's
// width; the screen is designed at 390 px), so the whole phone scales as one unit at any width.
export function PhoneMockup({
  label,
  interactive,
  width,
  time = "8:03",
  bar,
  head,
  dark,
  children,
}: {
  label: string;
  /** Real buttons inside: a labelled group, not an image. */
  interactive?: boolean;
  width: string;
  time?: string;
  /** Colour block behind the status bar (a venue's own colour), with `head` inside it. */
  bar?: { bg: string; fg: string };
  head?: React.ReactNode;
  /** A dark guest theme (Night grill). Needs `bar`, which colours the status icons. */
  dark?: boolean;
  children: React.ReactNode;
}) {
  const status = (
    <div style={{ position: "relative", height: "13.85cqi", flex: "none", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "1.03cqi 7.69cqi 0 9.74cqi", boxSizing: "border-box", color: bar?.fg ?? "#151515" }} aria-hidden="true">
      <span style={{ fontSize: "4.10cqi", fontWeight: 600, letterSpacing: "-0.01em" }}>{time}</span>
      <span style={{ position: "absolute", left: "50%", top: "2.82cqi", transform: "translateX(-50%)", width: "31.28cqi", height: "8.97cqi", borderRadius: "99px", background: "#0A0A0A" }} />
      <span style={{ display: "flex", alignItems: "center", gap: "1.54cqi" }}>
        <svg viewBox="0 0 18 12" style={{ width: "4.62cqi", height: "auto" }}><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor" /><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor" /><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor" /></svg>
        <svg viewBox="0 0 16 12" style={{ width: "4.10cqi", height: "auto" }}><path d="M8 11.5l2.3-2.6a3.2 3.2 0 0 0-4.6 0z M8 5.2a6 6 0 0 1 4.2 1.7l1.4-1.6a8.2 8.2 0 0 0-11.2 0l1.4 1.6A6 6 0 0 1 8 5.2z M8 1a10.4 10.4 0 0 1 7.1 2.8L16 2.6A12 12 0 0 0 0 2.6l0.9 1.2A10.4 10.4 0 0 1 8 1z" fill="currentColor" /></svg>
        <svg viewBox="0 0 27 13" style={{ width: "6.67cqi", height: "auto" }}><rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" strokeOpacity="0.4" /><rect x="2" y="2" width="17" height="9" rx="2" fill="currentColor" /><rect x="25" y="4.5" width="1.6" height="4" rx="0.8" fill="currentColor" fillOpacity="0.45" /></svg>
      </span>
    </div>
  );
  return (
    <div role={interactive ? "group" : "img"} aria-label={label} style={{ containerType: "inline-size", width, flex: "none" }}>
      <div style={{ width: "100%", aspectRatio: "71.6 / 147.6", boxSizing: "border-box", padding: "2.82cqi", borderRadius: "16.41cqi", background: "linear-gradient(145deg, #3A3A3C, #1C1C1E 30%, #1C1C1E 70%, #2C2C2E)", boxShadow: "inset 0 0 0 0.51cqi #4A4A4C, 0 7.69cqi 15.38cqi -6.15cqi rgba(30, 28, 24, 0.45)" }}>
        <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: "13.85cqi", overflow: "hidden", background: dark ? "#141210" : "#FDFDFC", display: "flex", flexDirection: "column", color: dark ? "#F3EEE7" : "#151515" }}>
          {bar ? (
            <div style={{ background: bar.bg, color: bar.fg, flex: "none" }}>
              {status}
              {head}
            </div>
          ) : (
            status
          )}
          {children}
          <span style={{ position: "absolute", left: "50%", bottom: "2.05cqi", transform: "translateX(-50%)", width: "34.36cqi", height: "1.28cqi", borderRadius: "99px", background: dark ? "#F3EEE7" : "#151515" }} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
