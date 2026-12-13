import Image from "next/image";

// One dish line inside a PhoneMockup. The photo comes from the name: "Smash burger" = /landing/smash-burger.webp.
export function Dish({ name, sub, end, thumb = "14.36cqi", style }: { name: string; sub?: React.ReactNode; end?: React.ReactNode; thumb?: string; style?: React.CSSProperties }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "3.08cqi", ...style }}>
      <Image src={`/landing/${name.toLowerCase().replaceAll(" ", "-")}.webp`} alt="" width={64} height={64} style={{ width: thumb, height: thumb, flex: "none", borderRadius: `calc(${thumb} * 0.22)`, objectFit: "cover", background: "#ECE7DF" }} />
      <span style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "0.51cqi", lineHeight: 1.25 }}>
        <span style={{ fontSize: "4.10cqi", fontWeight: 700 }}>{name}</span>
        {sub}
      </span>
      {end}
    </div>
  );
}
