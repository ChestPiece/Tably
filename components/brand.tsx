"use client";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** Tably mark: a QR corner square holding the orange plate. Frame is currentColor (ink on light, on-ink on dark).
 *  `orange` = for use on an orange ground: frame and plate both ink. */
export function BrandMark({ className, variant }: { className?: string; variant?: "orange" }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("size-6 shrink-0", className)}>
      <rect x="3" y="3" width="34" height="34" rx="10" fill="none" stroke={variant === "orange" ? "#151515" : "currentColor"} strokeWidth="5" />
      <circle cx="20" cy="20" r="7.5" fill={variant === "orange" ? "#151515" : "#F2542D"} />
    </svg>
  );
}

/** Mark + lowercase "tably" wordmark (800, -0.045em). */
export function BrandLockup({ size = "md", className }: { size?: "sm" | "md"; className?: string }) {
  const sm = size === "sm";
  return (
    <span className={cn("inline-flex items-center gap-2.5 leading-none font-extrabold tracking-[-0.045em] whitespace-nowrap text-foreground", sm ? "text-title-3" : "text-[27px]", className)}>
      <BrandMark className={sm ? "size-6" : "size-[30px]"} />
      tably
    </span>
  );
}

/** A restaurant's own mark: its uploaded logo, or the first letter of its name in a circle. Never a dish photo. */
export function VenueMark({ name, logo, className }: { name: string; logo?: string | null; className?: string }) {
  if (logo) {
    return (
      <span className={cn("relative block size-16 shrink-0 overflow-hidden rounded-full bg-white ring-1 ring-border", className, "bg-white")}>
        {/* Contain, never crop: wide wordmarks must stay whole. */}
        <Image src={logo} alt="" fill sizes="128px" className="object-contain p-[8%]" />
      </span>
    );
  }
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "";
  return (
    <span aria-hidden className={cn("grid size-16 shrink-0 place-items-center rounded-full bg-primary font-display text-title-1 font-semibold text-primary-foreground", className)}>
      {initial}
    </span>
  );
}
