import { describe, expect, it } from 'vitest';
import { buildRoadbook, rowAt, ROW_LENGTH, type Named } from './roadbook-rows';
import { evaluate, type Bulletin, type Report } from '../lib/rules';
import { toAspect8, type ProfilePoint } from '../lib/terrain-math';
import profiles from '../data/profile.cache.json';
import bulletinDoc from '../data/bulletin.caaml.json';
import reportsDoc from '../data/reports.json';
import ai from '../data/ai-cache.json';

const profile = profiles.route as ProfilePoint[];
const bulletin = bulletinDoc.bulletins[0] as Bulletin;
const problems: Named[] = bulletin.avalancheProblems.map((p) => ({ aspects: p.aspects, above: p.elevation?.lowerBound ? +p.elevation.lowerBound : undefined, below: p.elevation?.upperBound ? +p.elevation.upperBound : undefined }));
const ev = evaluate(profile, bulletinDoc.bulletins[0] as Bulletin, reportsDoc.documents as unknown as Report[], ai.reports, '2026-02-20T21:00:00+01:00');

describe('roadbook', () => {
  const rows = buildRoadbook(profile, ev, problems);

  it('covers the whole route without gaps or overlaps', () => {
    expect(rows[0].from).toBe(0);
    expect(rows.at(-1)!.to).toBe(profile.at(-1)!.d);
    rows.slice(1).forEach((r, i) => expect(r.from).toBe(rows[i].to));
  });

  it('gives every flagged stretch exactly one row, with the rules engine’s numbers', () => {
    for (const f of ev.flags) {
      const own = rows.filter((r) => r.flagId === f.id);
      expect(own).toHaveLength(1);
      expect(own[0]).toMatchObject({ kind: 'flag', from: f.from, to: f.to });
      expect(own[0].maxSlope).toBeCloseTo(f.maxSlope, 5);
    }
  });

  it('gives every steep-but-not-flagged stretch its own row, starting at most one step early', () => {
    for (const n of ev.noted) expect(rows.some((r) => r.kind === 'steep' && n.from - r.from <= 25 && r.from <= n.from && r.to === n.to)).toBe(true);
  });

  it('keeps plain rows to about 250 m and never lets them claim a stretch’s slope', () => {
    for (const r of rows.filter((x) => x.kind === 'plain')) expect(r.to - r.from).toBeLessThanOrEqual(ROW_LENGTH + 25);
    // The row that ends where the flagged stretch starts reports its own slope, not the flag's.
    const f = ev.flags[0];
    const before = rows.find((r) => r.to === f.from)!;
    expect(before.kind).toBe('plain');
    expect(before.maxSlope).toBeLessThan(f.maxSlope);
  });

  it('before a check, it is all plain rows', () => {
    const plain = buildRoadbook(profile, null);
    expect(plain.every((r) => r.kind === 'plain')).toBe(true);
    expect(plain.at(-1)!.to).toBe(profile.at(-1)!.d);
  });

  it('finds the row under a distance', () => {
    const f = ev.flags[0];
    expect(rowAt(rows, (f.from + f.to) / 2)?.flagId).toBe(f.id);
    expect(rowAt(rows, -5)).toBeNull();
  });

  it('handles a route too short to read', () => {
    expect(buildRoadbook(profile.slice(0, 1), ev)).toEqual([]);
  });

  it('marks a flagged row as meeting all three conditions, and a steep-only row as not', () => {
    for (const r of rows.filter((x) => x.kind === 'flag')) expect(r.met).toEqual({ steep: true, aspect: true, height: true });
    for (const r of rows.filter((x) => x.kind === 'steep')) {
      expect(r.met.steep).toBe(true);
      expect(r.met.aspect && r.met.height).toBe(false);
    }
  });

  it('never shows all three conditions on a row the rules did not flag, unless the stretch was too short to flag', () => {
    const all = (p: ProfilePoint) => p.slope >= 30 && ['NW', 'N', 'NE'].includes(toAspect8(p.aspect)) && p.elev >= 2200;
    const inFlag = (p: ProfilePoint) => ev.flags.some((f) => p.d >= f.from && p.d <= f.to);
    const odd = rows.filter((x) => x.kind !== 'flag' && x.met.steep && x.met.aspect && x.met.height);
    for (const r of odd) {
      // One sample can meet all three; a flag needs at least two. Samples of a neighbouring flag don't count.
      expect(profile.filter((p) => p.d >= r.from && p.d <= r.to && all(p) && !inFlag(p)).length).toBeLessThan(2);
    }
  });

  it('without a bulletin only the slope condition can be met', () => {
    const bare = buildRoadbook(profile, ev, []);
    expect(bare.every((r) => !r.met.aspect && !r.met.height)).toBe(true);
    expect(bare.some((r) => r.met.steep)).toBe(true);
  });

  it('an empty aspect list names no aspect, as in the rules engine', () => {
    const none = buildRoadbook(profile, ev, [{ aspects: [], above: 2200 }]);
    expect(none.every((r) => !r.met.aspect)).toBe(true);
  });
});
