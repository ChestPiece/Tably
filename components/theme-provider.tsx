"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// next-themes renders an inline script. It runs from the server HTML. React 19 warns when the client
// renders a script, so the client marks it as a data block.
const scriptProps = typeof window === "undefined" ? undefined : { type: "application/json" };

export function ThemeProvider({ children, ...props }: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider scriptProps={scriptProps} {...props}>{children}</NextThemesProvider>;
}
