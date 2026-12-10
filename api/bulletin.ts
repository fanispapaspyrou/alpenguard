// GET /api/bulletin?lon=7.17&lat=45.88 → the avalanche bulletin for the region holding that point.
import { bulletinAt, loadSlf } from './_lib/slf.js';
import { json, num } from './_lib/http.js';

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const lon = num(q.get('lon')), lat = num(q.get('lat'));
  if (lon == null || lat == null || Math.abs(lon) > 180 || Math.abs(lat) > 90) return json({ error: 'lon and lat are required' }, { status: 400 });
  try {
    return json(bulletinAt(await loadSlf(), [lon, lat]), { cdnSeconds: 600 });
  } catch (e) {
    return json({ error: (e as Error).message }, { status: 502 });
  }
}
