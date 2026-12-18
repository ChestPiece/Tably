"use client";
import { useTheme } from "next-themes";
import { useEffect } from "react";
import { dashTokens } from "@/lib/themes";

/** Paints the owner and staff screens in the venue's theme and colour, in the light/dark mode the user picked. */
export function VenueTheme({ theme, accent }: { theme: string; accent: string }) {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  useEffect(() => {
    const st = document.documentElement.style;
    const tokens = dashTokens(theme, accent, dark);
    for (const [k, v] of Object.entries(tokens)) st.setProperty(k, v);
    return () => Object.keys(tokens).forEach((k) => st.removeProperty(k));
  }, [theme, accent, dark]);
  return null;
}
