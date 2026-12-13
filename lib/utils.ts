import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Our own type sizes (app/globals.css @theme). Without this, merge reads text-title-2 as a colour and drops it.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["display-xl", "display", "title-1", "title-2", "title-3", "body-l", "body", "small", "micro"] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
