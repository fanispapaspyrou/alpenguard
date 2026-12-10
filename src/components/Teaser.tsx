// The landing page's bridge to the planner: what a check does, a real screenshot of one, and the way in.
// The full interactive check lives at /app/, where it runs on live data.
import planner from '../assets/planner.jpg';
import planner800 from '../assets/planner-800.jpg';

const STEPS: [string, string][] = [
  ['Pick a route', 'The live sample tour in Valais, or your own GPX file.'],
  ['Read the mountain', 'Slope and aspect every 25 m, today’s Swiss avalanche bulletin, and this week’s climbers’ reports, read by AI in their own language.'],
  ['See where they agree', 'Each flagged stretch opens onto the rules it met and the sources behind it, with their age.'],
];

export function Teaser() {
  return (
    <section className="teaser" id="demo" aria-labelledby="teaser-h">
      <div className="teaser-text">
        <h2 id="teaser-h">Check a route against today’s mountain</h2>
        <ol className="teaser-steps">
          {STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
        </ol>
        <div className="teaser-cta">
          <a className="btn" href="/app/">Open the planner</a>
          <a className="textlink" href="/app/?tour=replay">Or replay a February day on test data</a>
        </div>
      </div>
      <a className="teaser-shot" href="/app/" aria-label="Open the planner">
        <img src={planner} srcSet={`${planner800} 800w, ${planner} 1440w`} sizes="(max-width: 900px) 100vw, 58vw" width={1440} height={900} loading="lazy" decoding="async"
          alt="The route planner after a live check of Pointe de Drône: the roadbook on the left with one flagged stretch, km 3.67 to 3.77, and the 3D map on the right with the stretch marked high on the north-east slope" />
      </a>
    </section>
  );
}
