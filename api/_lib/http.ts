// JSON responses with explicit caching. s-maxage is for Vercel's CDN; browsers keep nothing (max-age=0).
export function json(body: unknown, init: { status?: number; cdnSeconds?: number } = {}) {
  const { status = 200, cdnSeconds = 0 } = init;
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cdnSeconds ? `public, max-age=0, s-maxage=${cdnSeconds}, stale-while-revalidate=${Math.min(cdnSeconds, 3600)}` : 'no-store',
    },
  });
}

export const num = (v: string | null) => (v != null && v.trim() !== '' && Number.isFinite(+v) ? +v : null);
