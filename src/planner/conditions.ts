// What a check holds the route against: the bulletin, the climbers' reports, what the AI read in them, and the clock.
// Live: today's Swiss bulletin, this week's Camptocamp outings, read by Claude through the server in api/.
// Replay: the February test data the landing page also uses, read with saved model answers.
import { AI, BULLETIN, DEMO_NOW, REPORTS } from '../lib/data';
import type { Bulletin, Interpretation, Report } from '../lib/rules';
import { haversine } from '../lib/terrain-math';
import type { BulletinResponse, LiveReport, ReadResponse, ReportsResponse, SourceInfo } from '../lib/live-types';

export type Mode = 'live' | 'replay';

export type BulletinState =
  | { status: 'ok'; bulletin: Bulletin; region: string; source?: SourceInfo }
  | { status: 'no-rating'; region: string; source: SourceInfo }
  | { status: 'expired'; region: string; validUntil: string; source: SourceInfo }
  | { status: 'outside'; source?: SourceInfo }
  | { status: 'error'; message: string };

export type ReportsState =
  | { status: 'ok'; reports: Report[]; total: number; days?: number; source?: SourceInfo }
  | { status: 'error'; message: string };

export interface Reads { done: number; ok: number; failed: string[]; model?: string }

export interface Conditions {
  mode: Mode;
  now: string;
  bulletin: BulletinState;
  reports: ReportsState;
  ai: Record<string, Interpretation>;
  reads: Reads;
}

/** No bulletin covers the route: the rules still find the steep ground, and say they can't check aspect and height. */
export const NO_BULLETIN: Bulletin = { bulletinID: 'none', publicationTime: new Date(0).toISOString(), regions: [], dangerRatings: [], avalancheProblems: [] };
export const bulletinOf = (s: BulletinState) => (s.status === 'ok' ? s.bulletin : NO_BULLETIN);

const REPLAY_RADIUS = 10_000;
const MARGIN_M = 2_500; // how far around the route to look for outings

/** The replay's test reports lie in the Beaufortain: for a route elsewhere, none apply. */
export function replayConditions(coords: number[][]): Conditions {
  const reports = REPORTS.filter((r) => coords.some((c, i) => i % 5 === 0 && haversine(c, r.point) < REPLAY_RADIUS));
  return {
    mode: 'replay',
    now: DEMO_NOW,
    bulletin: { status: 'ok', bulletin: BULLETIN, region: BULLETIN.regions[0]?.name ?? '' },
    reports: { status: 'ok', reports, total: reports.length },
    ai: AI.reports,
    reads: { done: reports.length, ok: reports.length, failed: [] },
  };
}

const getJson = async <T,>(url: string, signal?: AbortSignal): Promise<T> => {
  const res = await fetch(url, { signal });
  const body = await res.json().catch(() => null);
  if (!res.ok && !(body && 'status' in body)) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body as T;
};

/** A point inside the region the route crosses: its middle point is enough for a day tour. */
const middle = (coords: number[][]) => coords[Math.floor(coords.length / 2)];

export async function fetchBulletin(coords: number[][], signal?: AbortSignal): Promise<BulletinState> {
  try {
    const [lon, lat] = middle(coords);
    const r = await getJson<BulletinResponse>(`/api/bulletin?lon=${lon.toFixed(4)}&lat=${lat.toFixed(4)}`, signal);
    return r.status === 'ok' ? { status: 'ok', bulletin: r.bulletin, region: r.region, source: r.source } : r;
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    return { status: 'error', message: 'The bulletin couldn’t be loaded.' };
  }
}

function bbox(coords: number[][]) {
  const lons = coords.map((c) => c[0]), lats = coords.map((c) => c[1]);
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const dLat = MARGIN_M / 111320, dLon = MARGIN_M / (111320 * Math.cos((lat0 * Math.PI) / 180));
  return [Math.min(...lons) - dLon, Math.min(...lats) - dLat, Math.max(...lons) + dLon, Math.max(...lats) + dLat].map((v) => v.toFixed(4)).join(',');
}

export type Step = { kind: 'bulletin'; state: BulletinState } | { kind: 'reports'; state: ReportsState } | { kind: 'read'; reads: Reads; of: number };

/** Gathers the live conditions for a route, reporting each step as it lands. */
export async function liveConditions(coords: number[][], onStep: (s: Step) => void, signal?: AbortSignal, bulletinReady?: BulletinState): Promise<Conditions> {
  const bulletinP = bulletinReady ? Promise.resolve(bulletinReady) : fetchBulletin(coords, signal);
  const reportsP: Promise<ReportsState> = getJson<ReportsResponse>(`/api/reports?bbox=${bbox(coords)}`, signal)
    .then((r): ReportsState => ({ status: 'ok', reports: r.reports, total: r.total, days: r.days, source: r.source }))
    .catch((e) => { if ((e as Error).name === 'AbortError') throw e; return { status: 'error', message: 'Climbers’ reports couldn’t be loaded.' }; });
  bulletinP.then((state) => onStep({ kind: 'bulletin', state }));
  const reports = await reportsP;
  onStep({ kind: 'reports', state: reports });

  // Each report is read once by Claude on the server and cached there; here they are read in parallel.
  const list = reports.status === 'ok' ? (reports.reports as LiveReport[]) : [];
  const ai: Record<string, Interpretation> = {};
  const reads: Reads = { done: 0, ok: 0, failed: [] };
  await Promise.all(list.map(async (r) => {
    let res: ReadResponse;
    try { res = await getJson<ReadResponse>(`/api/read?id=${r.document_id}`, signal); }
    catch (e) { if ((e as Error).name === 'AbortError') throw e; res = { status: 'unavailable', reason: 'The reader couldn’t be reached.' }; }
    // The author's own ticks on the form count as warning signs too, whatever the model read.
    const ticked = r.authorSigns.map((s) => `${s} (ticked by the author)`);
    if (res.status === 'ok') {
      ai[String(r.document_id)] = { translation: res.reading.note, signals: [...res.reading.signals, ...ticked], note: true };
      reads.ok++; reads.model = res.reading.model;
    } else {
      ai[String(r.document_id)] = { translation: `Not read: ${res.reason}`, signals: ticked, note: true };
      reads.failed.push(res.reason);
    }
    reads.done++;
    onStep({ kind: 'read', reads: { ...reads, failed: [...reads.failed] }, of: list.length });
  }));

  return { mode: 'live', now: new Date().toISOString(), bulletin: await bulletinP, reports, ai, reads };
}
