// The Tably mark for next/og images (ImageResponse renders inline SVG).
export function OgMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40">
      <rect x="3" y="3" width="34" height="34" rx="10" fill="none" stroke="#151515" strokeWidth="5" />
      <circle cx="20" cy="20" r="7.5" fill="#F2542D" />
    </svg>
  );
}
