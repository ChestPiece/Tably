"use client";

import { useEffect, useRef } from "react";
import { Check, QrCode } from "lucide-react";

// Path in % of the panel, turned into pixels on mount and resize. It leaves the table card top-left, arcs over the
// form to the kitchen ticket on the right, and swings under the form to the "Ready" chip bottom-left.
const PATH = "M13 25 C 28 2, 72 2, 85 34 C 97 62, 74 96, 50 93 S 20 88, 17 79";

// Sign-in art. Desktop: an ink panel behind the centred form, inset 16px from the page. A table card, a
// kitchen ticket and a "Ready" chip float around the form, joined by the order line; a short orange
// pulse runs along it while the ticket goes New, Cooking, Ready. Below lg: the same ink panel (8px inset,
// dots, orange corner light) without the floating cards, so phone and desktop read as one brand.
// GSAP + DrawSVG load on demand. Reduced motion: everything shown still, no loop, no parallax.
export function AuthArt() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // Pixel coordinates, not a stretched viewBox: DrawSVG cannot measure a non-uniformly scaled stroke.
    const svg = el.querySelector("svg")!;
    let replay = () => {};
    const fit = () => {
      const { width, height } = svg.getBoundingClientRect();
      const d = PATH.replace(/(\d+) (\d+)/g, (_, x, y) => `${(x * width) / 100} ${(y * height) / 100}`);
      svg.querySelectorAll("path").forEach((p) => p.setAttribute("d", d));
      replay();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(svg);
    if (!matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)").matches) return () => ro.disconnect();
    let revert = () => {};
    let gone = false;
    (async () => {
      const [{ gsap }, { DrawSVGPlugin }] = await Promise.all([import("gsap"), import("gsap/DrawSVGPlugin")]);
      if (gone) return;
      gsap.registerPlugin(DrawSVGPlugin);
      const ctx = gsap.context(() => {
        const status = el.querySelector<HTMLElement>(".aa-status")!;
        const set = (text: string, hot: boolean) => () => { status.textContent = text; status.dataset.hot = String(hot); };

        gsap.from(".aa-float", { autoAlpha: 0, y: 24, scale: 0.96, duration: 0.9, stagger: 0.15, ease: "power3.out", delay: 0.2 });
        gsap.from(".aa-rail", { autoAlpha: 0, duration: 1.2, delay: 0.3 });

        const tl = gsap.timeline({ repeat: -1, delay: 1.6, defaults: { ease: "power1.inOut" } });
        tl.call(set("New", true))
          .fromTo(".aa-pulse", { drawSVG: "0% 0%" }, { drawSVG: "0% 10%", duration: 0.4 })
          .to(".aa-pulse", { drawSVG: "40% 50%", duration: 1.6 })
          .call(set("Cooking", false))
          .to(".aa-ticket", { scale: 1.04, duration: 0.2, yoyo: true, repeat: 1 }, "<")
          .to({}, { duration: 1.6 })
          .to(".aa-pulse", { drawSVG: "90% 100%", duration: 1.6 })
          .to(".aa-pulse", { drawSVG: "100% 100%", duration: 0.3 })
          .call(set("Ready", true))
          .fromTo(".aa-ready", { scale: 0.92 }, { scale: 1, duration: 0.5, ease: "back.out(3)" }, "<")
          .to({}, { duration: 2.2 });

        replay = () => tl.invalidate().restart();

        // Gentle depth: the cards lean away from the pointer, each by its own amount.
        const movers = gsap.utils.toArray<HTMLElement>(".aa-float").map((c) => ({
          depth: Number(c.dataset.depth),
          x: gsap.quickTo(c, "x", { duration: 0.8, ease: "power3" }),
          y: gsap.quickTo(c, "y", { duration: 0.8, ease: "power3" }),
        }));
        const move = (e: PointerEvent) => {
          const dx = e.clientX / innerWidth - 0.5, dy = e.clientY / innerHeight - 0.5;
          movers.forEach((m) => { m.x(-dx * m.depth); m.y(-dy * m.depth); });
        };
        addEventListener("pointermove", move);
        const vis = () => (document.hidden ? tl.pause() : tl.play());
        document.addEventListener("visibilitychange", vis);
        return () => { removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", vis); };
      }, el);
      revert = () => ctx.revert();
    })();
    return () => { gone = true; ro.disconnect(); revert(); };
  }, []);

  return (
    <>
      <div ref={root} aria-hidden="true" className="auth-art fixed inset-2 -z-10 overflow-hidden rounded-xl lg:inset-4 lg:rounded-2xl">
        <div className="auth-dots absolute inset-0" />
        <svg className="absolute inset-0 hidden size-full lg:block">
          <path fill="none" stroke="rgb(244 244 242 / 0.14)" strokeWidth="1.5" strokeDasharray="2 6" className="aa-rail" />
          <path fill="none" stroke="#F2542D" strokeWidth="3" strokeLinecap="round" className="aa-pulse" style={{ strokeDasharray: "0 9999" }} />
        </svg>

        {/* Table card, top left. */}
        <div data-depth="14" className="aa-float absolute hidden lg:flex left-[6%] top-[13%] w-44 -rotate-6 items-center gap-3 rounded-2xl bg-[#F4F4F2] p-4 text-[#151515] shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)]">
          <span className="grid size-12 place-items-center rounded-[10px] bg-[#151515] text-[#F4F4F2]"><QrCode className="size-7" strokeWidth={1.75} /></span>
          <span className="flex flex-col leading-tight"><span className="text-[15px] font-bold tracking-tight">Table 7</span><span className="font-mono text-[12px] text-[#6A6A64]">Scanned 8:02</span></span>
        </div>

        {/* Kitchen ticket, right. */}
        <div data-depth="24" className="aa-float aa-ticket absolute right-[6%] top-[30%] hidden lg:flex w-56 rotate-3 flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-5 text-[#F4F4F2] shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_30px_60px_-24px_rgb(0_0_0/0.8)] backdrop-blur-md">
          <span className="flex items-baseline justify-between"><span className="text-[30px] font-extrabold leading-none tracking-tight">T7</span><span className="aa-status rounded-md px-2 py-1 font-mono text-[12px]" data-hot="true">New</span></span>
          <span className="flex flex-col font-mono text-[13px] leading-relaxed"><span>2 × Smash burger</span><span className="text-[#F2542D]">No onions</span><span>1 × Mint lemonade</span></span>
        </div>

        {/* Ready chip, bottom left. */}
        <div data-depth="18" className="aa-float aa-ready absolute bottom-[14%] left-[9%] hidden lg:flex items-center gap-3 rounded-full bg-[#F2542D] py-2.5 pl-2.5 pr-5 text-[#151515] shadow-[0_20px_50px_-18px_rgb(242_84_45/0.55)]">
          <span className="grid size-8 place-items-center rounded-full bg-[#151515] text-[#F2542D]"><Check className="size-4" strokeWidth={3} /></span>
          <span className="text-[15px] font-bold">Ready for table 7</span>
          <span className="font-mono text-[12px]">8:14</span>
        </div>
      </div>
    </>
  );
}
