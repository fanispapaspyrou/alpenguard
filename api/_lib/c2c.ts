// Recent ski-touring outings from Camptocamp (camptocamp.org), the community site climbers post their reports to.
// Outing texts are CC BY-NC-ND 3.0: shown verbatim with author and link, never translated or edited on the page.
import type { LiveReport, SourceInfo } from '../../src/lib/live-types.ts';
import { lonLatToMercator, mercatorToLonLat } from './geo.js';

const API = 'https://api.camptocamp.org';
export const REPORT_DAYS = 2;          // how far back to look: today and the two days before
/** The rules use reports up to 48 h old (src/lib/rules.ts RULES.reportMaxAge). Older ones would cost a reading for nothing. */
export const MAX_AGE_H = 48;
export const MAX_REPORTS = 8;          // outings read per check, newest first
const TEXT_LIMIT = 2500;               // characters of report text sent to the model

interface Locale { lang: string; title?: string; title_prefix?: string; conditions?: string | null; avalanches?: string | null; weather?: string | null; summary?: string | null }
export interface Outing {
  document_id: number;
  date_start: string;
  date_end?: string;
  elevation_max?: number | null;
  activities?: string[];
  avalanche_signs?: string[] | null;
  geometry?: { geom?: string | null } | null;
  locales: Locale[];
  author?: { name?: string };
  license?: { id: string; url: string };
}

const SIGN_NAMES: Record<string, string> = {
  danger_sign: 'warning signs',
  recent_avalanche: 'recent avalanche',
  natural_avalanche: 'natural avalanche',
  accidental_avalanche: 'skier-triggered avalanche',
};

/** Dates as Camptocamp writes them, in the Alps' own time zone. */
export const isoDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(d);

export function source(): SourceInfo {
  return { name: 'Camptocamp outings', url: 'https://www.camptocamp.org/outings', license: 'CC BY-NC-ND 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-nd/3.0/', fetchedAt: new Date().toISOString() };
}

const get = async <T>(path: string, fetchImpl: typeof fetch): Promise<T> => {
  const res = await fetchImpl(API + path, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`Camptocamp ${path.split('?')[0]}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
};

/** The outing's own words, as one block of text: title, conditions, avalanches seen, weather. */
export function outingText(o: Outing): string {
  const l = o.locales[0];
  if (!l) return '';
  const title = [l.title_prefix, l.title].filter(Boolean).join(' : ');
  return [title, l.conditions, l.avalanches, l.weather].filter((s) => s && s.trim()).join('\n\n').slice(0, TEXT_LIMIT);
}

export function toReport(o: Outing): LiveReport | null {
  const l = o.locales[0];
  const geom = o.geometry?.geom ? (JSON.parse(o.geometry.geom) as { coordinates: [number, number] }) : null;
  if (!l || !geom) return null;
  const day = o.date_end || o.date_start;
  return {
    document_id: o.document_id,
    lang: l.lang,
    author: o.author?.name ?? 'Camptocamp member',
    // Outings carry a day, not a time: midday is the honest middle of it.
    created: `${day}T12:00:00+01:00`,
    date: day,
    title: [l.title_prefix, l.title].filter(Boolean).join(' : '),
    conditions: outingText(o),
    point: mercatorToLonLat(geom.coordinates),
    elevation_max: o.elevation_max ?? 0,
    url: `https://www.camptocamp.org/outings/${o.document_id}/${l.lang}`,
    license: o.license?.id ?? 'CC-BY-NC-ND-3.0',
    licenseUrl: o.license?.url ?? 'https://creativecommons.org/licenses/by-nc-nd/3.0/',
    authorSigns: (o.avalanche_signs ?? []).filter((s) => s !== 'no').map((s) => SIGN_NAMES[s] ?? s.replace(/_/g, ' ')),
  };
}

/** Ski-touring outings in a box over the last few days, newest first, with their full text. */
export async function recentOutings(bbox: [number, number, number, number], now: Date, fetchImpl: typeof fetch = fetch) {
  const [x1, y1] = lonLatToMercator([bbox[0], bbox[1]]);
  const [x2, y2] = lonLatToMercator([bbox[2], bbox[3]]);
  const from = isoDay(new Date(now.getTime() - REPORT_DAYS * 864e5));
  const q = `bbox=${Math.round(x1)},${Math.round(y1)},${Math.round(x2)},${Math.round(y2)}&act=skitouring&date=${from},${isoDay(now)}&limit=30`;
  const list = await get<{ total: number; documents: Outing[] }>(`/outings?${q}`, fetchImpl);
  const newest = [...list.documents].filter((o) => (now.getTime() - Date.parse(`${o.date_end || o.date_start}T12:00:00+01:00`)) / 36e5 <= MAX_AGE_H).sort((a, b) => (b.date_end || b.date_start).localeCompare(a.date_end || a.date_start)).slice(0, MAX_REPORTS);
  // The list holds titles only: fetch each outing for its conditions text.
  const full = await Promise.all(newest.map((o) => get<Outing>(`/outings/${o.document_id}`, fetchImpl).catch(() => null)));
  const young = (r: LiveReport) => (now.getTime() - Date.parse(r.created)) / 36e5 <= MAX_AGE_H;
  const reports = full.flatMap((o) => (o ? [toReport(o)] : [])).filter((r): r is LiveReport => !!r && !!r.conditions && young(r));
  return { reports, total: list.total, days: REPORT_DAYS };
}

/**
 * One outing, for the reader: only ski tours from the last few days, the ones a check can use. That keeps the set
 * of readable ids small (a few hundred across the Alps), so the endpoint can't be used to read the whole archive.
 */
export async function outingForReading(id: number, now: Date, fetchImpl: typeof fetch = fetch): Promise<Outing | null> {
  const res = await fetchImpl(`${API}/outings/${id}`, { headers: { accept: 'application/json' } });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Camptocamp outing: HTTP ${res.status}`);
  const o = (await res.json()) as Outing;
  const day = o.date_end || o.date_start;
  const oldest = isoDay(new Date(now.getTime() - (REPORT_DAYS + 1) * 864e5));
  if (!o.activities?.includes('skitouring') || !day || day < oldest) return null;
  return o;
}
