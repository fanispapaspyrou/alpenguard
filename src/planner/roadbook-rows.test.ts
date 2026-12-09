import { describe, expect, it } from 'vitest';
import { buildRoadbook, rowAt, ROW_LENGTH } from './roadbook-rows';
import { evaluate, type Bulletin, type Report } from '../lib/rules';
import type { ProfilePoint } from '../lib/terrain-math';
import profiles from '../data/profile.cache.json';
import bulletinDoc from '../data/bulletin.caaml.json';
import reportsDoc from '../data/reports.json';
import ai from '../data/ai-cache.json';

const profile = profiles.route as ProfilePoint[];
const ev = evaluate(profile, bulletinDoc.bulletins[0] as Bulletin, reportsDoc.documents as unknown as Report[], ai.reports, '2026-02-20T21:00:00+01:00');

describe('roadbook', () => {
  const rows = buildRoadbook(profile, ev);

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

  it('gives every steep-but-not-flagged stretch its own row', () => {
    for (const n of ev.noted) expect(rows.some((r) => r.kind === 'steep' && r.from === n.from && r.to === n.to)).toBe(true);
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
});
