// Shapes the live API returns. Types only, shared by the server functions in api/ and the planner.
import type { Bulletin, Report } from './rules';

/** Where a piece of data came from, shown in the planner's sources list. */
export interface SourceInfo {
  name: string;
  url: string;
  license: string;
  licenseUrl: string;
  fetchedAt: string;
}

export type BulletinResponse =
  | { status: 'ok'; bulletin: Bulletin; region: string; validUntil?: string; nextUpdate?: string; source: SourceInfo }
  | { status: 'no-rating'; region: string; source: SourceInfo }   // inside Switzerland, but the region has no rating today
  | { status: 'expired'; region: string; validUntil: string; source: SourceInfo }
  | { status: 'outside'; source: SourceInfo };                    // not covered by this bulletin

/** A Camptocamp outing, shaped for the rules engine, with what the page needs to credit it. */
export interface LiveReport extends Report {
  date: string;                 // the outing's date (Camptocamp records the day, not the hour)
  url: string;
  license: string;
  licenseUrl: string;
  authorSigns: string[];        // the warning signs the author ticked on the form, if any
}

export interface ReportsResponse { reports: LiveReport[]; total: number; days: number; source: SourceInfo }

/** The warning signs the AI may pick from: a closed list, so the rules can compare them. Types only here; the list lives in api/_lib/read.ts. */
export type Signal = 'shooting cracks' | 'whumpf' | 'recent avalanche' | 'wind slab' | 'heavy new snow' | 'rapid warming' | 'glide cracks';
export type Aspect = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

/** What Claude read in one report. Facts only: the note is a summary in the model's own words, not a translation. */
export interface Reading {
  id: number;
  signals: Signal[];
  elevation_m: number | null;
  aspects: Aspect[];
  note: string;
  model: string;
  readAt: string;
}

export type ReadResponse = { status: 'ok'; reading: Reading } | { status: 'unavailable'; reason: string };
