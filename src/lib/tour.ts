// Small pieces shared by the landing page's demo and the route planner.
import type { Evaluation } from './rules';

export interface RouteIn { name: string; coords: number[][]; sample: boolean; eles?: (number | null)[] }
export type TourState = 'idle' | 'active' | 'sent' | 'closed';

/** Test contacts. In AlpenGuard these are the people the user chose. */
export const CONTACTS = [{ name: 'Eleni', relation: 'sister' }, { name: 'Kostas', relation: 'club friend' }];

export const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

const DIRS: Record<string, string> = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' };
export const dirName = (a: string) => DIRS[a] ?? a;
export const listOf = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

const km = (m: number) => (m / 1000).toFixed(2);

/** The route as GPX, with a waypoint on every flagged and every steep stretch, for a watch or phone. */
export function buildGpx(route: RouteIn, ev: Evaluation) {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const wpt = [
    ...ev.flags.map((f) => `  <wpt lat="${f.center[1]}" lon="${f.center[0]}"><name>FLAG km ${km(f.from)}</name><desc>${esc(`Up to ${Math.round(f.maxSlope)} deg, ${f.aspect}. Bulletin danger ${f.bulletin.danger}, ${f.bulletin.problem}. ${f.agree}/3 signals.`)}</desc></wpt>`),
    ...ev.noted.map((n) => `  <wpt lat="${n.coords[0][1]}" lon="${n.coords[0][0]}"><name>STEEP km ${km(n.from)}</name><desc>Up to ${Math.round(n.maxSlope)} deg, ${n.aspect}. Not named in the bulletin.</desc></wpt>`),
  ].join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="AlpenGuard demo" xmlns="http://www.topografix.com/GPX/1/1">\n${wpt}\n  <trk><name>${esc(route.name)}</name><trkseg>\n${route.coords.map((c) => `    <trkpt lat="${c[1]}" lon="${c[0]}"/>`).join('\n')}\n  </trkseg></trk>\n</gpx>\n`;
}

export function downloadGpx(route: RouteIn, ev: Evaluation) {
  const url = URL.createObjectURL(new Blob([buildGpx(route, ev)], { type: 'application/gpx+xml' }));
  const a = document.createElement('a'); a.href = url; a.download = `${route.name.replace(/\W+/g, '-').toLowerCase()}-alpenguard.gpx`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
