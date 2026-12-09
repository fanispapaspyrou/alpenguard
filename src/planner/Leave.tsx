// Leave: the plan in your own words, who gets the alert, and the overdue timer.
// The timer is a plain comparison (return time + 15 min). No AI decides when it fires.
import { useCallback, useEffect, useState } from 'react';
import { useVoice } from '../lib/voice';
import { interpretPlan, type PlanResult } from '../lib/interpret';
import { AI, TOUR_DAY, type Plan } from '../lib/data';
import { alertTime, GRACE_MINUTES, type Evaluation } from '../lib/rules';
import { CONTACTS, toMin, hhmm, type RouteIn, type TourState } from '../lib/tour';
import { fmt, smsText } from '../components/fragments';

const km = (m: number) => (m / 1000).toFixed(2);

interface Props { route: RouteIn; ev: Evaluation | null; length: number | null; onGoToRoadbook: () => void }

export function Leave({ route, ev, length, onGoToRoadbook }: Props) {
  const [who, setWho] = useState('Giorgos');
  const [planText, setPlanText] = useState(AI.plan.input);
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [tour, setTour] = useState<TourState>('idle');
  const [clock, setClock] = useState(0);
  const [running, setRunning] = useState(false);
  const [closedAt, setClosedAt] = useState('');
  const [wasLate, setWasLate] = useState(false);
  const voice = useVoice(useCallback((t: string) => { setPlanText(t); setPlan(null); }, []));

  const p: Plan = plan?.plan ?? { depart: '', return: '', party: [], clothing: '', date: '' };
  const depart = p.depart || '08:00', ret = p.return || '14:00';
  const alertAt = alertTime(ret);
  // Minutes from midnight of the tour day. A return earlier than the departure is the next day,
  // so a tour back at 23:50 alerts at 00:05 the next day, not at once.
  const span = (dep: string, back: string) => {
    const d = toMin(dep), r = toMin(back) + (toMin(back) <= toMin(dep) ? 1440 : 0);
    return { d, r, a: r + GRACE_MINUTES };
  };
  const { d: depMin, r: retMin, a: alertMin } = span(depart, ret);
  const party = p.party.length ? p.party.join(', ') : 'nobody named';
  const flag = ev?.flags[0];

  // The simulated clock: ten minutes a second.
  useEffect(() => {
    if (tour !== 'active' || !running) return;
    const id = setInterval(() => setClock((c) => c + 1), 100);
    return () => clearInterval(id);
  }, [tour, running]);
  // The alert is a plain comparison, made while rendering the clock: past return time + 15 min, it fires.
  if (tour === 'active' && clock >= alertMin) { setTour('sent'); setRunning(false); }
  // A different route is a different tour.
  const [tourRoute, setTourRoute] = useState(route);
  if (tourRoute !== route) { setTourRoute(route); setTour('idle'); setRunning(false); }

  async function readPlan() { setBusy(true); const r = await interpretPlan(planText); setPlan(r); setBusy(false); return r; }
  async function start() {
    // Start from the plan just read, not from the values this render had before reading it.
    const read = !plan && planText.trim() ? await readPlan() : plan;
    setClock(toMin(read?.plan.depart || '08:00') - 5); setTour('active'); setRunning(true); setClosedAt('');
  }
  function checkIn() { setWasLate(tour === 'sent'); setClosedAt(hhmm(clock)); setTour('closed'); setRunning(false); }

  const st = voice.state;
  const live = st.kind === 'listening' || st.kind === 'recording';
  const voiceBusy = st.kind === 'loading' || st.kind === 'transcribing';
  const voiceLabel = st.kind === 'listening' ? 'Listening… tap to stop' : st.kind === 'recording' ? `Recording ${st.seconds} s · tap to stop` : st.kind === 'loading' ? `Preparing speech ${st.progress}%` : st.kind === 'transcribing' ? 'Writing it down…' : 'Speak it';
  const progress = Math.min(1, Math.max(0, (clock - depMin) / (alertMin - depMin)));

  return (
    <div className="lv">
      {!ev && (
        <div className="lv-first">
          <p>Check the route first, so the message your people get names the flagged stretches.</p>
          <button type="button" className="btn-ghost btn-small" onClick={onGoToRoadbook}>Go to the roadbook</button>
        </div>
      )}

      <section className="lv-block" aria-labelledby="lv-plan">
        <h2 id="lv-plan" className="lv-h">Your plan</h2>
        <label className="pf">
          <span>Your name</span>
          <input value={who} onChange={(e) => setWho(e.target.value)} autoComplete="given-name" />
        </label>
        <label className="pf">
          <span>When you leave, who with, what you wear, when you’ll be back</span>
          <textarea rows={3} value={planText} onChange={(e) => { setPlanText(e.target.value); setPlan(null); }} />
        </label>
        <div className="row">
          <button type="button" className="btn-ghost btn-small" onClick={readPlan} disabled={busy || !planText.trim()}>{busy ? 'Reading…' : 'Read the plan'}</button>
          {voice.supported && <button type="button" className={`btn-ghost btn-small${live ? ' is-live' : ''}`} onClick={live ? voice.stop : voice.start} disabled={voiceBusy} aria-live="polite">{voiceLabel}</button>}
        </div>
        {st.kind === 'error' && <p className="p-error" role="alert">{st.message}</p>}
        {(st.kind === 'recording' || st.kind === 'loading') && <p className="p-hint">Your voice becomes text on this device; the audio is never uploaded. The first time, a speech model (about 80 MB) downloads once.</p>}
        {plan && (
          <div className="lv-parsed" aria-live="polite">
            <dl>
              <div><dt>Leaves</dt><dd>{p.depart || '—'}</dd></div>
              <div><dt>Back by</dt><dd>{p.return || '—'}</dd></div>
              <div><dt>With</dt><dd>{party}</dd></div>
              <div><dt>Wearing</dt><dd>{p.clothing || '—'}</dd></div>
            </dl>
            <p className="p-hint">
              <span className={`src ${plan.source === 'cached-ai' ? 'src-cached' : 'src-test'}`}>{plan.source === 'cached-ai' ? 'Cached' : 'Offline'}</span>{' '}
              {plan.source === 'cached-ai' ? 'Read by the language model; this is its saved answer.' : 'Read by the offline parser; the live model is not connected yet.'}
              {plan.missing.length > 0 && ` Missing: ${plan.missing.join(', ')}. Where a time is missing, 08:00 and 14:00 stand in.`}
            </p>
          </div>
        )}
      </section>

      <section className="lv-block" aria-labelledby="lv-who">
        <h2 id="lv-who" className="lv-h">If you’re not back by {alertAt}</h2>
        <ul className="lv-contacts">
          {CONTACTS.map((c) => <li key={c.name}><b>{c.name}</b><span>{c.relation}</span><span className="src src-test">Test contact</span></li>)}
        </ul>
        <p className="p-hint">They get an SMS and an email with the route, the flagged stretches and what you wear. They decide whether to call 112; AlpenGuard never calls rescue itself.</p>
      </section>

      <section className="lv-block" aria-labelledby="lv-tour">
        <h2 id="lv-tour" className="lv-h">On the mountain</h2>
        {tour === 'idle' && <>
          <p className="p-body">{TOUR_DAY}. Leaves {depart}, back by {ret}. The alert fires at {alertAt}, {GRACE_MINUTES} minutes after your return time.</p>
          <div className="row"><button type="button" className="btn" onClick={start} disabled={busy}>Start the tour</button></div>
        </>}
        {tour !== 'idle' && (
          <div className={`lv-clock is-${tour}`}>
            <p className="lv-meta">{TOUR_DAY} · simulated clock, ten minutes a second</p>
            <p className="lv-time" aria-live="off">{hhmm(clock)}</p>
            <p className="lv-state" role="status">
              {tour === 'active' ? (clock < retMin ? `Waiting quietly. Alert at ${alertAt}.` : `Past ${ret}. Alert in ${alertMin - clock} min.`)
                : tour === 'sent' ? `Dossier sent to ${CONTACTS.map((c) => c.name).join(' and ')}.` : `Checked in at ${closedAt}.`}
            </p>
            <div className="lv-bar"><i style={{ transform: `scaleX(${tour === 'closed' ? 1 : progress})` }} /></div>
            <p className="lv-scale" aria-hidden="true"><span>Left {depart}</span><span>Back by {ret} · alert {alertAt}</span></p>
          </div>
        )}
        {tour === 'active' && (
          <div className="row">
            <button type="button" className="btn" onClick={checkIn}>I’m back</button>
            <button type="button" className="btn-ghost btn-small" onClick={() => setRunning(!running)}>{running ? 'Pause the clock' : 'Run the clock'}</button>
            <button type="button" className="btn-ghost btn-small" onClick={() => setClock(retMin - 2)}>Skip to {ret}</button>
          </div>
        )}
        {tour === 'closed' && <>
          <p className="p-body">Tour closed. The route, the plan and your contacts’ copy are deleted.{wasLate ? ' Your contacts get a second message: you are back.' : ' Nothing was sent.'}</p>
          <div className="row"><button type="button" className="btn-ghost btn-small" onClick={start}>Run the tour again</button></div>
        </>}
        {tour === 'sent' && (
          <div className="lv-dossier" aria-live="assertive">
            <div className="lv-sms">
              <p className="lv-meta">SMS to {CONTACTS[0].name} ({CONTACTS[0].relation}) · {alertAt}</p>
              <p className="p-body">{smsText({ who, ret, route: route.name, party: p.party, clothing: p.clothing, flag })}</p>
            </div>
            <div className="lv-mail">
              <p className="lv-meta">Email · {who} is overdue from a ski tour</p>
              <dl>
                <div><dt>Plan</dt><dd>{TOUR_DAY}, left {depart}, back by {ret}</dd></div>
                <div><dt>Route</dt><dd>{route.name}{length ? `, ${km(length)} km` : ''} (GPX attached)</dd></div>
                <div><dt>Flagged</dt><dd>{ev?.flags.length ? ev.flags.map((f) => `km ${km(f.from)}–${km(f.to)}, ${fmt(f.elevMin)}–${fmt(f.elevMax)} m, facing ${f.aspect}`).join('; ') : 'None'}</dd></div>
                <div><dt>Party</dt><dd>{who}, {party}</dd></div>
                <div><dt>Wearing</dt><dd>{p.clothing || 'not given'}</dd></div>
                <div><dt>What to do</dt><dd>Try to call {who}. If you can’t reach them, call 112 and read them this email.</dd></div>
              </dl>
            </div>
            <div className="row"><button type="button" className="btn" onClick={checkIn}>I’m back (late)</button></div>
          </div>
        )}
        <p className="p-hint">Simulated: nothing is sent. In AlpenGuard the timer runs on the server, so a flat battery or no signal doesn’t stop it.</p>
      </section>
    </div>
  );
}
