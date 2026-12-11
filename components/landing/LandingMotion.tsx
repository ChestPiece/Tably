"use client";
import { useEffect } from "react";

// Sections fade and rise as they enter, journey spine segments fill. CSS does the motion (landing.css);
// this only adds classes. Nothing is hidden until this runs, and none of it runs under reduced motion.
export function LandingMotion() {
  useEffect(() => {
    if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    const root = document.querySelector(".tl");
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    root.querySelectorAll(".reveal, .spine").forEach((el) => {
      // Already on screen at load: leave it as it is.
      if (el.getBoundingClientRect().top < innerHeight) el.classList.add("in");
      io.observe(el);
    });
    root.classList.add("motion");
    return () => io.disconnect();
  }, []);
  return null;
}
