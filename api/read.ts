// GET /api/read?id=1972923 → what Claude read in that Camptocamp outing.
// The server fetches the text itself, so the endpoint can't be used to send the model arbitrary text. Only ski tours
// from the last few days are read, each once: cached in this instance's memory and, for a week, at Vercel's CDN.
// The URL must be exactly ?id=N, so extra parameters can't bypass that cache.
import { outingForReading, outingText } from './_lib/c2c.js';
import { allow, clientIp } from './_lib/guard.js';
import { json } from './_lib/http.js';
import { readReport } from './_lib/read.js';
import type { ReadResponse, Reading } from '../src/lib/live-types.ts';

const WEEK = 7 * 24 * 3600;
const FAIL_MS = 15 * 60 * 1000;   // a failed reading is not retried for this long

const memory = new Map<number, Reading>();
const failed = new Map<number, { at: number; reason: string }>();
const inFlight = new Map<number, Promise<Response>>();

const unavailable = (reason: string, init: { status?: number; cdnSeconds?: number } = {}) =>
  json({ status: 'unavailable', reason } satisfies ReadResponse, init);

async function read(id: number, request: Request): Promise<Response> {
  // Limit before any upstream call, so the endpoint can't be used to hammer Camptocamp either.
  const gate = allow(clientIp(request));
  if (!gate.ok) return unavailable(gate.reason, { status: 429 });
  try {
    const outing = await outingForReading(id, new Date());
    if (!outing) return unavailable('Only ski-touring outings from the last few days are read.', { cdnSeconds: 3600 });
    const text = outingText(outing);
    if (!text) return unavailable('The outing has no text to read.', { cdnSeconds: 3600 });
    const r = await readReport(id, text);
    if (!r.ok) {
      failed.set(id, { at: Date.now(), reason: r.reason });
      return unavailable(r.reason, { cdnSeconds: FAIL_MS / 1000 });
    }
    memory.set(id, r.reading);
    if (memory.size > 2000) memory.delete(memory.keys().next().value!);
    return json({ status: 'ok', reading: r.reading } satisfies ReadResponse, { cdnSeconds: WEEK });
  } catch (e) {
    // Upstream errors can carry request ids and details: log them, tell the page only what it needs.
    console.error(`[api/read] ${id}:`, e);
    failed.set(id, { at: Date.now(), reason: 'The reader is unavailable right now.' });
    return unavailable('The reader is unavailable right now.', { status: 502 });
  }
}

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const id = Number(q.get('id'));
  if ([...q.keys()].some((k) => k !== 'id') || q.getAll('id').length !== 1 || !/^\d{1,9}$/.test(q.get('id') ?? '') || id <= 0) return json({ error: 'Use /api/read?id=<outing id>' }, { status: 400 });
  const hit = memory.get(id);
  if (hit) return json({ status: 'ok', reading: hit } satisfies ReadResponse, { cdnSeconds: WEEK });
  const miss = failed.get(id);
  if (miss && Date.now() - miss.at < FAIL_MS) return unavailable(miss.reason);
  if (!process.env.ANTHROPIC_API_KEY) return unavailable('The reader is not configured on this server.');
  // Ten requests for the same uncached report make one reading.
  let p = inFlight.get(id);
  if (!p) {
    p = read(id, request).finally(() => inFlight.delete(id));
    inFlight.set(id, p);
  }
  return (await p).clone();
}
