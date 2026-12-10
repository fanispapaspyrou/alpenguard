// The route planner: the roadbook on the left, the ground on the right.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RiskMapHandle } from '../components/RiskMap';
import { AspectRose, fmt, gain, hrs, langName, problemName } from '../components/fragments';
import { SAMPLE, LIVE_SAMPLE, BULLETIN, REPORTS, AI, DEMO_NOW } from '../lib/data';
import { parseGpx } from '../lib/gpx';
import { evaluate, dangerLevel, hoursBetween, DANGER_NAME, RULES, type Bulletin, type Evaluation } from '../lib/rules';
import { computeProfile } from '../lib/analyse';
import { routePoints } from '../lib/route-points';
import { haversine, type ProfilePoint } from '../lib/terrain-math';
import { downloadGpx, listOf, type RouteIn } from '../lib/tour';
import { buildRoadbook, rowAt, type RoadbookRow } from './roadbook-rows';
import { Roadbook, RoadbookSkeleton } from './Roadbook';
import { bulletinOf, fetchBulletin, liveConditions, replayConditions, type BulletinState, type Conditions, type Mode, type Reads, type ReportsState } from './conditions';
import { PlannerProfile } from './PlannerProfile';
import { Leave } from './Leave';
import { IconBack, IconDownload, IconUpload } from './icons';

// The map is most of the page's code. Load it after the panel has painted, so the roadbook is usable first.
const RiskMap = lazy(() => import('../components/RiskMap').then((m) => ({ default: m.RiskMap })));

type Status = 'idle' | 'running' | 'done' | 'error';
type Tab = 'roadbook' | 'leave';
type Kind = 'live-sample' | 'replay' | 'upload';
interface Analysis { profile: ProfilePoint[]; ev: Evaluation; source: 'live' | 'cached'; alt?: Evaluation; cond: Conditions }
/** What a running check has gathered so far, for the progress lines. */
interface Progress { bulletin?: BulletinState; reports?: ReportsState; reads?: Reads; of?: number }

const km = (m: number) => (m / 1000).toFixed(2);
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => window.matchMedia('(max-width: 900px)').matches;

const lengthOf = (coords: number[][]) => coords.reduce((s, c, i) => (i ? s + haversine(coords[i - 1], c) : 0), 0);

/** What a bulletin names, for the conditions line, the rule marks and the steep-row note. */
function describe(b: Bulletin | null) {
  if (!b || !b.dangerRatings.length) return null;
  const problem = b.avalancheProblems[0];
  const top = b.dangerRatings.reduce((a, x) => (dangerLevel(x.mainValue) > dangerLevel(a.mainValue) ? x : a));
  return {
    problem,
    more: b.avalancheProblems.length - 1,
    problems: b.avalancheProblems.map((p) => ({ aspects: p.aspects, above: p.elevation?.lowerBound ? +p.elevation.lowerBound : undefined, below: p.elevation?.upperBound ? +p.elevation.upperBound : undefined })),
    named: { aspects: problem?.aspects ?? [], above: problem?.elevation?.lowerBound ? +problem.elevation.lowerBound : undefined },
    top,
    others: b.dangerRatings.filter((r) => r !== top && dangerLevel(r.mainValue) !== dangerLevel(top.mainValue)),
  };
}

const SAMPLES: Record<Exclude<Kind, 'upload'>, RouteIn> = {
  'live-sample': { name: LIVE_SAMPLE.name, coords: LIVE_SAMPLE.coords, sample: true },
  replay: { name: 'Replay: Beaufortain, 20 February', coords: SAMPLE.coords, sample: true },
};
const fallbackProfile = (k: Kind) => (k === 'live-sample' ? LIVE_SAMPLE.cachedProfile : k === 'replay' ? SAMPLE.cachedProfile : undefined);
const nowLabel = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).replace(' at ', ', ');

export function Planner() {
  // /app/?tour=replay opens the February replay directly (the landing page links to it).
  const [kind, setKind] = useState<Kind>(() => (new URLSearchParams(location.search).get('tour') === 'replay' ? 'replay' : 'live-sample'));
  const [route, setRoute] = useState<RouteIn>(() => SAMPLES[kind === 'replay' ? 'replay' : 'live-sample']);
  const mode: Mode = kind === 'replay' ? 'replay' : 'live';
  // Live routes: the day's bulletin loads as soon as the route does, so the conditions line is there before a check.
  const [pre, setPre] = useState<{ coords: number[][]; state: BulletinState } | null>(null);
  const [steps, setSteps] = useState<Progress>({});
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
  // A live check's requests stop when the route changes or a newer check starts: readings cost money.
  const abort = useRef<AbortController | null>(null);
  // What the map should show once it exists: the map chunk loads lazily, so early requests wait here.
  const pendingFocus = useRef<RoadbookRow | null>(null);

  const ev = analysis?.ev ?? null;
  const replay = useMemo(() => (mode === 'replay' ? replayConditions(route.coords) : null), [mode, route.coords]);
  const preState = pre && pre.coords === route.coords ? pre.state : null;
  const bulletinState: BulletinState | null = analysis?.cond.bulletin ?? replay?.bulletin ?? preState;
  const shown = useMemo(() => describe(bulletinState?.status === 'ok' ? bulletinState.bulletin : null), [bulletinState]);
  const rows = useMemo(() => (analysis ? buildRoadbook(analysis.profile, analysis.ev, describe(bulletinOf(analysis.cond.bulletin))?.problems ?? []) : []), [analysis]);
  const condReports = analysis?.cond.reports ?? replay?.reports ?? null;
  const nearReports = useMemo(() => (condReports?.status === 'ok' ? condReports.reports : []), [condReports]);
  const routeLength = useMemo(() => lengthOf(route.coords), [route.coords]);
  const samples = Math.max(2, Math.round(routeLength / 25) + 1);
  const points = useMemo(() => routePoints(route.coords, analysis?.profile ?? (route.sample ? SAMPLE.cachedProfile : null), { sample: route.sample, eles: route.eles }), [route, analysis]);
  const selectedRow = rows.find((r) => r.key === selected) ?? null;
  const lit = hover ?? selectedRow;
  const len = analysis ? analysis.profile.at(-1)!.d : null;
  const reportLangs = listOf([...new Set(nearReports.map((r) => langName(r.lang)))]);

  const reset = () => { run.current++; abort.current?.abort(); setAnalysis(null); setStatus('idle'); setProgress(0); setSteps({}); setSelected(null); setOpen(null); setHover(null); };

  useEffect(() => {
    if (mode !== 'live') return;
    const ctl = new AbortController();
    const coords = route.coords;
    fetchBulletin(coords, ctl.signal).then((state) => setPre({ coords, state })).catch(() => {});
    return () => ctl.abort();
  }, [mode, route.coords]);

  async function onFile(f: File | undefined) {
    if (fileRef.current) fileRef.current.value = '';
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { setRouteError('This file is over 25 MB. Simplify the track in your app and try again.'); return; }
    let text = '';
    try { text = await f.text(); } catch { setRouteError('The file couldn’t be opened. Export it again and retry.'); return; }
    const r = parseGpx(text);
    if (!r.ok) { setRouteError(r.reason); return; }
    setRouteError(''); setRouteNotes(r.notes);
    setKind('upload');
    setRoute({ name: r.name || f.name.replace(/\.gpx$/i, ''), coords: r.coords, eles: r.eles, sample: false });
    reset(); setTab('roadbook');
  }

  function pickSample(k: Exclude<Kind, 'upload'>) { setKind(k); setRoute(SAMPLES[k]); setRouteError(''); setRouteNotes([]); reset(); }

  async function check() {
    const id = ++run.current;
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    const mine = (f: () => void) => { if (id === run.current) f(); };
    setStatus('running'); setProgress(0); setSteps({}); setSelected(null); setOpen(null); setTab('roadbook');
    try {
      // The terrain and the conditions load side by side; the rules run once both are in.
      const condP = mode === 'replay'
        ? Promise.resolve(replayConditions(route.coords))
        : liveConditions(route.coords, (s) => mine(() => setSteps((p) => (
          s.kind === 'bulletin' ? { ...p, bulletin: s.state } : s.kind === 'reports' ? { ...p, reports: s.state } : { ...p, reads: s.reads, of: s.of }))),
        ctl.signal, preState?.status === 'ok' ? preState : undefined);
      const [{ profile, source }, cond] = await Promise.all([
        computeProfile(route.coords, (f) => mine(() => setProgress(f)), fallbackProfile(kind)),
        condP,
      ]);
      if (id !== run.current) return;
      const reports = cond.reports.status === 'ok' ? cond.reports.reports : [];
      const result = evaluate(profile, bulletinOf(cond.bulletin), reports, cond.ai, cond.now);
      const alt = kind === 'replay' ? evaluate(SAMPLE.cachedAlternative, BULLETIN, REPORTS, AI.reports, DEMO_NOW) : undefined;
      setAnalysis({ profile, ev: result, source, alt, cond });
      setStatus('done');
      const first = result.flags[0];
      if (first) {
        const row = buildRoadbook(profile, result, describe(bulletinOf(cond.bulletin))?.problems ?? []).find((r) => r.flagId === first.id) ?? null;
        setSelected(row?.key ?? null); setOpen(row?.key ?? null);
        if (row) setTimeout(() => focusOnMap(row), 250);
      }
    } catch (e) { if (id === run.current && (e as Error).name !== 'AbortError') setStatus('error'); }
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

  const noBulletin = analysis && analysis.cond.bulletin.status !== 'ok';
  const steepCount = ev?.noted.length ?? 0;
  const verdict = !ev ? null
    : noBulletin ? <>Nothing can be flagged without a bulletin. {steepCount ? `${steepCount} steep ${steepCount === 1 ? 'stretch is' : 'stretches are'} listed below, to judge on the day.` : `No stretch reaches ${RULES.slopeMin}°.`}</>
    : ev.flags.length === 0 ? <>Nothing on this route is flagged. No stretch of {RULES.slopeMin}° or more lies on an aspect and at a height the bulletin names.</>
    : ev.flags.length === 1 ? <>One stretch is flagged, <button type="button" className="pl-jump" onClick={() => pickFlag(ev.flags[0].id)}>km {km(ev.flags[0].from)}–{km(ev.flags[0].to)}</button>. {ev.flags[0].agree === 3 ? 'The slope, the bulletin and a climber’s report agree there.' : 'The slope and the bulletin agree there.'}</>
    : <><b>{ev.flags.length} stretches are flagged.</b> Open a row to read why.</>;

  return (
    <div className="pl">
      <a className="skip" href="#pl-panel">Skip to the roadbook</a>
      <header className="pl-bar">
        <a className="pl-brand" href="/"><IconBack /><span>AlpenGuard</span></a>
        <p className="pl-title">Route planner</p>
        {mode === 'live'
          ? <p className="pl-clock"><span className="src src-live">Live</span> {analysis ? `Checked ${nowLabel(analysis.cond.now)}` : 'Today’s bulletin and this week’s reports'}</p>
          : <p className="pl-clock"><span className="src src-test">Demo clock</span> Planning on Friday 20 February, 21:00</p>}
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
                {kind !== 'live-sample' && <button type="button" className="linkish" onClick={() => pickSample('live-sample')}>Live sample tour</button>}
                {kind !== 'replay' && <button type="button" className="linkish" onClick={() => pickSample('replay')}>Replay a February day</button>}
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
            {kind === 'live-sample' && <p className="p-hint">{LIVE_SAMPLE.place}. Track drawn on the terrain from the <a href={LIVE_SAMPLE.routeUrl} target="_blank" rel="noreferrer">Camptocamp route description</a>, not a recorded GPS track.</p>}
            {kind === 'replay' && <p className="p-hint">Test data from the evening of 20 February: a bulletin, three reports and saved AI answers, the same every time.</p>}
            {kind === 'upload' && <p className="p-hint">Live checks use the Swiss bulletin (SLF). Outside Switzerland the rules still find the steep ground, without a bulletin to hold it against.</p>}
            {routeError && <p className="p-error" role="alert">{routeError}</p>}
            {!route.sample && routeNotes.map((n) => <p className="p-hint" key={n}>{n}</p>)}

            <Cond state={bulletinState} shown={shown} />
            <Sources mode={mode} terrain={analysis?.source ?? null} bulletin={bulletinState} reports={condReports} reads={analysis?.cond.reads ?? null} now={analysis?.cond.now ?? (mode === 'replay' ? DEMO_NOW : null)} langs={reportLangs} />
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
                    {mode === 'live' && <Steps steps={steps} />}
                    <RoadbookSkeleton />
                  </>
                ) : (
                  <>
                    <p className="pl-lede">Check reads the slope and the way it faces every 25 m along the route, {samples} points in all, then holds each one against {mode === 'live' ? 'today’s bulletin and this week’s climbers’ reports' : 'the bulletin and the reports nearby'}.</p>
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
                <Roadbook rows={rows} ev={ev} named={describe(bulletinOf(analysis!.cond.bulletin))?.named ?? null} from={{ live: mode === 'live', model: analysis?.cond.reads.model }} selected={selected} open={open} reveal={reveal} onSelect={select} onHover={setHover} />
                {analysis?.alt && (
                  <div className="pl-aside">
                    <p className="p-body"><b>A way round.</b> {km(SAMPLE.cachedAlternative.at(-1)!.d)} km by the other side, leaving the route at km 0.27. {analysis.alt.flags.length === 0 ? 'Nothing on it is flagged.' : `${analysis.alt.flags.length} stretches on it are flagged.`}</p>
                    <label className="pl-check"><input type="checkbox" checked={showAlt} onChange={(e) => setShowAlt(e.target.checked)} /> Show it on the map</label>
                  </div>
                )}
                {ev.excludedReports.length > 0 && (
                  <details className="pl-aside">
                    <summary>{ev.excludedReports.length} {ev.excludedReports.length === 1 ? 'report' : 'reports'} set aside, and why</summary>
                    <ul>{ev.excludedReports.map((r) => (
                      <li key={r.id}>
                        {r.note
                          ? <span>{r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a> : r.title}, {r.author}, {r.date ? dayLabel(r.date) : `${hrs(r.ageHours)} old`}. <i>AI summary:</i> {r.translation}</span>
                          : <span>{langName(r.lang)}, {hrs(r.ageHours)} old: “{r.translation}”</span>}
                        <span className="muted">{r.reason}</span>
                      </li>
                    ))}</ul>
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
            <RiskMap ref={mapRef} mode="demo" route={route.coords} points={points} alternative={kind === 'replay' && showAlt && ev ? SAMPLE.alternative : null}
              highlight={lit?.coords ?? null} evaluation={ev} reports={nearReports} selected={selectedRow?.flagId ?? null} onSelectFlag={pickFlag} imagery={imagery} onReady={onMapReady} label="Risk map" />
            </Suspense>
            <div className="pl-maptools">
              <label className="pl-check"><input type="checkbox" checked={imagery} onChange={(e) => setImagery(e.target.checked)} /> Satellite</label>
              <button type="button" className="linkish" onClick={() => mapRef.current?.overview()}>Whole route</button>
              {kind === 'replay' && showAlt && ev && <span className="pl-legend-alt"><i aria-hidden="true" />Way round, leaves at km 0.27</span>}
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

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** Why no bulletin applies. The short form fits the sources list. */
function noBulletinLine(s: BulletinState, short = false) {
  if (short) return s.status === 'no-rating' ? `No rating for ${s.region} today` : s.status === 'expired' ? 'The latest bulletin has expired' : s.status === 'outside' ? 'Not covered: the live bulletin is the Swiss one (SLF)' : s.status === 'error' ? 'Couldn’t be loaded' : '';
  if (s.status === 'expired') return `The latest SLF bulletin for ${s.region} expired at ${new Date(s.validUntil).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}. Steep ground is listed, but nothing is flagged against an old bulletin.`;
  if (s.status === 'no-rating') return `The SLF has no danger rating for ${s.region} today, so steep ground is listed but nothing can be flagged.`;
  if (s.status === 'outside') return 'No live bulletin covers this route: AlpenGuard reads the Swiss one (SLF). Steep ground is listed, but nothing can be flagged.';
  if (s.status === 'error') return 'The bulletin didn’t load, so steep ground is listed but nothing can be flagged. Check again in a moment.';
  return '';
}

/** The conditions line under the route: the danger level and the main problem, from whichever bulletin applies. */
function Cond({ state, shown }: { state: BulletinState | null; shown: ReturnType<typeof describe> }) {
  if (!state) return <div className="pl-cond"><p className="p-hint">Loading today’s bulletin for this area…</p></div>;
  if (!shown) return <div className="pl-cond"><p className="p-hint">{noBulletinLine(state)}</p></div>;
  const lvl = dangerLevel(shown.top.mainValue);
  return (
    <div className="pl-cond">
      <AspectRose aspects={shown.named.aspects} size={48} />
      <div>
        <p className="p-body"><span className="ev-danger"><b className={`lvl lvl-${lvl}`}>{lvl}</b> {DANGER_NAME[lvl - 1]}{state.status === 'ok' && state.region ? ` in ${state.region}` : ''}.</span>{' '}
          {shown.problem ? <>{problemName(shown.problem.problemType)} on {shown.named.aspects.length ? listOf(shown.named.aspects) : 'all aspects'}{shown.named.above != null ? ` above ${fmt(shown.named.above)} m` : ''}.</> : 'No avalanche problem named.'}
          {shown.more > 0 && ` And ${shown.more} more ${shown.more === 1 ? 'problem' : 'problems'}.`}</p>
        {shown.others.map((r) => <p className="p-hint" key={r.mainValue + (r.elevation?.upperBound ?? '')}>{r.elevation?.upperBound ? `Below ${fmt(+r.elevation.upperBound)} m` : r.elevation?.lowerBound ? `Above ${fmt(+r.elevation.lowerBound)} m` : 'Elsewhere'}: {dangerLevel(r.mainValue)} {DANGER_NAME[dangerLevel(r.mainValue) - 1]}.</p>)}
      </div>
    </div>
  );
}

interface SourcesProps { mode: Mode; terrain: 'live' | 'cached' | null; bulletin: BulletinState | null; reports: ReportsState | null; reads: Reads | null; now: string | null; langs: string }

/** Where every input comes from, and how fresh it is. */
function Sources({ mode, terrain, bulletin, reports, reads, now, langs }: SourcesProps) {
  const t = <li><span className={`src ${terrain === 'cached' ? 'src-cached' : 'src-live'}`}>{terrain === 'cached' ? 'Cached' : 'Live'}</span><b>Terrain</b><span>{terrain === 'cached' ? 'Tiles unreachable; profile computed in advance' : 'AWS elevation tiles, slope and aspect every 25 m'}</span></li>;
  if (mode === 'replay') return (
    <ul className="pl-sources" aria-label="Where each input comes from">
      {t}
      <li><span className="src src-test">Test data</span><b>Bulletin</b><span>{BULLETIN.regions[0].name}, issued {hrs(hoursBetween(BULLETIN.publicationTime, DEMO_NOW))} ago</span></li>
      <li><span className="src src-test">Test data</span><b>Reports</b><span>{reports?.status === 'ok' && reports.reports.length ? `${reports.reports.length} within 10 km, in ${langs}` : 'None near this route'}</span></li>
      <li><span className="src src-cached">Cached</span><b>AI reading</b><span>Translations and warning signs, saved model answers</span></li>
    </ul>
  );
  const b = bulletin;
  const bAge = b?.status === 'ok' && now ? `, issued ${hrs(hoursBetween(b.bulletin.publicationTime, now))} ago` : '';
  return (
    <ul className="pl-sources" aria-label="Where each input comes from">
      {t}
      <li>
        <span className={`src ${b?.status === 'error' ? 'src-error' : b && b.status !== 'ok' ? 'src-cached' : 'src-live'}`}>{b?.status === 'error' ? 'Failed' : b && b.status !== 'ok' ? 'None' : 'Live'}</span><b>Bulletin</b>
        <span>{!b ? 'Loading…' : b.status === 'ok' ? <>SLF, {b.region}{bAge}. <a href="https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/" target="_blank" rel="noreferrer">CC BY 4.0</a></> : noBulletinLine(b, true)}</span>
      </li>
      <li>
        <span className={`src ${reports?.status === 'error' ? 'src-error' : 'src-live'}`}>{reports?.status === 'error' ? 'Failed' : 'Live'}</span><b>Reports</b>
        <span>{!reports ? 'Camptocamp outings from the last 2 days, read when you check' : reports.status === 'error' ? reports.message
          : reports.reports.length ? <>{reports.reports.length} Camptocamp {reports.reports.length === 1 ? 'outing' : 'outings'} from the last {reports.days ?? 2} days near the route{langs ? `, in ${langs}` : ''}</> : `No Camptocamp outings near the route in the last ${reports.days ?? 2} days`}</span>
      </li>
      <li>
        <span className={`src ${reads && reads.failed.length && !reads.ok ? 'src-error' : 'src-live'}`}>{reads && reads.failed.length && !reads.ok ? 'Failed' : 'Live'}</span><b>AI reading</b>
        <span>{!reads ? 'Claude Haiku 5.5 reads each report for warning signs' : reads.done === 0 ? 'Nothing to read' : `Claude Haiku 5.5 read ${reads.ok} of ${reads.done}${reads.failed.length ? `; ${reads.failed[0]}` : ''}`}</span>
      </li>
    </ul>
  );
}

/** The live check's progress, one line per source. */
function Steps({ steps }: { steps: Progress }) {
  const { bulletin: b, reports: r, reads, of } = steps;
  return (
    <ul className="pl-steps" aria-live="polite">
      <li className={b ? 'is-done' : undefined}>{!b ? 'Loading the bulletin…' : b.status === 'ok' ? `Bulletin: ${b.region}.` : noBulletinLine(b)}</li>
      <li className={r ? 'is-done' : undefined}>{!r ? 'Looking for climbers’ reports…' : r.status === 'error' ? r.message : `${r.reports.length} recent ${r.reports.length === 1 ? 'report' : 'reports'} near the route.`}</li>
      {r?.status === 'ok' && r.reports.length > 0 && <li className={reads && reads.done === of ? 'is-done' : undefined}>Claude is reading them: {reads?.done ?? 0} of {r.reports.length}.</li>}
    </ul>
  );
}
