// Build-time: draw the live sample tour, Pointe de Drône (2,949 m) from Bourg-Saint-Bernard (1,927 m), Valais.
// Summit and trailhead are Camptocamp waypoints 37281 and 108837 (route 53177, CC BY-SA 3.0). The track follows the
// route description: up the Combe de Drône, under the north face, then the small combe to the foot of the west ridge.
// It is a least-cost path on the terrain model, a plausible ski line, not a surveyed GPS track.
import fs from 'node:fs';
import { elev } from './dem.mjs';
const { horn, resample } = await import('../src/lib/terrain-math.ts');

const SUMMIT = { lon: 7.15744, lat: 45.87896 }, START = { lon: 7.19613, lat: 45.90028 };
// No via points: the terrain model is too smooth near the summit to place point 2,864 m, so the least-cost line decides.
const VIA = [];
const C = { lon: (SUMMIT.lon + START.lon) / 2, lat: (SUMMIT.lat + START.lat) / 2 };
const R = 0.03, STEP = 0.0003, N = Math.round(R / STEP), W = 2 * N + 1;
const mLat = 111320, mLon = 111320 * Math.cos(C.lat * Math.PI / 180);
const E = new Float32Array(W * W), S = new Float32Array(W * W);
for (let i = 0; i < W; i++) for (let j = 0; j < W; j++) E[i * W + j] = await elev(C.lon + (j - N) * STEP, C.lat + (i - N) * STEP);
const dx = STEP * mLon, dy = STEP * mLat;
for (let i = 1; i < W - 1; i++) for (let j = 1; j < W - 1; j++) {
  const z = (a, b) => E[(i + a) * W + (j + b)];
  const gx = ((z(1, 1) + 2 * z(0, 1) + z(-1, 1)) - (z(1, -1) + 2 * z(0, -1) + z(-1, -1))) / (8 * dx);
  const gy = ((z(1, -1) + 2 * z(1, 0) + z(1, 1)) - (z(-1, -1) + 2 * z(-1, 0) + z(-1, 1))) / (8 * dy);
  S[i * W + j] = Math.atan(Math.hypot(gx, gy)) * 180 / Math.PI;
}
const idx = (p) => Math.round((p.lat - C.lat) / STEP + N) * W + Math.round((p.lon - C.lon) / STEP + N);
const ll = (k) => ({ lat: C.lat + (Math.floor(k / W) - N) * STEP, lon: C.lon + (k % W - N) * STEP });
const near = (k, p, m) => Math.hypot((ll(k).lat - p.lat) * mLat, (ll(k).lon - p.lon) * mLon) < m;

function path(from, to) {
  const src = idx(from), dst = idx(to);
  const dist = new Float64Array(W * W).fill(Infinity), prev = new Int32Array(W * W).fill(-1);
  dist[src] = 0; const heap = [[0, src]];
  const push = (x) => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  while (heap.length) {
    const [d, k] = pop(); if (d > dist[k]) continue; if (k === dst) break;
    const i = Math.floor(k / W), j = k % W;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue; const ni = i + a, nj = j + b; if (ni < 1 || nj < 1 || ni >= W - 1 || nj >= W - 1) continue;
      const nk = ni * W + nj, len = Math.hypot(a * dy, b * dx);
      // Skis up to ~40°; steeper only for the last stretch of ridge, on foot.
      if (S[nk] > 40 && !near(nk, SUMMIT, 250)) continue;
      const c = len * (1 + Math.max(0, S[nk] - 20) / 5);
      if (d + c < dist[nk]) { dist[nk] = d + c; prev[nk] = k; push([d + c, nk]); }
    }
  }
  const out = []; for (let k = dst; k !== -1; k = prev[k]) out.push(k);
  return out.reverse();
}
const stops = [START, ...VIA, SUMMIT];
const ks = stops.slice(1).flatMap((p, i) => path(stops[i], p).slice(i ? 1 : 0));
function smooth(pts) {
  let p = pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1);
  for (let r = 0; r < 2; r++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } q.push(p.at(-1)); p = q; }
  return p.map(([lon, lat]) => [+lon.toFixed(6), +lat.toFixed(6)]);
}
const pts = smooth(ks.map((k) => [ll(k).lon, ll(k).lat]));
pts[0] = [START.lon, START.lat]; pts[pts.length - 1] = [SUMMIT.lon, SUMMIT.lat];
fs.writeFileSync('src/data/drone.gpx', `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="AlpenGuard" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>Pointe de Drône, north side, from Bourg-Saint-Bernard</name></metadata>
  <trk><name>Pointe de Drône</name><trkseg>
${pts.map(([lon, lat]) => `    <trkpt lat="${lat}" lon="${lon}"/>`).join('\n')}
  </trkseg></trk>
</gpx>
`);
// The profile the terrain worker would compute, as an offline fallback.
const CELL = 20;
const profile = [];
for (const p of resample(pts, 25)) {
  const dLat = CELL / 111320, dLon = CELL / (111320 * Math.cos(p.lat * Math.PI / 180)), z = [];
  for (let r = 1; r >= -1; r--) { const row = []; for (let c = -1; c <= 1; c++) row.push(await elev(p.lon + c * dLon, p.lat + r * dLat)); z.push(row); }
  const h = horn(z, CELL, CELL);
  profile.push({ lon: +p.lon.toFixed(6), lat: +p.lat.toFixed(6), d: Math.round(p.d), elev: Math.round(z[1][1]), slope: +h.slope.toFixed(1), aspect: Math.round(h.aspect) });
}
fs.writeFileSync('src/data/drone.profile.json', JSON.stringify(profile));
const steep = profile.filter((p) => p.slope >= 30).length;
console.log('points', pts.length, 'samples', profile.length, 'km', (profile.at(-1).d / 1000).toFixed(2), 'elev', profile[0].elev, '→', Math.max(...profile.map((p) => p.elev)), 'samples ≥30°', steep);
