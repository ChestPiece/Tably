// Motion tokens (design.md "Motion"). Springs for moving, interruptible things; CSS ease-sufra for the rest.
import type { Transition } from "motion/react";

/** Sliding highlights: sidebar pill, segmented controls, tabs, category chip. No overshoot. */
export const indicator: Transition = { type: "spring", stiffness: 550, damping: 42, mass: 0.8 };
/** Rows and cards entering, leaving, reordering. */
export const list: Transition = { type: "spring", visualDuration: 0.28, bounce: 0 };
/** A card travelling to another column. */
export const travel: Transition = { type: "spring", visualDuration: 0.38, bounce: 0.08 };
/** Rail, cart bar. */
export const panel: Transition = { type: "spring", visualDuration: 0.3, bounce: 0 };
/** Guest confirmations: a little life. */
export const confirm: Transition = { type: "spring", visualDuration: 0.3, bounce: 0.2 };
/** Content crossfade: enter 200ms, exit 120ms. */
export const ease = [0.2, 0, 0, 1] as const;
export const swapIn: Transition = { duration: 0.2, ease };
export const swapOut: Transition = { duration: 0.12, ease: [0.4, 0, 1, 1] };
