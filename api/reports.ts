// GET /api/reports?bbox=west,south,east,north → recent ski-touring outings in that box, with their text.
import { recentOutings, source } from './_lib/c2c.js';
import { json } from './_lib/http.js';
import type { ReportsResponse } from '../src/lib/live-types.ts';

const MAX_SPAN = 0.4; // degrees: about a 30 km box, more than any day tour needs

export async function GET(request: Request) {
  const b = (new URL(request.url).searchParams.get('bbox') ?? '').split(',').map(Number);
  if (b.length !== 4 || b.some((v) => !Number.isFinite(v)) || b[2] <= b[0] || b[3] <= b[1]) return json({ error: 'bbox=west,south,east,north is required' }, { status: 400 });
  if (b[2] - b[0] > MAX_SPAN || b[3] - b[1] > MAX_SPAN) return json({ error: 'That area is too large for one route.' }, { status: 400 });
  try {
    const r = await recentOutings(b as [number, number, number, number], new Date());
    const body: ReportsResponse = { ...r, source: source() };
    return json(body, { cdnSeconds: 600 });
  } catch (e) {
    return json({ error: (e as Error).message }, { status: 502 });
  }
}
