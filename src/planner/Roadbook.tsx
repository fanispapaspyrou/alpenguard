// The roadbook table: one row per stretch, the flagged ones open onto the evidence the rules used.
import { Fragment, useEffect, useRef, useState } from 'react';
import { RULES, DANGER_NAME, type Evaluation, type Flag } from '../lib/rules';
import { SLOPE_BANDS } from '../lib/slope-bands';
import { dirName, listOf } from '../lib/tour';
import { fmt, hrs, langName, problemName } from '../components/fragments';
import type { Met, RoadbookRow } from './roadbook-rows';
import { IconCheck, IconDash, IconFace, IconChevron } from './icons';

const km = (m: number) => (m / 1000).toFixed(2);
const SLOPE_SCALE = 50; // the bar is full at 50°
const bandColor = (s: number) => {
  const b = [...SLOPE_BANDS].reverse().find((x) => s >= x.from);
  return b ? `rgb(${b.color.join(',')})` : undefined;
};

function SlopeCell({ slope }: { slope: number }) {
  const c = bandColor(slope);
  return (
    <span className="rb-slope">
      <span className="rb-slope-n">{Math.round(slope)}°</span>
      <span className="rb-slope-track" aria-hidden="true">
        <i style={{ transform: `scaleX(${Math.min(slope, SLOPE_SCALE) / SLOPE_SCALE})`, ...(c ? { background: c } : {}) }} />
        <b style={{ left: `${(RULES.slopeMin / SLOPE_SCALE) * 100}%` }} />
      </span>
    </span>
  );
}

const CONDITIONS: [keyof Met, string][] = [['steep', `${RULES.slopeMin}° or steeper`], ['aspect', 'faces an aspect the bulletin names'], ['height', 'at a height the bulletin names']];

/** The rule's three conditions as three marks, filled where one point in the row meets them together. */
function RuleMarks({ met, flagged }: { met: Met; flagged: boolean }) {
  const said = CONDITIONS.map(([k, t]) => `${met[k] ? '' : 'not '}${t}`).join('; ');
  return (
    <span className={`marks${flagged ? ' is-flag' : ''}`} role="img" aria-label={`Rule: ${said}`} title={`Rule: ${said}`}>
      {CONDITIONS.map(([k]) => <i key={k} className={met[k] ? 'on' : undefined} />)}
    </span>
  );
}

/** Why a stretch is flagged: each rule it met, then the three sources with their age. */
/** Where the evidence came from: live sources, or the replay's test data. */
export interface Provenance { live: boolean; model?: string }

const dayName = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function Evidence({ flag, from }: { flag: Flag; from: Provenance }) {
  const [orig, setOrig] = useState(false);
  const r = flag.reports[0];
  const b = flag.bulletin;
  const trace: [boolean, string][] = [
    [true, `Up to ${Math.round(flag.maxSlope)}°, at or above the ${RULES.slopeMin}° where slab avalanches start.`],
    [true, `Faces ${dirName(flag.aspect)}, an aspect the bulletin names (${b.aspects.join(', ')}).`],
    [true, b.above != null ? `${fmt(flag.elevMin)}–${fmt(flag.elevMax)} m, above the ${fmt(b.above)} m the bulletin names.` : `${fmt(flag.elevMin)}–${fmt(flag.elevMax)} m, inside the bulletin’s elevations.`],
    r
      ? [true, `A climber’s report ${hrs(r.ageHours)} old, ${r.distance < 50 ? 'on the route' : `about ${fmt(Math.round(r.distance / 50) * 50)} m away`}, with warning signs.`]
      : [false, `No report within ${RULES.reportRadius} m in the last ${RULES.reportMaxAge} hours. Not needed to flag; it would have added weight.`],
  ];
  return (
    <div className="ev">
      <ul className="ev-trace" aria-label="Rules this stretch met">
        {trace.map(([ok, text]) => <li key={text} className={ok ? 'is-met' : 'is-open'}>{ok ? <IconCheck /> : <IconDash />}<span>{text}</span></li>)}
      </ul>
      <dl className="ev-src">
        <div>
          <dt>Bulletin</dt>
          <dd>
            <span className="ev-danger"><b className={`lvl lvl-${b.danger}`}>{b.danger}</b> {DANGER_NAME[b.danger - 1]}.</span>{' '}
            {problemName(b.problem)}. {b.comment}
            <small>{from.live ? <><span className="src src-live">Live</span> SLF bulletin for {b.region}, issued {hrs(b.ageHours)} before the check.</> : <><span className="src src-test">Test data</span> {b.region} bulletin, issued {hrs(b.ageHours)} before the check.</>}</small>
          </dd>
        </div>
        <div>
          <dt>Climbers</dt>
          {r && r.note ? (
            <dd>
              {/* Live outings are CC BY-NC-ND: the author's words stay as written, with the AI's summary beside them. */}
              <q lang={r.lang}>{r.original}</q>
              {r.signals.length > 0 && <span className="ev-signals">{r.signals.map((s) => <span key={s}>{s}</span>)}</span>}
              <p className="ev-note"><b>AI summary.</b> {r.translation}</p>
              <small>
                <span className="src src-live">Live</span> {r.author} on Camptocamp, in {langName(r.lang)}, {r.date ? dayName(r.date) : `${hrs(r.ageHours)} old`}.
                {' '}{r.url && <a href={r.url} target="_blank" rel="noreferrer">Read the original</a>}{r.license ? ` (${r.license.replace(/-/g, ' ').replace('CC BY NC ND', 'CC BY-NC-ND')})` : ''}.
                {' '}Read by {from.model === 'claude-haiku-5-5' ? 'Claude Haiku 5.5' : 'AI'}.
              </small>
            </dd>
          ) : r ? (
            <dd>
              <q lang={orig ? r.lang : 'en'}>{orig ? r.original : r.translation}</q>
              {r.signals.length > 0 && <span className="ev-signals">{r.signals.map((s) => <span key={s}>{s}</span>)}</span>}
              <small>
                <span className="src src-test">Test data</span> {r.author}, in {langName(r.lang)}, {hrs(r.ageHours)} old.
                {' '}Translated and read by AI <span className="src src-cached">Cached</span>{' '}
                <button type="button" className="linkish" onClick={() => setOrig(!orig)} aria-pressed={orig}>{orig ? 'Show translation' : `Show the ${langName(r.lang)} original`}</button>
              </small>
            </dd>
          ) : <dd className="muted">None near this stretch.</dd>}
        </div>
      </dl>
    </div>
  );
}

interface Props {
  rows: RoadbookRow[];
  ev: Evaluation;
  /** What the bulletin names, to explain why a steep stretch is not flagged. Null when no bulletin covers the route. */
  named: { aspects: string[]; above?: number } | null;
  from: Provenance;
  selected: string | null;
  open: string | null;
  /** A row picked elsewhere (the profile, the map, the verdict) to bring into view. */
  reveal: { key: string; n: number } | null;
  onSelect: (row: RoadbookRow) => void;
  onHover: (row: RoadbookRow | null) => void;
}

export function Roadbook({ rows, ev, named, from, selected, open, reveal, onSelect, onHover }: Props) {
  const refs = useRef(new Map<string, HTMLTableRowElement>());
  // A row picked on the profile, the map or the verdict scrolls into view in the table.
  useEffect(() => {
    if (reveal) refs.current.get(reveal.key)?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [reveal]);

  return (
    <table className="rb">
      <caption className="sr-only">Roadbook: the route in stretches, with the steepest slope in each, which of the rule’s conditions it meets, and whether it is flagged.</caption>
      <thead>
        <tr><th scope="col">km</th><th scope="col">Height<span className="rb-unit">, m</span></th><th scope="col">Steepest</th><th scope="col">Faces</th><th scope="col">Rule</th><th scope="col"><span className="sr-only">Status</span></th></tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const flag = r.flagId ? ev.flags.find((f) => f.id === r.flagId) : undefined;
          const expandable = r.kind !== 'plain';
          const isOpen = open === r.key;
          return (
            <Fragment key={r.key}>
              <tr
                ref={(n) => { if (n) refs.current.set(r.key, n); else refs.current.delete(r.key); }}
                className={`rb-row is-${r.kind}${selected === r.key ? ' is-selected' : ''}${isOpen ? ' is-open' : ''}`}
                onMouseEnter={() => onHover(r)} onMouseLeave={() => onHover(null)} onClick={() => onSelect(r)}
              >
                <th scope="row">
                  <button type="button" className="rb-km" onFocus={() => onHover(r)} onBlur={() => onHover(null)}
                    onClick={(e) => { e.stopPropagation(); onSelect(r); }}
                    aria-expanded={expandable ? isOpen : undefined} aria-controls={isOpen ? `ev-${r.key}` : undefined}
                    aria-label={`${km(r.from)}–${km(r.to)} km${r.kind === 'flag' ? ', flagged' : r.kind === 'steep' ? ', steep, not flagged' : ''}`}>
                    {expandable && <IconChevron />}
                    <span>{km(r.from)}<span className="rb-to">–{km(r.to)}</span></span>
                  </button>
                </th>
                <td className="rb-num"><span className="rb-from">{fmt(r.elevFrom)}<span className="rb-arrow">→</span></span>{fmt(r.elevTo)}</td>
                <td><SlopeCell slope={r.maxSlope} /></td>
                <td className="rb-face" title={`Faces ${dirName(r.aspect)}`}><IconFace aspect={r.aspect} /><span className="rb-face-code">{r.aspect}</span></td>
                <td className="rb-rule"><RuleMarks met={r.met} flagged={r.kind === 'flag'} /></td>
                <td className="rb-status">
                  {r.kind !== 'flag' && r.met.steep && r.met.aspect && r.met.height && <span className="tag tag-short" title="All three meet at one point only. A flag needs them over at least two points in a row.">One point</span>}
                  {r.kind === 'flag' && flag && <span className="tag tag-flag"><b className={`lvl lvl-${flag.bulletin.danger}`}>{flag.bulletin.danger}</b>Flagged</span>}
                  {r.kind === 'steep' && <span className="tag tag-steep">Steep</span>}
                </td>
              </tr>
              {expandable && isOpen && (
                <tr className={`rb-detail is-${r.kind}`} id={`ev-${r.key}`}>
                  <td colSpan={6}>
                    {flag ? <Evidence flag={flag} from={from} /> : (
                      <p className="rb-steep-note">
                        Up to {Math.round(r.maxSlope)}° facing {dirName(r.aspect)}, {fmt(r.elevMin)}–{fmt(r.elevMax)} m.{' '}
                        {named
                          ? <>The bulletin names {named.aspects.length ? listOf(named.aspects.map(dirName)) : 'no particular'} slopes{named.above != null ? ` above ${fmt(named.above)} m` : ''}, and this stretch is outside them, so the rules stay quiet. It is still steep.</>
                          : <>No bulletin covers this route today, so the rules can’t hold it against one. It is steep: judge it on the day.</>}
                      </p>
                    )}
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

/** Rows to hold the table's place while the terrain is read. */
export function RoadbookSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="rb-skeleton" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <div key={i} style={{ animationDelay: `${i * 60}ms` }}><i /><i /><i /><i /></div>)}
    </div>
  );
}
