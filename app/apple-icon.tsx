import { ImageResponse } from "next/og";
import { OgMark } from "./_og/mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#F4F4F2" }}>
        <OgMark size={124} />
      </div>
    ),
    size,
  );
}
