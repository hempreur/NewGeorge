"use client";
import { useState } from "react";

type Point = { date: string; covers: number; capacity: number };
const fmt = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y!, m! - 1, day!)));
};

/** Barres simples (une seule série) : couverts réservés par jour, capacité en repère. */
export function CoversChart({ data }: { data: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 220, pad = { l: 34, r: 8, t: 16, b: 34 };
  const max = Math.max(10, ...data.map((d) => Math.max(d.covers, d.capacity)));
  const step = (W - pad.l - pad.r) / data.length;
  const bw = Math.max(6, step - 6);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, Math.round(max / 2), max];
  const h = hover != null ? data[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Couverts réservés par jour sur 14 jours">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#34343a" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#8f8a80">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * step + (step - bw) / 2;
          const top = y(d.covers);
          const hgt = H - pad.b - top;
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
              <rect x={pad.l + i * step} y={pad.t} width={step} height={H - pad.t - pad.b} fill="transparent" />
              {d.capacity > 0 && (
                <line x1={x - 2} x2={x + bw + 2} y1={y(d.capacity)} y2={y(d.capacity)} stroke="#8f8a80" strokeWidth={2} strokeDasharray="3 3" />
              )}
              {hgt > 0 && (
                <path
                  d={`M${x},${H - pad.b} V${top + Math.min(4, hgt)} Q${x},${top} ${x + Math.min(4, bw / 2)},${top} H${x + bw - Math.min(4, bw / 2)} Q${x + bw},${top} ${x + bw},${top + Math.min(4, hgt)} V${H - pad.b} Z`}
                  fill={hover === i ? "#e6c977" : "#c9a24a"}
                />
              )}
              <text x={x + bw / 2} y={H - pad.b + 16} textAnchor="middle" fontSize="10" fill="#8f8a80">{fmt(d.date)}</text>
            </g>
          );
        })}
      </svg>
      <p className="mt-1 text-xs text-cendre">Barres : couverts réservés. Pointillés : capacité du jour.</p>
      {h && (
        <div className="pointer-events-none absolute right-2 top-0 border border-anthracite-line bg-noir px-3 py-2 text-sm">
          <p className="text-creme">{fmt(h.date)}</p>
          <p className="text-creme-dim">{h.covers} couverts{h.capacity ? ` / ${h.capacity} places` : ", fermé"}</p>
        </div>
      )}
      <table className="sr-only">
        <caption>Couverts réservés par jour</caption>
        <thead><tr><th>Jour</th><th>Couverts</th><th>Capacité</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.date}><td>{fmt(d.date)}</td><td>{d.covers}</td><td>{d.capacity}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
