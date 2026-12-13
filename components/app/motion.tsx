"use client";
import { AnimatePresence, LazyMotion, MotionConfig, m } from "motion/react";
import type { ReactNode } from "react";
import { indicator, swapIn, swapOut } from "@/lib/motion";

const features = () => import("./motion-features").then((r) => r.default);

/** One per app shell (owner, staff, guest). Reduced motion drops transforms, keeps fades. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={features} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

/** Sliding highlight. Render inside the active item only; same `id` across items. */
export function Indicator({ id, className }: { id: string; className?: string }) {
  return <m.span layoutId={id} aria-hidden className={className} transition={indicator} />;
}

/** Crossfade keyed content (page body, status text). New content never waits for the old to leave. */
export function Swap({ k, children, className }: { k: string; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.div
        key={k}
        className={className}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0, transition: swapIn }}
        exit={{ opacity: 0, transition: swapOut }}
      >
        {children}
      </m.div>
    </AnimatePresence>
  );
}

/** Number that slides digit-wise on change. Plain text for screen readers. */
export function Count({ value, className }: { value: number | string; className?: string }) {
  return (
    <span className={className} style={{ display: "inline-grid", overflow: "hidden" }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={String(value)}
          initial={{ y: "60%", opacity: 0 }}
          animate={{ y: 0, opacity: 1, transition: swapIn }}
          exit={{ y: "-60%", opacity: 0, transition: swapOut }}
          style={{ gridArea: "1/1" }}
        >
          {value}
        </m.span>
      </AnimatePresence>
    </span>
  );
}
