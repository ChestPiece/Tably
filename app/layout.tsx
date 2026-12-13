import type { Metadata, Viewport } from "next";
import { Geist_Mono, Schibsted_Grotesk } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Schibsted Grotesk for everything people read; Geist Mono only for times, table numbers and prices (design.md).
const sans = Schibsted_Grotesk({ subsets: ["latin"], variable: "--nf-sans" });
const mono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--nf-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://usetably.vercel.app"),
  title: { default: "Tably", template: "%s · Tably" },
  description: "QR menus and table ordering for restaurants and cafes.",
  applicationName: "Tably",
};

export const viewport: Viewport = { themeColor: "#F4F4F2", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html suppressHydrationWarning lang="en" className={`${sans.variable} ${mono.variable}`}>
      {/* Extensions (ColorZilla) add attributes to <body> before React loads. This covers only <body> itself. */}
      <body suppressHydrationWarning>
        {children}
        <Toaster richColors={false} position="bottom-center" mobileOffset={{ bottom: 96 }} />
      </body>
    </html>
  );
}
