import QRCode from "qrcode";
import { DEMO_MENU_URL } from "./demo";

/** A real, scannable QR for the demo menu (see demo.ts). Rendered on the server as inline SVG. */
export async function DemoQr({ style }: { style?: React.CSSProperties }) {
  const svg = await QRCode.toString(DEMO_MENU_URL, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#151515", light: "#0000" } });
  return <span role="img" aria-label="QR code for the demo menu" style={{ display: "block", lineHeight: 0, ...style }} dangerouslySetInnerHTML={{ __html: svg.replace("<svg ", '<svg style="display:block;width:100%;height:auto" ') }} />;
}
