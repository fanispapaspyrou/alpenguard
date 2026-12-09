---
name: AlpenGuard
description: An avalanche-route assistant that reads the ground and shows its sources; a clear winter morning in two modes, persuade and operate.
colors:
  snow-ground: "#eef2f5"
  paper: "#f9fbfc"
  frost-surface: "#e2e9ee"
  frost-surface-deep: "#d5dee5"
  glacier-ink: "#0b1722"
  slate-muted: "#4a5866"
  glacier-teal: "#1f6f8b"
  glacier-teal-deep: "#185a71"
  accent-ink: "#ffffff"
  ui-line: "rgba(11, 23, 34, 0.12)"
  scrim: "rgba(6, 14, 22, 0.5)"
  eaws-1-low: "#ccff66"
  eaws-2-moderate: "#ffff00"
  eaws-3-considerable: "#ff9900"
  eaws-4-high: "#ff0000"
  eaws-5-very-high: "#9e0000"
  flag-orange: "#ff9900"
  flag-ink: "#8a4a00"
  flag-tint: "#fff3e0"
  flag-band: "rgba(255, 153, 0, 0.2)"
  steep-ink: "#7a5900"
  select-tint: "rgba(31, 111, 139, 0.09)"
  select-band: "rgba(31, 111, 139, 0.18)"
  neutral-bar: "#8d9cab"
  error-red: "#a3271b"
typography:
  display:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(5.5rem, 17.5vw, 18rem)"
    fontWeight: 300
    lineHeight: 0.86
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(2.5rem, 1.4rem + 3.6vw, 4.75rem)"
    fontWeight: 300
    lineHeight: 1
    letterSpacing: "-0.035em"
  lead:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(1.375rem, 1.1rem + 0.9vw, 2.0625rem)"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(1.125rem, 1.05rem + 0.3vw, 1.3125rem)"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "clamp(0.8125rem, 0.79rem + 0.1vw, 0.875rem)"
    fontWeight: 500
    lineHeight: 1.4
  planner-clock:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  planner-title:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  planner-verdict:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "1.375rem"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  planner-figure:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  planner-quote:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.45
  planner-body:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  planner-cell:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  planner-label:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.45
rounded:
  none: "0px"
  mark: "1px"
  data: "2px"
  fragment: "3px"
  plate: "6px"
spacing:
  page-margin: "clamp(20px, 5vw, 72px)"
  section-gap: "clamp(112px, 12vw, 192px)"
  gutter: "24px"
  planner-pad: "24px"
  planner-row: "44px"
  planner-bar: "56px"
  planner-tabs: "48px"
  planner-panel: "568px"
components:
  button-primary:
    backgroundColor: "{colors.glacier-teal}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.none}"
    padding: "0 22px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.glacier-teal-deep}"
  button-ghost:
    backgroundColor: "{colors.frost-surface}"
    textColor: "{colors.glacier-ink}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.frost-surface-deep}"
  button-small:
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "40px"
  source-badge-live:
    textColor: "{colors.glacier-teal}"
    typography: "{typography.planner-label}"
    rounded: "{rounded.data}"
    padding: "1px 6px"
  source-badge-test:
    backgroundColor: "{colors.frost-surface}"
    textColor: "{colors.glacier-ink}"
    typography: "{typography.planner-label}"
    rounded: "{rounded.data}"
    padding: "1px 6px"
  source-badge-cached:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.slate-muted}"
    typography: "{typography.planner-label}"
    rounded: "{rounded.data}"
    padding: "1px 6px"
  eaws-level-box:
    rounded: "{rounded.data}"
    typography: "{typography.planner-label}"
    size: "20px"
  roadbook-row:
    textColor: "{colors.glacier-ink}"
    typography: "{typography.planner-cell}"
    height: "{spacing.planner-row}"
  roadbook-row-flag:
    backgroundColor: "{colors.flag-tint}"
  roadbook-row-selected:
    backgroundColor: "{colors.select-tint}"
  rule-mark:
    rounded: "{rounded.mark}"
    size: "8px"
  rule-mark-met:
    backgroundColor: "{colors.glacier-ink}"
    rounded: "{rounded.mark}"
    size: "8px"
  rule-mark-met-flag:
    backgroundColor: "{colors.flag-orange}"
    rounded: "{rounded.mark}"
    size: "8px"
  tag-one-point:
    textColor: "{colors.slate-muted}"
    typography: "{typography.planner-label}"
  tag-steep:
    textColor: "{colors.steep-ink}"
    typography: "{typography.planner-label}"
    rounded: "{rounded.data}"
    padding: "1px 6px"
  planner-tab:
    textColor: "{colors.slate-muted}"
    typography: "{typography.planner-body}"
    height: "{spacing.planner-tabs}"
    padding: "0 12px"
  planner-input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.glacier-ink}"
    rounded: "{rounded.data}"
    padding: "10px 12px"
---

# Design System: AlpenGuard

## Overview

**Creative North Star: "The Clear Winter Morning"**

One world, two modes. The landing page persuades: a fluid type scale led by Newsreader at light weights, huge quiet headlines, snow-grey ground, one dark night chapter, real photographs and a 1913 ski map. The route planner at `/app/` operates: the same ground, ink and teal, but one UI face (Hanken Grotesk), a fixed rem scale, 44px rows, square 2px corners and 1px ink-tinted rules instead of cards. Newsreader stays in the planner only where a human voice speaks: the verdict sentence and climbers' quoted words.

Colour is restrained and every hue has a job. Glacier teal means action and selection. EAWS orange means a flag. The five EAWS danger colours are data and appear only inside product UI (the planner and the landing page's `[data-ui]` fragments), never as decoration. Danger is never carried by colour alone: every level box shows its number and every flag says "Flagged".

The planner reads a route like a rally roadbook: km-by-km rows of what the ground is doing, with the map and the elevation profile answering the row. Honesty is part of the visual system, not just of the copy: every source wears a badge saying how live it is, every flag opens onto the rule trace that raised it, and the empty result says "No flag doesn't mean safe."

**Key Characteristics:**
- Snow-white paper on a cool grey ground; glacier ink text; one teal accent.
- Persuade mode: fluid clamp() scale, Newsreader 300 for display and headlines.
- Operate mode: fixed rem scale (ratio about 1.125), Hanken Grotesk, tabular figures.
- Square corners: 0 on buttons, 2px on planner data, 6px only on landing plates.
- Flat. Depth comes from tone (paper on ground) and 1px rules; one soft lift for floating map tools.
- The linked stretch: a roadbook row, the map and the profile light the same stretch together.

## Colors

A cold, high-key winter palette with one teal voice and an orange that only ever means "the data agree with the bulletin's risk here".

### Primary
- **Glacier Teal** (glacier-teal): primary buttons, focus rings, text selection, the active tab underline, met conditions in the rule trace, the progress bar, the "Live" badge outline, and the lit stretch on map and profile. Hover deepens to **Glacier Teal Deep**.

### Secondary
- **Flag Orange** (flag-orange): the flagged stretch on the map, profile bands (at 20% as flag-band), the sent-alert progress bar, and the landing page's "AlpenGuard" coverage strip. Its text form is **Flag Ink** (flag-ink), used for flag counts, the verdict's emphasis and warning-sign chips; its background form is **Flag Tint** (flag-tint) behind flagged rows.

### Tertiary
- **EAWS danger scale** (eaws-1-low to eaws-5-very-high): the official European scale, used only in the level box beside the level's number and name. Levels 4 and 5 take white text.
- **Steep Ink** (steep-ink): the outlined "Steep" tag on rows that are steep but outside the bulletin's aspects and elevations. Quiet on purpose; it is not a flag.
- **Slope-band colours**: the four map slope bands (defined in `src/lib/slope-bands`) fill the roadbook's slope bars and the map legend; below the first band the bar is Neutral Bar grey.

### Neutral
- **Snow Ground** (snow-ground): page background in both modes, row hover, inset asides.
- **Paper** (paper): the planner's panel, bar, tabs and sticky table heads; landing plates.
- **Frost Surface / Frost Surface Deep**: ghost buttons and their hover, the "Test data" badge, empty tracks, the profile's ground fill, input borders.
- **Glacier Ink** (glacier-ink): all text, the route line, the footer and the night chapter, the SMS preview.
- **Slate Muted** (slate-muted): hints, column heads, metadata, the alternative route's dashed line.
- **UI Line** (ui-line): every 1px rule and divider.
- **Error Red** (error-red): error messages only.

### Named Rules
**The One Voice Rule.** Teal is for action and selection, nothing else. A teal element can be pressed, is focused, or is the thing you picked.

**The Colour Has a Job Rule.** Orange means flagged. EAWS colours mean a danger level and appear only inside product UI with the number beside them. No hue is decoration.

## Typography

**Display Font:** Newsreader (with Georgia, serif), optical sizing on
**Body Font:** Newsreader on the landing page; Hanken Grotesk (with system-ui) in the planner
**Label/UI Font:** Hanken Grotesk, weights 400/500/600

**Character:** A light, literary serif that speaks in sentences, paired with a plain grotesque that does the counting. The serif persuades and quotes; the grotesque measures.

### Hierarchy
- **Display** (300, clamp 5.5rem to 18rem, 0.86): the wordmark-sized name in the opening scene only.
- **Headline** (300, clamp 2.5rem to 4.75rem, 1.0): landing section headings.
- **Lead** (400, clamp 1.375rem to 2.0625rem, 1.3): the one line under a heading, toll and fact figures.
- **Body** (400, clamp 1.125rem to 1.3125rem, 1.55): landing prose, 38 to 56ch.
- **Label** (Hanken 500, about 0.8125 to 0.875rem): landing navigation, captions, credits, table heads.
- **Planner clock** (Hanken 600, 2.5rem, tabular): the Leave tab's return-time clock.
- **Planner title** (Hanken 600, 1.375rem): the route name.
- **Planner verdict** (Newsreader 400, 1.375rem, 1.35): the result sentence and the empty-state lede.
- **Planner figure** (Hanken 600, 1.125rem, tabular): route stats; section heads in Leave.
- **Planner quote** (Newsreader 400, 1.125rem): climbers' reports, translated or original.
- **Planner body / cell / label** (Hanken; 1rem, 0.875rem tabular, 0.8125rem): prose, table cells and lists, column heads and badges.

### Named Rules
**The Two Modes Rule.** Persuading surfaces use the fluid `--step-*` scale; operating surfaces use the fixed `--t-*` scale. Don't mix the two on one surface.

**The Human Voice Rule.** In the planner, Newsreader appears only when a sentence is spoken to you (the verdict) or by someone (a climber's quote). Everything you count or scan is Hanken Grotesk with tabular figures.

## Layout

**Landing (Persuade).** One pair of fluid page margins (page-margin) and a 12-column grid with 24px gutters; text sits on two shared left edges (columns 1 and 7 or 9). Sections are separated by a large fluid gap (section-gap, 96px on phones). The opening scene is a 500svh scroll stage with a sticky canvas. Breakpoints: 1080px (two columns collapse, the map moves above the steps) and 700px (single column).

**Planner (Operate).** A full-height app shell: a 56px top bar, then a 568px paper panel on the left (480px under 1100px) and the ground on the right: the 3D map filling the height with the elevation profile docked along its bottom. The panel scrolls on its own: route header and stats, the sources strip, sticky tabs (48px), then the roadbook table with sticky column heads. Rows are 44px; panel padding is 24px (16px under 900px). Under 900px the page scrolls instead: the map (46svh) and profile sit above the panel, and the bar, tabs and table heads stack as sticky layers. Under 560px secondary columns (from-height, unit, face code) drop out.

**The Map Answers the Row Rule.** The roadbook leads and the map answers. Never float a result card over a giant map.

## Elevation & Depth

Flat by default. Depth comes from tone (paper panel on snow ground, ink footer and night chapter) and from 1px ink-tinted rules. Landing photographs carry a neutral scrim gradient under text. The only shadow is a soft two-layer lift for controls that float over the map.

### Shadow Vocabulary
- **Map lift** (`box-shadow: 0 1px 2px rgba(11, 23, 34, 0.12), 0 4px 12px rgba(11, 23, 34, 0.08)`): the planner's map toolbar and the map's zoom controls. Nothing in the panel is lifted.
- **Inset outline** (`box-shadow: inset 0 0 0 1px currentColor` or a token colour): badges and tags draw their outline as an inset shadow so nothing shifts.
- **Tab underline** (`box-shadow: inset 0 -2px 0 var(--accent)`): the selected tab.

### Named Rules
**The No Cards Rule.** The planner separates with rules and tone, not boxes. Rows, lists and the evidence trace sit on paper between 1px lines.

## Shapes

Square. Buttons have no radius at all. The roadbook's 8px rule marks take a 1px corner. Planner data elements (badges, level boxes, tags, inputs, tracks, asides, the map toolbar) use a 2px corner, just enough to stop them looking cut. Landing product fragments and map labels use 3px; landing plates (the demo map, flag card, story beats) use 6px. Round shapes appear only where the thing is round: map markers and the scroll-progress dots. Planner icons are drawn on one 16px grid with a 1.5px round-capped stroke, inline SVG only.

## Components

### Buttons
Square, flat, one fill.
- **Shape:** no radius (0px).
- **Primary:** glacier teal fill, white text, Hanken 500 1rem, 48px tall, 22px side padding. One per view: "Check the route", "Start the tour", "I'm back".
- **Ghost:** frost surface fill, ink text, 44px tall; hover moves to Frost Surface Deep. In the planner most actions are small ghosts (40px, 0.875rem) with a 16px icon.
- **Hover / Active:** hover changes fill only (pointer devices); press scales to 0.97 over 140ms; disabled drops to 60% opacity.
- **Text link (linkish):** underlined Hanken 0.875rem, turns teal on hover. Used for secondary toggles like "Show the French original".

### Source Badges
The honesty device for provenance. The word carries the meaning; the style only repeats it.
- **Live:** teal text with a 1px teal inset outline.
- **Test data / Test contact / Demo clock / Offline:** ink text on Frost Surface.
- **Cached:** muted text on paper with a Frost Surface Deep outline.
- **Style:** Hanken 600 0.8125rem, 1px 6px padding, 2px corners. Every source line in the planner (terrain, bulletin, reports, AI reading, contacts) carries one, beside its age.

### EAWS Level Box
A 20px square in the scale's own colour with the level number in Hanken 600, always followed by the level's name ("3 Considerable"). Inside a flagged row's status it reads as box + "Flagged".

### Tabs
Text tabs on paper, Hanken 600 1rem, muted at rest, ink on hover; the selected tab is ink with a 2px teal underline. A flag count sits in a Flag Tint chip.

### Inputs / Fields
Paper fill, 1px Frost Surface Deep border, 2px corners, 10px 12px padding, Hanken 1rem. Hover darkens the border to muted; focus draws a 2px teal outline and a teal border. Caret is teal.

### Navigation
Planner: a 56px paper bar with the wordmark (Hanken 600, back to the landing page), the tour name after a 1px divider in muted text, the demo clock and Export on the right. Landing: a transparent Hanken bar over the opening scene, muted links that turn ink on hover, a small primary button; links hide under 700px.

### The Roadbook (signature)
A table, one 44px row per stretch: km range (bold start, muted end), height from and to, the steepest slope as a number beside a 6px bar coloured by slope band with a hairline at 30°, a face arrow pointing downhill, the rule marks, and a status. Flagged rows sit on Flag Tint and carry the level box and "Flagged"; steep-but-quiet rows carry the outlined Steep tag; an unflagged row where a single sample meets all three conditions carries a muted "One point" tag (Hanken 500, muted, no outline); plain rows are indented with no chevron. Hover tints the row Snow Ground; selection tints it teal (select-tint). Expandable rows rotate their chevron 90° and open beneath.

**The Linked Stretch Rule.** Hovering, focusing or selecting a roadbook row lights the same stretch on the map (a 24px teal band under the route line) and on the profile (a teal select-band over the km range). Picking a stretch on the map, the profile or the verdict scrolls its row into view. Any new view of the route joins this link.

### Rule Marks
Three 8px squares in a row (1px corners, 3px gaps) in their own narrow roadbook column, one per condition of the rule, always in this order: 30° or steeper, an aspect the bulletin names, a height it names. A filled square means at least one sample in the row meets that condition together with the others. It is ink on most rows and Flag Orange on a flagged row. An unmet condition is an empty square with a 1px Neutral Bar inset outline. The marks carry an accessible label and title spelling out each condition, met or not. A legend line above the table (Hanken 1rem, muted, with a sample set of marks) explains them: "All three over at least two points in a row is a flag."

**The Marks Don't Grade Rule.** The marks only show the rules engine's own comparisons (`row.met` from the roadbook builder). They never score, rank or colour a row as safer or riskier; only the flag itself turns them orange.

### Rule Trace and Evidence
A flagged row opens onto evidence: first the rule trace, one line per condition, with a teal check when met and a muted dash when open (an absent climber report reads "Not needed to flag; it would have added weight."). Then a definition list of sources (Bulletin, Climbers), each with its badge, author or region, and age in hours; quotes are set in Newsreader with a toggle to the original language; warning signs appear as small Flag Ink chips. A steep-not-flagged row opens onto one sentence explaining why the rules stay quiet, ending "It is still steep."

### Verdict and Empty Result
The verdict is one Newsreader sentence with the flagged stretch as an underlined Flag Ink link that jumps to the row. When the rules raise nothing, the hint "No flag doesn't mean safe. It means the rules found nothing to say." is always shown. This sentence also appears in the landing demo and flag card; it is part of the system, not page copy.

### Elevation Profile
A 104px SVG docked under the map: Frost Surface ground, a 1.5px ink line, slope-band fills, Flag Band over flagged km, select-band over the lit stretch, a teal cursor and a tabular readout. Crosshair cursor; clicking picks the stretch.

## Do's and Don'ts

### Do:
- **Do** use the fixed `--t-*` scale and Hanken Grotesk with tabular figures for anything counted in the planner.
- **Do** pair every EAWS colour with its number and name, and every flag with the word "Flagged".
- **Do** give every data source a Live, Test data or Cached badge and its age.
- **Do** show the rule trace for every flag, including the conditions that were not met.
- **Do** show the three rule marks on every roadbook row, in the fixed order slope, aspect, height, with the legend above the table.
- **Do** keep "No flag doesn't mean safe" wherever a check can come back empty.
- **Do** light the same stretch on the roadbook, the map and the profile from any one of them.
- **Do** keep planner corners at 2px and buttons square (0px).
- **Do** respect prefers-reduced-motion: entrances (260ms, ease-out `cubic-bezier(0.23, 1, 0.32, 1)`) and the skeleton breathing turn off.

### Don't:
- **Don't** use EAWS danger colours outside product UI, or as decoration.
- **Don't** use teal for anything that is not an action, focus or a selection.
- **Don't** write that a slope or route is safe, in copy or in a state's styling (no green "all clear").
- **Don't** put cards in the planner panel; separate with 1px rules and tone.
- **Don't** float a result card over a full-bleed map; the roadbook leads.
- **Don't** set planner UI in Newsreader beyond the verdict and quotes.
- **Don't** turn the rule marks into a score, a traffic light or a count of risk; they repeat the rules' comparisons and nothing more.
