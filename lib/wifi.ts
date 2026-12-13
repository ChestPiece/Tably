export type WifiSecurity = "WPA" | "WEP" | "nopass";

// Escape the characters the WIFI: QR format reserves: \ ; , : "
const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");

/** Text for a WiFi QR. A phone camera that scans it offers to join the network. */
export function wifiQr(ssid: string, password: string, security: WifiSecurity = "WPA"): string {
  const pass = security === "nopass" ? "" : `P:${esc(password)};`;
  return `WIFI:T:${security};S:${esc(ssid)};${pass};`;
}
