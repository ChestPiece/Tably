"use client";
import { Menu, X } from "lucide-react";

const ID = "landing-menu";

// Small-screen menu. A native popover: Escape, outside tap, top layer and aria-expanded come from the browser.
export function NavMenu({ links }: { links: { href: string; label: string }[] }) {
  return (
    <>
      <button type="button" className="nav-toggle" popoverTarget={ID} aria-label="Open menu"><Menu size={24} aria-hidden="true" /></button>
      <div id={ID} popover="auto" className="nav-menu">
        <button type="button" className="nav-close" popoverTarget={ID} popoverTargetAction="hide" aria-label="Close menu"><X size={24} aria-hidden="true" /></button>
        {/* Same-page links do not close a popover on their own. */}
        <nav aria-label="Menu" onClick={(e) => { if ((e.target as Element).closest("a")) document.getElementById(ID)?.hidePopover(); }}>
          {links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
          <a href="/login">Log in</a>
          <a href="/signup" className="nav-menu-start">Start free</a>
        </nav>
      </div>
    </>
  );
}
