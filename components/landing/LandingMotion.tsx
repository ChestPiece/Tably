"use client";
import { useEffect } from "react";

// Same query as the kitchen scene in landing.css, which adds the scroll room.
const SCENE = "(min-width: 1120px) and (min-height: 760px) and (prefers-reduced-motion: no-preference) and (scripting: enabled)";

// Kitchen scene: scrolling carries T7 from New to Cooking to Ready. Everything else on the page moves in CSS.
// GSAP loads only where the scene runs, so phones never download it. Elsewhere T7 stays in New.
export function LandingMotion() {
  useEffect(() => {
    const query = matchMedia(SCENE);
    let gone = false;
    let started = false;
    let mm: gsap.MatchMedia | undefined;

    async function start() {
      if (!query.matches || started) return;
      started = true;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (gone) return;
      gsap.registerPlugin(ScrollTrigger);
      mm = gsap.matchMedia();
      mm.add(SCENE, () => {
        const track = document.querySelector<HTMLElement>(".kitchen-track");
        if (!track) return;
        const el = (name: string) => track.querySelector<HTMLElement>(name)!;
        const [card, t7, t2, t4, t1] = [".kitchen-card", ".t7", ".t2", ".t4", ".t1"].map(el);
        const texts = track.querySelectorAll<HTMLElement>("[data-steps]");
        const show = (step: number) => texts.forEach((t) => (t.textContent = t.dataset.steps!.split("|")[step]));

        // offsetLeft and offsetTop ignore transforms, so they can be read at any point of the scroll.
        const under = (ticket: HTMLElement) => ({ x: () => ticket.offsetLeft - t7.offsetLeft, y: () => ticket.offsetTop + ticket.offsetHeight + 12 - t7.offsetTop });
        const stuckAt = () => parseFloat(getComputedStyle(card).top);
        let step = 0;
        gsap
          .timeline({
            defaults: { duration: 3, ease: "power2.inOut" },
            scrollTrigger: { trigger: track, start: () => `top ${stuckAt()}px`, end: () => `bottom ${stuckAt() + card.offsetHeight}px`, scrub: 0.4, invalidateOnRefresh: true },
            onUpdate() {
              const now = this.time() < 3.5 ? 0 : this.time() < 8.5 ? 1 : 2;
              if (now !== step) show((step = now));
            },
          })
          .to(t7, under(t4), 1.5)
          .to(t2, { y: () => t7.offsetTop - t2.offsetTop }, 1.8)
          .to(t7, under(t1), 6.5)
          .to({}, { duration: 1.5 });
        return () => show(0);
      });
    }

    start();
    query.addEventListener("change", start);
    return () => {
      gone = true;
      query.removeEventListener("change", start);
      mm?.revert();
    };
  }, []);
  return null;
}
