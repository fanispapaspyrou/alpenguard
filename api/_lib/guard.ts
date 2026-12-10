// Spending guards without an extra service. Counters live in the function instance's memory, so they reset
// when Vercel starts a new instance: a soft limit. The CDN cache (one reading per outing a week) does most of the
// work, and the hard ceiling is the monthly spend limit set in the Claude Console.

const WINDOW_MS = 10 * 60 * 1000;
export const PER_IP = 40;          // model calls per address per 10 minutes
export const PER_DAY = 400;        // model calls per instance per day (about $0.40 with Haiku)

const hits = new Map<string, number[]>();
let day = '';
let today = 0;

/** On Vercel the platform sets x-real-ip itself, so a client can't choose its bucket. Elsewhere this header is spoofable. */
export function clientIp(req: Request) {
  return req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
}

/** Records a model call if it is allowed; returns why not otherwise. */
export function allow(ip: string, now = Date.now()): { ok: true } | { ok: false; reason: string } {
  const d = new Date(now).toISOString().slice(0, 10);
  if (d !== day) { day = d; today = 0; }
  if (today >= PER_DAY) return { ok: false, reason: 'The daily reading budget is used up. Try again tomorrow.' };
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_IP) return { ok: false, reason: 'Too many readings from this address. Try again in a few minutes.' };
  recent.push(now);
  hits.set(ip, recent);
  today++;
  if (hits.size > 5000) hits.clear();
  return { ok: true };
}

/** For tests. */
export function resetGuard() { hits.clear(); day = ''; today = 0; }
