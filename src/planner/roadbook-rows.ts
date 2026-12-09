// The roadbook: the 25 m profile cut into rows a person can read, km by km.
// Rows break where a flagged or steep stretch starts and ends, and every ~250 m in between.
// Presentation only: what is flagged comes from the rules engine, never from here.
import { toAspect8, type Aspect8, type ProfilePoint } from '../lib/terrain-math';
import { RULES, type Evaluation } from '../lib/rules';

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
  /** Which of the rule's three conditions one sample in this row meets together (the best sample). */
  met: Met;
}

/** The rule's conditions, as the rules engine reads them: steep enough, and an aspect and a height one problem names. */
export interface Met { steep: boolean; aspect: boolean; height: boolean }
/** An avalanche problem from the bulletin, reduced to what the rule compares. */
export interface Named { aspects?: string[]; above?: number; below?: number }

const count = (m: Met) => +m.steep + +m.aspect + +m.height;

/** The conditions one sample meets against one problem. Same comparisons as rules.ts, shown, never decided here. */
function conditions(p: ProfilePoint, problems: Named[]): Met {
  const steep = p.slope >= RULES.slopeMin;
  if (!problems.length) return { steep, aspect: false, height: false };
  let best: Met = { steep, aspect: false, height: false };
  for (const pr of problems) {
    const m = {
      steep,
      aspect: !pr.aspects || pr.aspects.includes(toAspect8(p.aspect)),  // as rules.ts: an empty list names no aspect
      height: (pr.above == null || p.elev >= pr.above) && (pr.below == null || p.elev < pr.below),
    };
    if (count(m) > count(best)) best = m;
  }
  return best;
}

export const ROW_LENGTH = 250;

interface Span { from: number; to: number; kind: RowKind; flagId?: string }

export function buildRoadbook(profile: ProfilePoint[], ev: Evaluation | null | undefined, problems: Named[] = []): RoadbookRow[] {
  if (profile.length < 2) return [];
  const spans: Span[] = [
    ...(ev?.flags ?? []).map((f) => ({ from: f.from, to: f.to, kind: 'flag' as const, flagId: f.id })),
    ...(ev?.noted ?? []).map((n) => ({ from: n.from, to: n.to, kind: 'steep' as const })),
  ].sort((a, b) => a.from - b.from);

  // Half-open: the sample where a stretch ends starts the next row, so it must not match the stretch again.
  const spanAt = (d: number) => spans.find((s) => d >= s.from && d < s.to);
  const inSpan = (d: number) => spans.some((s) => d >= s.from && d <= s.to);
  const rows: RoadbookRow[] = [];
  let i = 0;
  while (i < profile.length - 1) {
    const start = profile[i];
    // When one stretch ends a single step before the next begins, that step joins the next stretch's row:
    // a 25 m row between two stretches would only repeat their boundary samples.
    const span = spanAt(start.d) ?? spans.find((s) => s.from === profile[i + 1].d && inSpan(start.d));
    let j = i + 1;
    if (span) {
      // The whole flagged or steep stretch is one row.
      while (j < profile.length - 1 && profile[j].d < span.to) j++;
    } else {
      // A plain row runs ~250 m, or until the next stretch begins.
      while (j < profile.length - 1 && profile[j].d - start.d < ROW_LENGTH && !spanAt(profile[j].d)) j++;
    }
    const pts = profile.slice(i, j + 1);
    // A row's numbers come from its own samples: a stretch's row from the stretch, a plain row from the
    // samples outside every stretch, so a boundary sample never lends its slope to the row next to it.
    const own = span ? pts.filter((p) => p.d >= span.from && p.d <= span.to) : pts.filter((p) => !inSpan(p.d));
    const body = own.length ? own : pts;
    const steepest = body.reduce((a, b) => (b.slope > a.slope ? b : a));
    const elevs = pts.map((p) => p.elev);
    // A row made only of boundary samples has none of its own, so it meets no condition of its own.
    const met = own.length ? own.map((p) => conditions(p, problems)).reduce((a, b) => (count(b) > count(a) ? b : a)) : { steep: false, aspect: false, height: false };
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
      met,
    });
    i = j;
  }
  return rows;
}

/** The row that holds a distance along the route, for the profile cursor. */
export const rowAt = (rows: RoadbookRow[], d: number) => rows.find((r) => d >= r.from && d <= r.to) ?? null;
