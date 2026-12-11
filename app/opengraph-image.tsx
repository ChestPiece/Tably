import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { OgMark } from "./_og/mark";

export const alt = "Tably: table to kitchen in one scan.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const extraBold = await readFile(join(process.cwd(), "app/_og/SchibstedGrotesk-ExtraBold.ttf"));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#F4F4F2", color: "#151515", fontFamily: "Schibsted Grotesk" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <OgMark size={64} />
          <span style={{ fontSize: 58, letterSpacing: "-0.045em" }}>tably</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
          <span style={{ fontSize: 104, lineHeight: 0.98, letterSpacing: "-0.045em", maxWidth: 900 }}>Table to kitchen in one scan.</span>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ width: 120, borderTop: "6px dashed #F2542D" }} />
            <span style={{ fontSize: 32, color: "#45453F", letterSpacing: "-0.01em" }}>QR menus and table ordering for restaurants and cafes.</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Schibsted Grotesk", data: extraBold, style: "normal", weight: 800 }] },
  );
}
