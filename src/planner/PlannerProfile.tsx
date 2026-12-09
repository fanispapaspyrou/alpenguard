// The elevation profile under the map. It shows the roadbook row being read, and pointing at it picks a row.
import { useRef, useState } from 'react';
import type { Flag } from '../lib/rules';
import type { ProfilePoint } from '../lib/terrain-math';
import { SLOPE_BANDS } from '../lib/slope-bands';
import type { RoadbookRow } from './roadbook-rows';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');
const band = (s: number) => [...SLOPE_BANDS].reverse().find((b) => s >= b.from);

interface Props {
  profile: ProfilePoint[];
  flags: Flag[];
  active: RoadbookRow | null;
  onPoint: (d: number | null) => void;
  onPick: (d: number) => void;
}

export function PlannerProfile({ profile, flags, active, onPoint, onPick }: Props) {
  const W = 1000, H = 112, top = 14, bottom = 6;
  const dMax = profile.at(-1)!.d;
  const elevs = profile.map((p) => p.elev);
  const eMin = Math.min(...elevs), eMax = Math.max(...elevs);
  const x = (d: number) => (d / dMax) * W;
  const y = (e: number) => top + (1 - (e - eMin) / Math.max(1, eMax - eMin)) * (H - top - bottom);
  const line = profile.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.elev).toFixed(1)}`).join('');
  const step = profile[1] ? profile[1].d - profile[0].d : 25;
  const box = useRef<SVGSVGElement>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const downX = useRef<number | null>(null);

  const toD = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    return Math.min(dMax, Math.max(0, ((clientX - r.left) / r.width) * dMax));
  };
  const at = cursor == null ? null : profile.reduce((a, b) => (Math.abs(b.d - cursor) < Math.abs(a.d - cursor) ? b : a));

  return (
    <figure className="pp">
      <figcaption className="pp-axis">
        <span>Height {fmt(eMin)}–{fmt(eMax)} m</span>
        <span className="pp-read" aria-hidden={at == null}>
          {at ? <>km {(at.d / 1000).toFixed(2)} · {fmt(at.elev)} m · {Math.round(at.slope)}°</> : 'Point at the profile to read it'}
        </span>
      </figcaption>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
        aria-label={`Elevation profile, ${fmt(eMin)} to ${fmt(eMax)} m over ${(dMax / 1000).toFixed(2)} km. The roadbook lists the same stretches as rows.`}
        onPointerMove={(e) => { const d = toD(e.clientX); setCursor(d); onPoint(d); }}
        onPointerLeave={() => { setCursor(null); onPoint(null); }}
        onPointerDown={(e) => { downX.current = e.clientX; }}
        onClick={(e) => { if (downX.current == null || Math.abs(e.clientX - downX.current) < 8) onPick(toD(e.clientX)); }}>
        <path d={`${line}L${W},${H}L0,${H}Z`} className="pp-ground" />
        {profile.map((p) => {
          const b = band(p.slope);
          return b && <rect key={p.d} x={x(p.d)} y={y(p.elev)} width={x(step) + 0.6} height={H - y(p.elev)} fill={`rgb(${b.color.join(',')})`} className="pp-band" />;
        })}
        {flags.map((f) => <rect key={f.id} x={x(f.from)} y={0} width={Math.max(3, x(f.to) - x(f.from))} height={H} className="pp-flag" />)}
        {active && <rect x={x(active.from)} y={0} width={Math.max(3, x(active.to) - x(active.from))} height={H} className="pp-active" />}
        <path d={line} className="pp-line" vectorEffect="non-scaling-stroke" />
        {cursor != null && <line x1={x(cursor)} x2={x(cursor)} y1={0} y2={H} className="pp-cursor" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="pp-km" aria-hidden="true"><span>0 km</span><span>{(dMax / 1000).toFixed(1)} km</span></div>
    </figure>
  );
}
