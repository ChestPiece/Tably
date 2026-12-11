import type { Metadata } from "next";
import { Brands } from "@/components/landing/Brands";
import { Facts } from "@/components/landing/Facts";
import { Faq } from "@/components/landing/Faq";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { Journey } from "@/components/landing/Journey";
import { LandingMotion } from "@/components/landing/LandingMotion";
import { Nav } from "@/components/landing/Nav";
import { Owner } from "@/components/landing/Owner";
import { Start } from "@/components/landing/Start";
import "@/components/landing/landing.css";

const image = { url: "/opengraph-image", width: 1200, height: 630, alt: "Tably: table to kitchen in one scan." };
const description = "Guests scan the code on their table and order from their phone. The order lands in your kitchen straight away. Free during the beta.";

export const metadata: Metadata = {
  title: { absolute: "Tably: table to kitchen in one scan" },
  description,
  openGraph: { title: "Table to kitchen in one scan.", description, type: "website", siteName: "Tably", images: [image] },
  twitter: { card: "summary_large_image", title: "Table to kitchen in one scan.", description, images: [image] },
};

// Public landing ("Follow the order"). Sections live in components/landing; motion is CSS + one observer.
export default function Home() {
  return (
    <div className="tl" style={{ containerType: "inline-size", background: "#F4F4F2", color: "#151515", fontFamily: "var(--font-sans)", fontSize: "16px", lineHeight: 1.55, minWidth: 0, overflow: "hidden" }}>
      <Nav />
      <main>
        <Hero />
        <Facts />
        <Journey />
        <Owner />
        <Brands />
        <Start />
        <Faq />
      </main>
      <Footer />
      <LandingMotion />
    </div>
  );
}
