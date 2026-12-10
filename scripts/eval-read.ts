// Measures how well the report reader finds warning signs. Fifteen short reports, written for this test in the
// styles and languages of real Camptocamp outings, each labelled by hand with the signs it states.
// Run: node --env-file=.env scripts/eval-read.ts   (calls Claude Haiku 5.5 fifteen times, well under $0.01)
import { readReport, SIGNALS } from '../api/_lib/read.ts';

type S = (typeof SIGNALS)[number];
const CASES: { text: string; expect: S[]; elevation?: number }[] = [
  { text: 'Montée par le versant nord. Vers 2400 m, fissures qui partent sous les skis et un whoumpf net. Demi-tour.', expect: ['shooting cracks', 'whumpf'], elevation: 2400 },
  { text: 'Super poudre, 20 cm de fraîche sur fond dur. Aucun signe d’instabilité observé.', expect: [] },
  { text: 'Plaques à vent sous la crête, neige soufflée très présente au-dessus de 2600 m. Coulée récente dans le couloir est.', expect: ['wind slab', 'recent avalanche'], elevation: 2600 },
  { text: 'Neige cartonnée ou poudre tassée. Jour blanc, éclaircies l’après-midi.', expect: [] },
  { text: 'Plus de 50 cm de neige fraîche depuis hier, trace profonde. Purges spontanées sur les pentes raides.', expect: ['heavy new snow', 'recent avalanche'] },
  { text: 'Bis 2000 m guter Pulver im Wald. Oberhalb windgepresst, keine Alarmzeichen bemerkt.', expect: [] },
  { text: 'Beim Queren ein deutliches Wumm-Geräusch auf 2300 m, danach Risse im Schnee. Wir sind umgekehrt.', expect: ['whumpf', 'shooting cracks'], elevation: 2300 },
  { text: 'Frische Triebschneeansammlungen in Rinnen und hinter Geländekanten, Nordhänge.', expect: ['wind slab'] },
  { text: 'Starke Erwärmung am Nachmittag, Nassschneerutsche aus den Sonnenhängen. Früh starten!', expect: ['rapid warming', 'recent avalanche'] },
  { text: 'Neve dura e crostosa sulla cresta. Vista una piccola valanga spontanea sulla parete nord.', expect: ['recent avalanche'] },
  { text: 'Ottime condizioni, neve trasformata. Nessun segnale di pericolo.', expect: [] },
  { text: 'Fessure da scivolamento (bocche di balena) sui pendii erbosi sotto i 2000 m.', expect: ['glide cracks'] },
  { text: 'Great day. Wind-loaded slopes on the north-east side above 2,700 m, we stayed on the ridge. No cracking or collapsing.', expect: ['wind slab'], elevation: 2700 },
  { text: 'Rain up to 2,200 m overnight, then a hard crust. Snowpack felt stable.', expect: ['rapid warming'] },
  { text: 'Couloir NNE en bon état, neige dure en haut. Pas de signe d’alerte, mais pentes à 40° engagées.', expect: [] },
];

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
let exact = 0, tp = 0, fp = 0, fn = 0, elevOk = 0, elevN = 0;
const t0 = Date.now();
const results = await Promise.all(CASES.map((c, i) => readReport(1000 + i, c.text)));
results.forEach((r, i) => {
  const c = CASES[i];
  if (!r.ok) { fn += c.expect.length; console.log(`✗ ${i + 1}: no reading (${r.reason})`); return; }
  const got = r.reading.signals;
  tp += got.filter((s) => c.expect.includes(s)).length;
  fp += got.filter((s) => !c.expect.includes(s)).length;
  fn += c.expect.filter((s) => !got.includes(s)).length;
  if (same(got, c.expect)) exact++;
  if (c.elevation) { elevN++; if (r.reading.elevation_m === c.elevation) elevOk++; }
  console.log(`${same(got, c.expect) ? '✓' : '✗'} ${i + 1}: expected [${c.expect.join(', ')}], read [${got.join(', ')}]${c.elevation ? `, height ${r.reading.elevation_m ?? '—'}` : ''}`);
});
const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : 'n/a');
console.log(`\nExact match ${exact}/${CASES.length} · precision ${pct(tp, tp + fp)} · recall ${pct(tp, tp + fn)} · heights ${elevOk}/${elevN} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
