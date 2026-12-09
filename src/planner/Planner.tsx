// The route planner: the roadbook on the left, the ground on the right.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RiskMapHandle } from '../components/RiskMap';
import { AspectRose, fmt, gain, hrs, langName, problemName } from '../components/fragments';
import { SAMPLE, BULLETIN, REPORTS, AI, DEMO_NOW } from '../lib/data';
import { parseGpx } from '../lib/gpx';
import { evaluate, dangerLevel, hoursBetween, DANGER_NAME, RULES, type Evaluation } from '../lib/rules';
import { computeProfile } from '../lib/analyse';
import { routePoints } from '../lib/route-points';
import { haversine, type ProfilePoint } from '../lib/terrain-math';
import { downloadGpx, listOf, type RouteIn } from '../lib/tour';
import { buildRoadbook, rowAt, type RoadbookRow } from './roadbook-rows';
import { Roadbook, RoadbookSkeleton } from './Roadbook';
import { PlannerProfile } from './PlannerProfile';
import { Leave } from './Leave';
import { IconBack, IconDownload, IconUpload } from './icons';

// The map is most of the page's code. Load it after the panel has painted, so the roadbook is usable first.
const RiskMap = lazy(() => import('../components/RiskMap').then((m) => ({ default: m.RiskMap })));

type Status = 'idle' | 'running' | 'done' | 'error';
type Tab = 'roadbook' | 'leave';
interface Analysis { profile: ProfilePoint[]; ev: Evaluation; source: 'live' | 'cached'; alt?: Evaluation }

const km = (m: number) => (m / 1000).toFixed(2);
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => window.matchMedia('(max-width: 900px)').matches;

/** The demo's reports are all in the Beaufortain: for a route elsewhere, none apply. */
const reportsNear = (coords: number[][]) => REPORTS.filter((r) => coords.some((c, i) => i % 5 === 0 && haversine(c, r.point) < 10_000));
const lengthOf = (coords: number[][]) => coords.reduce((s, c, i) => (i ? s + haversine(coords[i - 1], c) : 0), 0);

/** What the bulletin names, for the conditions line and for explaining a steep row. */
const PROBLEM = BULLETIN.avalancheProblems[0];
/** Every avalanche problem, reduced to what the rule compares, for the roadbook's rule marks. */
const PROBLEMS = BULLETIN.avalancheProblems.map((p) => ({ aspects: p.aspects, above: p.elevation?.lowerBound ? +p.elevation.lowerBound : undefined, below: p.elevation?.upperBound ? +p.elevation.upperBound : undefined }));
const NAMED = { aspects: PROBLEM?.aspects ?? [], above: PROBLEM?.elevation?.lowerBound ? +PROBLEM.elevation.lowerBound : undefined };
const TOP_RATING = BULLETIN.dangerRatings.reduce((a, b) => (dangerLevel(b.mainValue) > dangerLevel(a.mainValue) ? b : a));
const OTHER_RATINGS = BULLETIN.dangerRatings.filter((r) => r !== TOP_RATING);

export function Planner() {
  const [route, setRoute] = useState<RouteIn>({ name: SAMPLE.name, coords: SAMPLE.coords, sample: true });
  const [routeError, setRouteError] = useState('');
  const [routeNotes, setRouteNotes] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState(0);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [tab, setTab] = useState<Tab>('roadbook');
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [hover, setHover] = useState<RoadbookRow | null>(null);
  const [reveal, setReveal] = useState<{ key: string; n: number } | null>(null);
  const show = (key: string) => setReveal((r) => ({ key, n: (r?.n ?? 0) + 1 }));
  const [imagery, setImagery] = useState(false);
  const [showAlt, setShowAlt] = useState(true);
  const mapRef = useRef<RiskMapHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ roadbook: null, leave: null });
  // Each check gets a number; a check that finishes after the route changed, or after a newer check, is ignored.
  const run = useRef(0);
  // What the map should show once it exists: the map chunk loads lazily, so early requests wait here.
  const pendingFocus = useRef<RoadbookRow | null>(null);

  const ev = analysis?.ev ?? null;
  const rows = useMemo(() => (analysis ? buildRoadbook(analysis.profile, analysis.ev, PROBLEMS) : []), [analysis]);
  const nearReports = useMemo(() => reportsNear(route.coords), [route.coords]);
  const routeLength = useMemo(() => lengthOf(route.coords), [route.coords]);
  const samples = Math.max(2, Math.round(routeLength / 25) + 1);
  const points = useMemo(() => routePoints(route.coords, analysis?.profile ?? (route.sample ? SAMPLE.cachedProfile : null), { sample: route.sample, eles: route.eles }), [route, analysis]);
  const selectedRow = rows.find((r) => r.key === selected) ?? null;
  const lit = hover ?? selectedRow;
  const len = analysis ? analysis.profile.at(-1)!.d : null;
  const reportLangs = listOf([...new Set(nearReports.map((r) => langName(r.lang)))]);

  const reset = () => { run.current++; setAnalysis(null); setStatus('idle'); setProgress(0); setSelected(null); setOpen(null); setHover(null); };

  async function onFile(f: File | undefined) {
    if (fileRef.current) fileRef.current.value = '';
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { setRouteError('This file is over 25 MB. Simplify the track in your app and try again.'); return; }
    let text = '';
    try { text = await f.text(); } catch { setRouteError('The file couldn’t be opened. Export it again and retry.'); return; }
    const r = parseGpx(text);
    if (!r.ok) { setRouteError(r.reason); return; }
    setRouteError(''); setRouteNotes(r.notes);
    setRoute({ name: r.name || f.name.replace(/\.gpx$/i, ''), coords: r.coords, eles: r.eles, sample: false });
    reset(); setTab('roadbook');
  }

  function useSample() { setRoute({ name: SAMPLE.name, coords: SAMPLE.coords, sample: true }); setRouteError(''); setRouteNotes([]); reset(); }

  async function check() {
    const id = ++run.current;
    setStatus('running'); setProgress(0); setSelected(null); setOpen(null); setTab('roadbook');
    try {
      const { profile, source } = await computeProfile(route.coords, (f) => { if (id === run.current) setProgress(f); }, route.sample ? SAMPLE.cachedProfile : undefined);
      if (id !== run.current) return;
      const result = evaluate(profile, BULLETIN, nearReports, AI.reports, DEMO_NOW);
      const alt = route.sample ? evaluate(SAMPLE.cachedAlternative, BULLETIN, REPORTS, AI.reports, DEMO_NOW) : undefined;
      setAnalysis({ profile, ev: result, source, alt });
      setStatus('done');
      const first = result.flags[0];
      if (first) {
        const row = buildRoadbook(profile, result, PROBLEMS).find((r) => r.flagId === first.id) ?? null;
        setSelected(row?.key ?? null); setOpen(row?.key ?? null);
        if (row) setTimeout(() => focusOnMap(row), 250);
      }
    } catch { if (id === run.current) setStatus('error'); }
  }

  // 4. Move the map to a row, or remember it until the map has loaded.
  const focusOnMap = useCallback((r: RoadbookRow) => {
    const m = mapRef.current;
    if (!m) { pendingFocus.current = r; return; }
    pendingFocus.current = null;
    if (r.flagId) m.focusFlag(r.flagId); else m.focusStretch(r.coords);
  }, []);
  const onMapReady = useCallback(() => { if (pendingFocus.current) focusOnMap(pendingFocus.current); }, [focusOnMap]);

  const select = useCallback((r: RoadbookRow) => {
    setSelected(r.key);
    if (r.kind !== 'plain') setOpen((o) => (o === r.key ? null : r.key));
    focusOnMap(r);
  }, [focusOnMap]);
  // On a phone the table sits below the profile: picking there must not scroll the page away from it.
  const pickAt = (d: number) => { const r = rowAt(rows, d); if (r) { setSelected(r.key); if (r.kind !== 'plain') setOpen(r.key); if (!narrow()) show(r.key); } };
  const pickFlag = useCallback((id: string) => {
    const r = rows.find((x) => x.flagId === id); if (!r) return;
    setSelected(r.key); setOpen(r.key); setTab('roadbook'); show(r.key); focusOnMap(r);
  }, [rows, focusOnMap]);

  // Arrow keys move between the two tabs, as a tab list should.
  const onTabKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).getAttribute('role') !== 'tab') return;
    const next: Tab | null = e.key === 'Home' ? 'roadbook' : e.key === 'End' ? 'leave'
      : e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? (tab === 'roadbook' ? 'leave' : 'roadbook') : null;
    if (!next) return;
    e.preventDefault(); setTab(next); tabRefs.current[next]?.focus();
  };

  // On a phone the map sits above the panel; after a check, bring the flagged stretch into view.
  useEffect(() => {
    if (status === 'done' && narrow() && ev?.flags.length) document.getElementById('pl-map')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  }, [status, ev]);

  const verdict = !ev ? null
    : ev.flags.length === 0 ? <>Nothing on this route is flagged. No stretch of {RULES.slopeMin}° or more lies on an aspect and at a height the bulletin names.</>
    : ev.flags.length === 1 ? <>One stretch is flagged, <button type="button" className="pl-jump" onClick={() => pickFlag(ev.flags[0].id)}>km {km(ev.flags[0].from)}–{km(ev.flags[0].to)}</button>. {ev.flags[0].agree === 3 ? 'The slope, the bulletin and a climber’s report agree there.' : 'The slope and the bulletin agree there.'}</>
    : <><b>{ev.flags.length} stretches are flagged.</b> Open a row to read why.</>;

  return (
    <div className="pl">
      <a className="skip" href="#pl-panel">Skip to the roadbook</a>
      <header className="pl-bar">
        <a className="pl-brand" href="/"><IconBack /><span>AlpenGuard</span></a>
        <p className="pl-title">Route planner</p>
        <p className="pl-clock"><span className="src src-test">Demo clock</span> Planning on Friday 20 February, 21:00</p>
        <button type="button" className="btn-ghost btn-small pl-export" onClick={() => analysis && downloadGpx(route, analysis.ev)} disabled={!analysis}>
          <IconDownload />Export GPX
        </button>
      </header>

      <main className="pl-main">
        <section className="pl-panel" id="pl-panel" aria-label="Route and roadbook">
          <div className="pl-route">
            <div className="pl-route-head">
              <h1>{route.name}</h1>
              <div className="pl-route-actions">
                {!route.sample && <button type="button" className="linkish" onClick={useSample}>Use the sample tour</button>}
                <button type="button" className="btn-ghost btn-small" onClick={() => fileRef.current?.click()}><IconUpload />Upload a GPX</button>
                <input ref={fileRef} type="file" accept=".gpx,application/gpx+xml" hidden onChange={(e) => onFile(e.target.files?.[0])} />
              </div>
            </div>
            <dl className="pl-stats">
              <div><dt>Distance</dt><dd>{km(len ?? routeLength)} km</dd></div>
              <div><dt>Climb</dt><dd>{analysis ? `${fmt(gain(analysis.profile))} m` : '—'}</dd></div>
              <div><dt>Highest</dt><dd>{analysis ? `${fmt(Math.max(...analysis.profile.map((p) => p.elev)))} m` : '—'}</dd></div>
              <div><dt>Samples</dt><dd>{analysis ? analysis.profile.length : samples}</dd></div>
            </dl>
            {routeError && <p className="p-error" role="alert">{routeError}</p>}
            {!route.sample && routeNotes.map((n) => <p className="p-hint" key={n}>{n}</p>)}

            <div className="pl-cond">
              <AspectRose aspects={NAMED.aspects} size={48} />
              <div>
                <p className="p-body"><span className="ev-danger"><b className={`lvl lvl-${dangerLevel(TOP_RATING.mainValue)}`}>{dangerLevel(TOP_RATING.mainValue)}</b> {DANGER_NAME[dangerLevel(TOP_RATING.mainValue) - 1]}.</span>{' '}
                  {problemName(PROBLEM.problemType)} on {listOf(NAMED.aspects)}{NAMED.above != null ? ` above ${fmt(NAMED.above)} m` : ''}.</p>
                {OTHER_RATINGS.map((r) => <p className="p-hint" key={r.mainValue}>Below {fmt(+(r.elevation?.upperBound ?? 0))} m: {dangerLevel(r.mainValue)} {DANGER_NAME[dangerLevel(r.mainValue) - 1]}.</p>)}
              </div>
            </div>

            <ul className="pl-sources" aria-label="Where each input comes from">
              <li><span className={`src ${analysis?.source === 'cached' ? 'src-cached' : 'src-live'}`}>{analysis?.source === 'cached' ? 'Cached' : 'Live'}</span><b>Terrain</b><span>{analysis?.source === 'cached' ? 'Tiles unreachable; profile computed in advance' : 'AWS elevation tiles, slope and aspect every 25 m'}</span></li>
              <li><span className="src src-test">Test data</span><b>Bulletin</b><span>{BULLETIN.regions[0].name}, issued {hrs(hoursBetween(BULLETIN.publicationTime, DEMO_NOW))} ago{route.sample ? '' : '; shown for illustration on your route'}</span></li>
              <li><span className="src src-test">Test data</span><b>Reports</b><span>{nearReports.length ? `${nearReports.length} within 10 km, in ${reportLangs}` : 'None near this route'}</span></li>
              <li><span className="src src-cached">Cached</span><b>AI reading</b><span>Translations and warning signs, saved model answers</span></li>
            </ul>
          </div>

          <div className="pl-tabs" role="tablist" aria-label="Planner" onKeyDown={onTabKey}>
            {(['roadbook', 'leave'] as Tab[]).map((t) => (
              <button key={t} ref={(n) => { tabRefs.current[t] = n; }} type="button" role="tab" id={`tab-${t}`} aria-controls={`panel-${t}`}
                aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>
                {t === 'roadbook' ? 'Roadbook' : 'Leave'}
                {t === 'roadbook' && ev && ev.flags.length > 0 && <span className="pl-count">{ev.flags.length} flagged</span>}
              </button>
            ))}
          </div>

          <div className="pl-tabpanel" role="tabpanel" id="panel-roadbook" aria-labelledby="tab-roadbook" hidden={tab !== 'roadbook'}>
            {status !== 'done' && (
              <div className="pl-empty">
                {status === 'running' ? (
                  <>
                    <p className="p-body" role="status">Reading the terrain: sample {Math.min(samples, Math.round(progress * samples))} of {samples}.</p>
                    <div className="lv-bar" role="progressbar" aria-label="Reading the terrain" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${progress})` }} /></div>
                    <RoadbookSkeleton />
                  </>
                ) : (
                  <>
                    <p className="pl-lede">Check reads the slope and the way it faces every 25 m along the route, {samples} points in all, then holds each one against the bulletin and the reports nearby.</p>
                    <p className="p-hint">A stretch is flagged when it is {RULES.slopeMin}° or steeper, on an aspect and at a height the bulletin names. Plain rules; the AI only reads the reports.</p>
                    {status === 'error' && <p className="p-error" role="alert">The elevation tiles didn’t load, so the slopes couldn’t be computed. Check your connection and try again.</p>}
                    <div className="row"><button type="button" className="btn" onClick={check}>{status === 'error' ? 'Try again' : 'Check the route'}</button></div>
                  </>
                )}
              </div>
            )}

            {status === 'done' && ev && (
              <div className="pl-result">
                <p className="pl-verdict" aria-live="polite">{verdict}</p>
                <p className="p-hint">No flag doesn’t mean safe. It means the rules found nothing to say.</p>
                <p className="pl-key" aria-hidden="true"><span className="marks"><i className="on" /><i /><i /></span> Rule marks: {RULES.slopeMin}° or steeper · an aspect the bulletin names · a height it names. All three over at least two points in a row is a flag.</p>
                <Roadbook rows={rows} ev={ev} named={NAMED} selected={selected} open={open} reveal={reveal} onSelect={select} onHover={setHover} />
                {analysis?.alt && (
                  <div className="pl-aside">
                    <p className="p-body"><b>A way round.</b> {km(SAMPLE.cachedAlternative.at(-1)!.d)} km by the other side, leaving the route at km 0.27. {analysis.alt.flags.length === 0 ? 'Nothing on it is flagged.' : `${analysis.alt.flags.length} stretches on it are flagged.`}</p>
                    <label className="pl-check"><input type="checkbox" checked={showAlt} onChange={(e) => setShowAlt(e.target.checked)} /> Show it on the map</label>
                  </div>
                )}
                {ev.excludedReports.length > 0 && (
                  <details className="pl-aside">
                    <summary>{ev.excludedReports.length} {ev.excludedReports.length === 1 ? 'report' : 'reports'} set aside, and why</summary>
                    <ul>{ev.excludedReports.map((r) => <li key={r.id}><span>{langName(r.lang)}, {hrs(r.ageHours)} old: “{r.translation}”</span><span className="muted">{r.reason}</span></li>)}</ul>
                  </details>
                )}
                <div className="row pl-again">
                  <button type="button" className="btn-ghost btn-small" onClick={check}>Check again</button>
                  <button type="button" className="btn-ghost btn-small" onClick={() => downloadGpx(route, ev)}><IconDownload />GPX with waypoints</button>
                </div>
              </div>
            )}
          </div>

          <div className="pl-tabpanel" role="tabpanel" id="panel-leave" aria-labelledby="tab-leave" hidden={tab !== 'leave'}>
            <Leave route={route} ev={ev} length={len} onGoToRoadbook={() => { setTab('roadbook'); tabRefs.current.roadbook?.focus(); }} />
          </div>
        </section>

        <section className="pl-ground" id="pl-map" aria-label="Map and elevation profile">
          <div className="pl-map">
            <Suspense fallback={<div className="riskmap"><p className="riskmap-loading">Loading the map…</p></div>}>
            <RiskMap ref={mapRef} mode="demo" route={route.coords} points={points} alternative={route.sample && showAlt && ev ? SAMPLE.alternative : null}
              highlight={lit?.coords ?? null} evaluation={ev} reports={nearReports} selected={selectedRow?.flagId ?? null} onSelectFlag={pickFlag} imagery={imagery} onReady={onMapReady} label="Risk map" />
            </Suspense>
            <div className="pl-maptools">
              <label className="pl-check"><input type="checkbox" checked={imagery} onChange={(e) => setImagery(e.target.checked)} /> Satellite</label>
              <button type="button" className="linkish" onClick={() => mapRef.current?.overview()}>Whole route</button>
              {route.sample && showAlt && ev && <span className="pl-legend-alt"><i aria-hidden="true" />Way round, leaves at km 0.27</span>}
            </div>
          </div>
          {analysis ? (
            <PlannerProfile profile={analysis.profile} flags={analysis.ev.flags} active={lit}
              onPoint={(d) => setHover(d == null ? null : rowAt(rows, d))} onPick={pickAt} />
          ) : (
            <p className="pl-profile-empty">The elevation profile appears here once the route is checked.</p>
          )}
        </section>
      </main>
    </div>
  );
}
