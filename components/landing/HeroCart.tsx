"use client";

import { useEffect, useRef, useState } from "react";
import { Dish } from "./Dish";

const MENU = [
  { name: "Smash burger", desc: "Two beef patties, cheddar, pickles", price: 3200 },
  { name: "Fattoush", desc: "Crisp bread, sumac, pomegranate", price: 2200 },
  { name: "Mint lemonade", desc: "Fresh lemon, mint, crushed ice", price: 1600 },
  { name: "Loaded fries", desc: "Cheese sauce, jalapeno, herbs", price: 1800 },
];
const START = [2, 0, 1, 0];
// The demo taps itself: empty cart, burger, second burger, lemonade, send. Each step is [delay ms, quantities].
const SCRIPT: [number, number[] | "send"][] = [
  [1400, [0, 0, 0, 0]], [900, [1, 0, 0, 0]], [700, [2, 0, 0, 0]], [900, [2, 0, 1, 0]], [1100, "send"], [2400, [2, 0, 1, 0]],
];
const aed = (fils: number) => `AED ${(fils / 100).toFixed(2)}`;

// Hero phone menu. Plays a short order by itself; the first touch hands the cart to the visitor (local only,
// nothing is sent). After 8 s without a touch the demo plays again. Reduced motion: no autoplay.
export function HeroCart() {
  const [qty, setQty] = useState(START);
  const [sent, setSent] = useState(false);
  const [tap, setTap] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const live = useRef(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let step = 0;
    const run = () => {
      const [wait, next] = SCRIPT[step];
      timer.current = setTimeout(() => {
        if (live.current) return;
        if (next === "send") { setSent(true); setTap(9); }
        else { setQty((old) => { setTap(next.findIndex((n, i) => n !== old[i])); return next; }); setSent(false); }
        step = (step + 1) % SCRIPT.length;
        run();
      }, wait);
    };
    const io = new IntersectionObserver(([e]) => { clearTimeout(timer.current); if (e.isIntersecting && !live.current) run(); });
    io.observe(document.querySelector(".hero-phone")!);
    return () => { io.disconnect(); clearTimeout(timer.current); };
  }, []);

  const takeOver = () => {
    live.current = true;
    clearTimeout(timer.current);
    setTap(-1);
  };
  const change = (i: number, d: number) => { setSent(false); setQty((q) => q.map((n, j) => (j === i ? Math.max(0, Math.min(9, n + d)) : n))); };
  const items = qty.reduce((a, b) => a + b, 0);
  const total = qty.reduce((a, n, i) => a + n * MENU[i].price, 0);

  const btn = { border: "0.38cqi solid #151515", borderRadius: "2.56cqi", fontWeight: 700, background: "transparent", color: "#151515", cursor: "pointer", font: "inherit" } as const;
  return (
    <div onPointerDown={takeOver} onKeyDown={takeOver} style={{ display: "contents" }}>
      <div style={{ display: "flex", flexDirection: "column", padding: "1.03cqi 5.13cqi" }}>
        {MENU.map((d, i) => (
          <Dish
            key={d.name}
            name={d.name}
            thumb="16.41cqi"
            style={{ padding: "3.33cqi 0", borderBottom: "0.26cqi solid #F0EFEB" }}
            sub={<><span style={{ fontSize: "3.21cqi", color: "#6A6A64", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.desc}</span><span style={{ fontFamily: "var(--font-mono)", fontSize: "3.46cqi" }}>{aed(d.price)}</span></>}
            end={qty[i] ? (
              <span key={tap === i ? `t${qty[i]}` : "s"} className={tap === i ? "cart-tap" : undefined} style={{ ...btn, display: "flex", alignItems: "center", fontSize: "3.85cqi" }}>
                <button type="button" aria-label={`One less ${d.name}`} onClick={() => change(i, -1)} style={{ all: "unset", position: "relative", cursor: "pointer", padding: "1.28cqi 2.05cqi" }}>−</button>
                <span aria-live="polite" style={{ fontFamily: "var(--font-mono)" }}>{qty[i]}</span>
                <button type="button" aria-label={`One more ${d.name}`} onClick={() => change(i, 1)} style={{ all: "unset", position: "relative", cursor: "pointer", padding: "1.28cqi 2.05cqi" }}>+</button>
              </span>
            ) : (
              <button type="button" className={tap === i ? "cart-tap" : undefined} aria-label={`Add ${d.name}`} onClick={() => change(i, 1)} style={{ ...btn, padding: "1.54cqi 3.59cqi", fontSize: "3.59cqi" }}>Add</button>
            )}
          />
        ))}
      </div>
      <div style={{ position: "absolute", left: "4.10cqi", right: "4.10cqi", bottom: "7.69cqi" }}>
        <button type="button" disabled={!items} className={tap === 9 ? "cart-tap" : undefined} onClick={() => setSent(true)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "2.05cqi", background: sent ? "#F2542D" : "#151515", color: sent ? "#151515" : "#FDFDFC", border: 0, borderRadius: "3.08cqi", padding: "4.10cqi 4.62cqi", font: "inherit", fontSize: "4.10cqi", fontWeight: 700, whiteSpace: "nowrap", cursor: items ? "pointer" : "default", opacity: items ? 1 : 0.4, transition: "background 0.25s, color 0.25s, opacity 0.25s" }}>
          <span>{sent ? "Sent to kitchen" : "Send to kitchen"}</span>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: "3.59cqi", fontWeight: 500 }}>{items} {items === 1 ? "item" : "items"}, {aed(total)}</span>
        </button>
      </div>
    </div>
  );
}
