// Small geometry helpers for the server functions: no dependency, easy to test.

const R = 20037508.34;

/** Web Mercator (EPSG:3857) metres, as Camptocamp stores points, to longitude and latitude. */
export function mercatorToLonLat([x, y]: [number, number]): [number, number] {
  const lon = (x / R) * 180;
  const lat = (Math.atan(Math.exp((y / R) * Math.PI)) * 360) / Math.PI - 90;
  return [lon, lat];
}

export function lonLatToMercator([lon, lat]: [number, number]): [number, number] {
  return [(lon / 180) * R, (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / Math.PI) * R];
}

/** Ray casting on one ring of [lon, lat] points. */
function inRing([x, y]: [number, number], ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export type Geometry = { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };

/** Inside the outer ring and outside every hole. */
export function pointInGeometry(p: [number, number], g: Geometry): boolean {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.some(([outer, ...holes]) => inRing(p, outer) && !holes.some((h) => inRing(p, h)));
}

/** The bounding box of a line, grown by a margin in metres: [west, south, east, north]. */
export function bboxAround(coords: [number, number][], marginM: number): [number, number, number, number] {
  const lons = coords.map((c) => c[0]), lats = coords.map((c) => c[1]);
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const dLat = marginM / 111320, dLon = marginM / (111320 * Math.cos((lat0 * Math.PI) / 180));
  return [Math.min(...lons) - dLon, Math.min(...lats) - dLat, Math.max(...lons) + dLon, Math.max(...lats) + dLat];
}
