"use client";
import { useLang } from "@/lib/i18n";
import type { TableRow, Visit } from "@/lib/types";

const COLS = 5;
const W = 48; // table tile, number inside
const GAP = 58;

/** No table coordinates exist, so the floor is a grid ordered by table number. */
export function FloorPlan({ tables, visits }: { tables: TableRow[]; visits: Visit[] }) {
  const { t } = useLang();
  const byTable = new Map(visits.map((v) => [v.table_number, v]));
  const rows = Math.max(1, Math.ceil(tables.length / COLS));
  const width = (COLS - 1) * GAP + W + 4;
  const height = (rows - 1) * GAP + W + 4;
  const legend: [string, string, boolean][] = [
    ["var(--primary)", t("seated"), false],
    ["var(--ochre)", t("billAsked"), false],
    ["var(--muted-foreground)", t("freeTable"), true],
  ];

  return (
    <section aria-labelledby="floor-h" className="flex flex-col">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="floor-h" className="text-body font-semibold">
          {t("floor")}
        </h2>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-2">
          {legend.map(([c, label, outline]) => (
            <span key={label} className="inline-flex items-center gap-2 whitespace-nowrap">
              <i aria-hidden className="size-2 rounded-[2px]" style={outline ? { boxShadow: `inset 0 0 0 1.5px ${c}` } : { background: c }} />
              {label}
            </span>
          ))}
        </div>
      </div>
      {tables.length === 0 ? (
        <p className="py-12 text-center text-sm text-text-2">-</p>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t("floor")} className="mx-auto block w-full max-h-[360px] max-w-[360px]" direction="ltr">
          {tables.map((tb, i) => {
            const x = 2 + (i % COLS) * GAP;
            const y = 2 + Math.floor(i / COLS) * GAP;
            const v = byTable.get(tb.number);
            const bill = !!v?.bill_requested_at && !v.paid_at;
            const fill = !v ? "none" : bill ? "var(--ochre)" : "var(--primary)";
            // Text on orange is always ink, in both themes, so the bill colour stays literal.
            const ink = !v ? "var(--foreground)" : bill ? "#151515" : "var(--primary-foreground)";
            const state = !v ? t("freeTable") : bill ? t("billAsked") : t("seated");
            return (
              <g key={tb.id}>
                <title>{`${t("table")} ${tb.number}: ${state}`}</title>
                <rect x={x} y={y} width={W} height={W} rx={10} fill={fill} stroke={v ? "none" : "var(--input)"} strokeWidth={1.5} />
                <text x={x + W / 2} y={y + W / 2} dy="0.36em" textAnchor="middle" fill={ink} className="font-mono text-body font-semibold">
                  {tb.number}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </section>
  );
}
