// Demo fixtures and the clock the demo runs on.
import { parseGpx } from './gpx';
import routeGpx from '../data/route.gpx?raw';
import alternative from '../data/alternative.json';
import bulletinDoc from '../data/bulletin.caaml.json';
import reportsDoc from '../data/reports.json';
import aiCache from '../data/ai-cache.json';
import profiles from '../data/profile.cache.json';
import droneGpx from '../data/drone.gpx?raw';
import droneProfile from '../data/drone.profile.json';
import type { Bulletin, Report, Interpretation } from './rules';
import type { ProfilePoint } from './terrain-math';

/** The demo is set on the evening before the tour. */
export const DEMO_NOW = '2026-02-20T21:00:00+01:00';
export const TOUR_DAY = 'Saturday 21 February';

const sample = parseGpx(routeGpx);
if (!sample.ok) throw new Error('The sample route failed to load: ' + sample.reason);

export const SAMPLE = {
  name: 'Sample tour, Beaufortain',
  gpx: routeGpx,
  coords: sample.coords,
  alternative: alternative.geometry.coordinates as number[][],
  cachedProfile: profiles.route as ProfilePoint[],
  cachedAlternative: profiles.alternative as ProfilePoint[],
};
const drone = parseGpx(droneGpx);
if (!drone.ok) throw new Error('The live sample route failed to load: ' + drone.reason);

/**
 * The live sample: Pointe de Drône (2,949 m) by its north side, from Bourg-Saint-Bernard in Valais.
 * Checked against today's Swiss bulletin and this week's Camptocamp outings. The track is drawn on the terrain
 * model from the Camptocamp route description (route 53177), not a recorded GPS track.
 */
export const LIVE_SAMPLE = {
  name: 'Pointe de Drône, north side',
  place: 'Valais, Switzerland',
  gpx: droneGpx,
  coords: drone.coords,
  cachedProfile: droneProfile as ProfilePoint[],
  routeUrl: 'https://www.camptocamp.org/routes/53177',
};

export const BULLETIN = bulletinDoc.bulletins[0] as Bulletin;
export const REPORTS = reportsDoc.documents as unknown as Report[];
export const AI: { reports: Record<string, Interpretation & { elevation_m?: number }>; plan: { input: string; parsed: Plan } } = aiCache as never;

export interface Plan { depart: string; return: string; party: string[]; clothing: string; date: string }
