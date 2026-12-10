# AlpenGuard

**Avalanche route checks for ski touring.** AlpenGuard reads the slope every 25 m along your route and holds it against today's avalanche bulletin and this week's climbers' reports, read by AI in their own language. It flags the stretches where they agree and shows the evidence for each. And if you don't check in by your return time, it sends your route to the people you chose.

[![Live demo](https://img.shields.io/badge/live-alpenguard--theta.vercel.app-1f6f8b)](https://alpenguard-theta.vercel.app)
[![Route planner](https://img.shields.io/badge/route_planner-%2Fapp-0b1722)](https://alpenguard-theta.vercel.app/app/)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![React 19](https://img.shields.io/badge/React-19-149eca)
![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-3D_terrain-396cb2)
![Claude Haiku 5.5](https://img.shields.io/badge/Claude-Haiku_5.5-d97757)
![Tests](https://img.shields.io/badge/tests-54_passing-2e7d32)

<p align="center">
  <img src="docs/media/mountain.gif" alt="The opening scene: the sample tour's terrain rises as a cloud of points, then the camera moves through the route, the steep slopes, the bulletin and the flagged stretch" width="100%">
</p>

**Try it:** [the story](https://alpenguard-theta.vercel.app) · [the live route planner](https://alpenguard-theta.vercel.app/app/) · [a replay of a February day](https://alpenguard-theta.vercel.app/app/?tour=replay) (test data, always shows a flag)

A student prototype by **Fanis Papaspyrou**.

---

## The problem

The night before a ski tour, you check whether tomorrow's route is safe. The answer is spread over three apps in three languages:
- **The avalanche bulletin** says which slopes are dangerous: their direction, their height, the danger level.
- **The route** sits in another app, which can tell you how steep each part is.
- **Other climbers' reports** from the last two days are written in French, German or Italian.

You join the dots yourself, often late at night. Most avalanche deaths happen to people who checked something, just not all of it at once.

## What AlpenGuard does

<table>
  <tr>
    <td width="62%"><img src="docs/media/planner.jpg" alt="The route planner after a live check of Pointe de Drône: the roadbook with one flagged stretch, and the 3D map with slope-angle colours and the stretch marked"></td>
    <td width="38%"><img src="docs/media/phone.jpg" alt="The planner on a phone: the 3D map, the elevation profile with the flagged stretch, and the route summary"></td>
  </tr>
  <tr>
    <td><b>One screen.</b> The route as a roadbook, km by km, beside a 3D map and the elevation profile. Hover a row and the same stretch lights up on the map and the profile.</td>
    <td><b>Works on a phone,</b> where the check is often made.</td>
  </tr>
</table>

<p align="center"><img src="docs/media/evidence.jpg" alt="A flagged stretch opened: the three rules it met (34°, faces north-east, 2,535–2,600 m), today's SLF bulletin text, and whether any climber's report backs it up" width="100%"></p>

**Every flag shows its evidence:** the rules it met, the bulletin behind it and how old it is, and the climber's report if one is close enough.

## How it works

```mermaid
flowchart LR
  GPX[Your route<br/>GPX] --> T[Terrain<br/>slope + aspect every 25 m<br/><i>Web Worker</i>]
  B[SLF bulletin<br/>today, CAAML] --> R{Rules engine}
  C[Camptocamp<br/>outings, last 2 days] --> AI[Claude Haiku 5.5<br/>reads each report<br/><i>structured JSON</i>] --> R
  T --> R
  R --> F[Flagged stretches<br/>with their evidence]
```

1. **Terrain.** The browser downloads elevation tiles and computes slope and aspect every 25 m along the route (Horn's method, in a Web Worker).
2. **Bulletin.** A server function finds the Swiss warning region the route crosses and returns today's SLF bulletin: danger level, avalanche problems, aspects and heights.
3. **Reports.** Recent ski-touring outings near the route come from Camptocamp, the Alps' climbing community site.
4. **Reading.** Claude Haiku 5.5 reads each report in its own language and returns structured facts: warning signs from a fixed list, height, aspect, and a one-line summary. The output is validated before use.
5. **Rules.** Plain, tested code flags a stretch when it is 30° or steeper, faces an aspect the bulletin names, and lies at a height it names. A report within 500 m and 48 h adds weight.

### Three principles

- **It never says a slope is safe.** No flag means the rules found nothing to say, and the page says so.
- **The AI reads; the rules decide.** The model turns text into facts. It never decides what gets flagged.
- **Every flag shows its source and age:** which bulletin, which report, in which language, how many hours old.

## Engineering highlights

- **Live data with no backend to run.** Three small Vercel functions (`api/`) serve the bulletin, the reports and the AI reading. `npm run dev` serves the same functions through a Vite middleware.
- **AI that is cheap and hard to abuse.**
  - The server fetches report text itself, so nobody can send the model their own text.
  - It reads only recent ski tours, and each reading is cached for a week at the CDN.
  - Concurrent requests for the same report are merged.
  - Per-address and daily limits apply.
  - A typical check costs well under one cent.
- **Measured AI.** `scripts/eval-read.ts` scores the reader on 15 hand-labelled reports in French, German, Italian and English: 15/15 on three runs, with 100% precision and recall.
- **Terrain in the browser.**
  - Slope bands on the map come from a MapLibre custom protocol that computes the angle from elevation tiles in a worker pool.
  - The route profile is computed in a Web Worker, with progress as it runs.
- **Honest about licences.** Camptocamp outings are CC BY-NC-ND, so the page shows each author's words unchanged, with credit and a link, and the AI's facts beside them. It never shows a translation.
- **Tested and accessible.**
  - 54 unit tests cover the rules engine, terrain maths, the roadbook, GPX parsing and the server functions.
  - axe finds no violations on the planner at phone and desktop widths.
  - The keyboard works throughout: tab lists and an expandable table.

## What is live and what is test data

| Part | Route planner (live) | Landing page and February replay |
|---|---|---|
| Terrain, slope, aspect | **Live**, from AWS elevation tiles | **Live** |
| Avalanche bulletin | **Live**, Swiss SLF bulletin (Switzerland only) | Test data in the EAWS CAAML v6 shape |
| Climbers' reports | **Live**, Camptocamp outings from the last 2 days | Test data shaped like Camptocamp outings |
| AI reading | **Live**, Claude Haiku 5.5 | Saved model answers |
| Rules engine | **Live**, `src/lib/rules.ts` | Same code |
| Overdue alert | Simulated clock; nothing is sent | Simulated |

The live sample tour is **Pointe de Drône, north side**, from Bourg-Saint-Bernard (Valais). Its track is drawn on the terrain model from the Camptocamp route description; it isn't a recorded GPS track. Outside Switzerland there is no live bulletin, so the planner lists steep ground and flags nothing.

## Run it

```bash
npm install
cp .env.example .env    # add your ANTHROPIC_API_KEY (server-side only)
npm run dev             # landing page at http://localhost:5173, planner at /app/
npm test                # 54 tests
npm run build           # static site in dist/; Vercel deploys api/ as functions
node --env-file=.env scripts/eval-read.ts   # score the AI reader
```

Without a key the planner still runs: the reader reports that it isn't configured, and any warning signs the report's author ticked still count.

**Cost control.** Set a monthly spend limit in the Claude Console. It is the hard ceiling; the limits in code are soft by design, because the project uses no extra services.

## Project structure

```
api/                 Vercel functions: bulletin, reports, read (+ _lib: SLF, Camptocamp, Claude, guard)
src/planner/         The route planner: roadbook, map, profile, check-in
src/components/      The landing page: story, 3D scenes, rules, comparison
src/lib/             Rules engine, terrain maths, GPX parsing, workers
scripts/             Data and tour generation, the AI evaluation
```

## Limits and next steps

- **Bulletin coverage:** the live bulletin covers Switzerland only. The EAWS regions publish the same CAAML format, and Tyrol's is open.
- **Report location:** Camptocamp gives one point per outing, often the summit, so a report rarely falls within 500 m of a flagged stretch.
- **Overdue alert:** it is simulated. A real one needs a scheduler and SMS and email delivery.
- **AI evaluation:** the test set is small and hand-written. A set of labelled real outings would give a figure worth quoting.

## Stack

Vite · React 19 · TypeScript · MapLibre GL JS (3D terrain, custom slope protocol) · maplibre-contour · three.js (the opening point-cloud scene) · Turf · Vercel Functions · Anthropic SDK (Claude Haiku 5.5, structured outputs) · @huggingface/transformers (on-device speech for the spoken plan) · GSAP · Lenis · Vitest · Playwright + axe. Type: Newsreader and Hanken Grotesk.

## Credits and licences

- **Avalanche bulletin:** WSL Institute for Snow and Avalanche Research SLF, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Climbers' reports and the sample route description:** [Camptocamp](https://www.camptocamp.org). Outings are CC BY-NC-ND 3.0 and routes CC BY-SA 3.0, each credited and linked where shown.
- **Elevation:** Mapzen Terrain Tiles on AWS.
- **Photographs:** Wikimedia Commons and Flickr, CC BY and CC BY-SA, listed in `src/data/credits.json` and credited in the page footer.
