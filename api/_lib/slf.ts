// The Swiss avalanche bulletin (WSL Institute for Snow and Avalanche Research SLF), CAAML v6 as GeoJSON.
// Each feature is one warning region with its own bulletin, so the region holding the route is a point-in-polygon test.
import type { Bulletin } from '../../src/lib/rules.ts';
import type { BulletinResponse, SourceInfo } from '../../src/lib/live-types.ts';
import { pointInGeometry, type Geometry } from './geo.js';

export const SLF_URL = 'https://aws.slf.ch/api/bulletin/caaml/en/geojson';
const TTL_MS = 10 * 60 * 1000;
/** Bulletins sometimes bound a band by the tree line rather than a height. The rules need metres. */
export const TREELINE_M = 2000;

interface Feature { geometry: Geometry; properties: Partial<Bulletin> & { regions?: { regionID: string; name: string }[]; validTime?: { startTime?: string; endTime?: string }; nextUpdate?: string } }
interface Collection { features: Feature[] }

let cache: { at: number; data: Collection } | null = null;

export async function loadSlf(fetchImpl: typeof fetch = fetch): Promise<Collection> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const res = await fetchImpl(SLF_URL, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`SLF bulletin: HTTP ${res.status}`);
  const data = (await res.json()) as Collection;
  if (!Array.isArray(data?.features)) throw new Error('SLF bulletin: unexpected format');
  cache = { at: Date.now(), data };
  return data;
}

const source = (): SourceInfo => ({
  name: 'SLF avalanche bulletin',
  url: 'https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  fetchedAt: new Date().toISOString(),
});

type Band = { lowerBound?: string; upperBound?: string } | undefined;
/** Turn "treeline" into metres, so a bound is always a number the rules can compare. */
const metres = (e: Band): Band => {
  if (!e) return e;
  const fix = (v?: string) => (v == null ? v : /^\d+$/.test(v) ? v : v === 'treeline' ? String(TREELINE_M) : undefined);
  return { lowerBound: fix(e.lowerBound), upperBound: fix(e.upperBound) };
};

/** Bulletin texts carry a little HTML (line breaks, emphasis): the page shows plain text. */
export const plain = (s?: string) => s
  ?.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim();

/** The bulletin for the region that holds a point. */
export function bulletinAt(data: Collection, point: [number, number], now = new Date()): BulletinResponse {
  const f = data.features.find((x) => x.geometry && pointInGeometry(point, x.geometry));
  if (!f) return { status: 'outside', source: source() };
  const p = f.properties;
  const regions = p.regions ?? [];
  const region = regions[0]?.name ?? '';
  if (!p.dangerRatings?.length || !p.bulletinID || !p.publicationTime) return { status: 'no-rating', region, source: source() };
  // An expired bulletin must not be checked against as if it were today's.
  const end = p.validTime?.endTime ? Date.parse(p.validTime.endTime) : NaN;
  if (Number.isFinite(end) && end < now.getTime()) return { status: 'expired', region, validUntil: p.validTime!.endTime!, source: source() };
  const bulletin: Bulletin = {
    bulletinID: p.bulletinID,
    publicationTime: p.publicationTime,
    regions: regions.map((r) => ({ name: r.name })),
    dangerRatings: p.dangerRatings.map((r) => ({ mainValue: r.mainValue, aspects: r.aspects, elevation: metres(r.elevation) })),
    avalancheProblems: (p.avalancheProblems ?? []).map((a) => ({ problemType: a.problemType, aspects: a.aspects, comment: plain(a.comment), elevation: metres(a.elevation) })),
  };
  return { status: 'ok', bulletin, region, validUntil: p.validTime?.endTime, nextUpdate: p.nextUpdate, source: source() };
}
