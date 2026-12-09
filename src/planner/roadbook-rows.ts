// The roadbook: the 25 m profile cut into rows a person can read, km by km.
// Rows break where a flagged or steep stretch starts and ends, and every ~250 m in between.
// Presentation only: what is flagged comes from the rules engine, never from here.
import { toAspect8, type Aspect8, type ProfilePoint } from '../lib/terrain-math';
import type { Evaluation } from '../lib/rules';

export type RowKind = 'flag' | 'steep' | 'plain';
export interface RoadbookRow {
  key: string;
  kind: RowKind;
  flagId?: string;
  from: number; to: number;           // metres along the route
  elevFrom: number; elevTo: number;   // first and last sample
  elevMin: number; elevMax: number;
  maxSlope: number;
  aspect: Aspect8;                    // the direction the steepest sample faces
  coords: [number, number][];
}

export const ROW_LENGTH = 250;

interface Span { from: number; to: number; kind: RowKind; flagId?: string }

export function buildRoadbook(profile: ProfilePoint[], ev: Evaluation | null | undefined): RoadbookRow[] {
  if (profile.length < 2) return [];
  const spans: Span[] = [
    ...(ev?.flags ?? []).map((f) => ({ from: f.from, to: f.to, kind: 'flag' as const, flagId: f.id })),
    ...(ev?.noted ?? []).map((n) => ({ from: n.from, to: n.to, kind: 'steep' as const })),
  ].sort((a, b) => a.from - b.from);

  // Half-open: the sample where a stretch ends starts the next row, so it must not match the stretch again.
  const spanAt = (d: number) => spans.find((s) => d >= s.from && d < s.to);
  const rows: RoadbookRow[] = [];
  let i = 0;
  while (i < profile.length - 1) {
    const start = profile[i];
    const span = spanAt(start.d);
    let j = i + 1;
    if (span) {
      // The whole flagged or steep stretch is one row.
      while (j < profile.length - 1 && profile[j].d < span.to) j++;
    } else {
      // A plain row runs ~250 m, or until the next stretch begins.
      while (j < profile.length - 1 && profile[j].d - start.d < ROW_LENGTH && !spanAt(profile[j].d)) j++;
    }
    const pts = profile.slice(i, j + 1);
    // A row whose end touches the start of a stretch must not take its steep sample into its own numbers.
    const own = span ? pts : pts.slice(0, spanAt(profile[j].d) ? -1 : undefined);
    const body = own.length ? own : pts;
    const steepest = body.reduce((a, b) => (b.slope > a.slope ? b : a));
    const elevs = pts.map((p) => p.elev);
    rows.push({
      key: `${Math.round(start.d)}-${Math.round(profile[j].d)}`,
      kind: span?.kind ?? 'plain',
      flagId: span?.flagId,
      from: start.d, to: profile[j].d,
      elevFrom: start.elev, elevTo: profile[j].elev,
      elevMin: Math.min(...elevs), elevMax: Math.max(...elevs),
      maxSlope: steepest.slope,
      aspect: toAspect8(steepest.aspect),
      coords: pts.map((p) => [p.lon, p.lat]),
    });
    i = j;
  }
  return rows;
}

/** The row that holds a distance along the route, for the profile cursor. */
export const rowAt = (rows: RoadbookRow[], d: number) => rows.find((r) => d >= r.from && d <= r.to) ?? null;
