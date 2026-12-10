import { beforeEach, describe, expect, it } from 'vitest';
import { bboxAround, lonLatToMercator, mercatorToLonLat, pointInGeometry } from '../geo';
import { bulletinAt, plain, TREELINE_M } from '../slf';
import { outingText, toReport, type Outing } from '../c2c';
import { validate } from '../read';
import { allow, PER_DAY, PER_IP, resetGuard } from '../guard';

const square = (x0: number, y0: number, s: number) => [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s], [x0, y0]];

describe('geometry', () => {
  it('converts Camptocamp points to longitude and latitude and back', () => {
    const [lon, lat] = mercatorToLonLat([798916.274372, 5762678.840693]);
    expect(lon).toBeCloseTo(7.1768, 3);
    expect(lat).toBeCloseTo(45.8896, 3);
    const [x, y] = lonLatToMercator([lon, lat]);
    expect(x).toBeCloseTo(798916.27, 1);
    expect(y).toBeCloseTo(5762678.84, 1);
  });
  it('finds a point inside a polygon, but not inside its hole', () => {
    const g = { type: 'Polygon' as const, coordinates: [square(0, 0, 10), square(4, 4, 2)] };
    expect(pointInGeometry([1, 1], g)).toBe(true);
    expect(pointInGeometry([5, 5], g)).toBe(false);
    expect(pointInGeometry([11, 1], g)).toBe(false);
    expect(pointInGeometry([5, 5], { type: 'MultiPolygon', coordinates: [[square(0, 0, 1)], [square(4, 4, 2)]] })).toBe(true);
  });
  it('grows a box by a margin in metres', () => {
    const [w, s, e, n] = bboxAround([[7, 46], [7.01, 46.01]], 1000);
    expect(n - 46.01).toBeCloseTo(1000 / 111320, 6);
    expect(7 - w).toBeGreaterThan(1000 / 111320); // a degree of longitude is shorter than one of latitude
    expect(e).toBeGreaterThan(7.01);
    expect(s).toBeLessThan(46);
  });
});

describe('SLF bulletin', () => {
  const feature = (props: object, sq = square(7, 45.8, 0.3)) => ({ geometry: { type: 'Polygon' as const, coordinates: [sq] }, properties: { regions: [{ regionID: 'CH-4224', name: "Val d'Entremont" }], ...props } });
  const rated = feature({
    bulletinID: 'b1', publicationTime: '2026-12-10T07:00:00Z', validTime: { endTime: '2026-12-10T16:00:00Z' },
    dangerRatings: [{ mainValue: 'considerable', elevation: { lowerBound: 'treeline' } }],
    avalancheProblems: [{ problemType: 'new_snow', aspects: ['N'], elevation: { lowerBound: '1800' }, comment: 'Wind slabs<br/> form &amp; grow.' }],
  });
  it('returns the bulletin of the region holding the point, in metres and plain text', () => {
    const r = bulletinAt({ features: [rated] }, [7.1, 45.9], new Date('2026-12-10T12:00:00Z'));
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.region).toBe("Val d'Entremont");
    expect(r.bulletin.dangerRatings[0].elevation?.lowerBound).toBe(String(TREELINE_M));
    expect(r.bulletin.avalancheProblems[0].comment).toBe('Wind slabs form & grow.');
    expect(r.source.license).toBe('CC BY 4.0');
  });
  it('says when a point is outside every region, or the region has no rating', () => {
    expect(bulletinAt({ features: [rated] }, [6.5, 45.6]).status).toBe('outside');
    expect(bulletinAt({ features: [feature({})] }, [7.1, 45.9]).status).toBe('no-rating');
    const bare = { ...feature({}), properties: {} } as never;
    expect(bulletinAt({ features: [bare] }, [7.1, 45.9]).status).toBe('no-rating');
  });
  it('never hands out an expired bulletin as today’s', () => {
    expect(bulletinAt({ features: [rated] }, [7.1, 45.9], new Date('2026-12-10T12:00:00Z')).status).toBe('ok');
    const late = bulletinAt({ features: [rated] }, [7.1, 45.9], new Date('2026-12-10T17:00:00Z'));
    expect(late.status).toBe('expired');
  });
  it('strips markup without eating the words', () => {
    expect(plain('<p>Fresh <b>snow</b>&nbsp;above 2000 m.</p>')).toBe('Fresh snow above 2000 m.');
  });
});

describe('Camptocamp outing', () => {
  const outing: Outing = {
    document_id: 1972580, date_start: '2026-12-07', activities: ['skitouring'], elevation_max: 2796, avalanche_signs: ['no'],
    geometry: { geom: JSON.stringify({ type: 'Point', coordinates: [798916.27, 5762678.84] }) },
    author: { name: 'Lea' }, license: { id: 'CC-BY-NC-ND-3.0', url: 'https://creativecommons.org/licenses/by-nc-nd/3.0/' },
    locales: [{ lang: 'fr', title: 'Par le Val d’Arpette', title_prefix: 'Col des Ecandies', conditions: 'Neige carton au-dessus de 2600 m.', avalanches: 'Petite plaque vue.', weather: null }],
  };
  it('becomes a report with its own words, link, licence and date', () => {
    const r = toReport(outing)!;
    expect(r.title).toBe('Col des Ecandies : Par le Val d’Arpette');
    expect(r.conditions).toBe('Col des Ecandies : Par le Val d’Arpette\n\nNeige carton au-dessus de 2600 m.\n\nPetite plaque vue.');
    expect(r.url).toBe('https://www.camptocamp.org/outings/1972580/fr');
    expect(r.date).toBe('2026-12-07');
    expect(r.created).toBe('2026-12-07T12:00:00+01:00');
    expect(r.authorSigns).toEqual([]);
    expect(r.point[0]).toBeCloseTo(7.1768, 3);
  });
  it('keeps the warning signs the author ticked, in words', () => {
    expect(toReport({ ...outing, avalanche_signs: ['recent_avalanche', 'danger_sign'] })!.authorSigns).toEqual(['recent avalanche', 'warning signs']);
  });
  it('skips an outing without a place or text', () => {
    expect(toReport({ ...outing, geometry: null })).toBeNull();
    expect(outingText({ ...outing, locales: [] })).toBe('');
  });
  it('caps the text sent to the model', () => {
    expect(outingText({ ...outing, locales: [{ lang: 'fr', conditions: 'x'.repeat(10_000) }] }).length).toBe(2500);
  });
});

describe('validating what the model returned', () => {
  it('keeps known labels and drops the rest', () => {
    const r = validate({ signals: ['whumpf', 'cornice', 'whumpf'], elevation_m: 2400, aspects: ['N', 'up'], note: 'Collapse sounds near 2,400 m.' }, 1)!;
    expect(r.signals).toEqual(['whumpf']);
    expect(r.aspects).toEqual(['N']);
    expect(r.elevation_m).toBe(2400);
  });
  it('drops an impossible height and shortens a long note', () => {
    const r = validate({ signals: [], elevation_m: 24000, aspects: [], note: 'word '.repeat(60) }, 1)!;
    expect(r.elevation_m).toBeNull();
    expect(r.note.split(' ').length).toBe(30);
  });
  it('rejects a reading of the wrong shape', () => {
    expect(validate(null, 1)).toBeNull();
    expect(validate({ signals: 'whumpf', aspects: [], note: 'x' }, 1)).toBeNull();
    expect(validate({ signals: [], aspects: [], note: '' }, 1)).toBeNull();
  });
});

describe('spending guard', () => {
  beforeEach(resetGuard);
  it('limits one address, then lets it through after the window', () => {
    const t = Date.parse('2026-12-10T10:00:00Z');
    for (let i = 0; i < PER_IP; i++) expect(allow('1.2.3.4', t).ok).toBe(true);
    expect(allow('1.2.3.4', t).ok).toBe(false);
    expect(allow('5.6.7.8', t).ok).toBe(true);
    expect(allow('1.2.3.4', t + 11 * 60_000).ok).toBe(true);
  });
  it('stops at the daily budget and starts again the next day', () => {
    const t = Date.parse('2026-12-10T10:00:00Z');
    for (let i = 0; i < PER_DAY; i++) allow(`10.0.${Math.floor(i / 200)}.${i % 200}`, t);
    expect(allow('9.9.9.9', t).ok).toBe(false);
    expect(allow('9.9.9.9', t + 24 * 3600_000).ok).toBe(true);
  });
});

describe('the read endpoint', () => {
  it('accepts only ?id=<number>, so the CDN cache can’t be bypassed', async () => {
    const { GET } = await import('../../read');
    for (const q of ['', '?id=abc', '?id=-3', '?id=1972923&_=42', '?id=1&id=2x']) {
      expect((await GET(new Request(`http://x/api/read${q}`))).status, q).toBe(400);
    }
  });
});
