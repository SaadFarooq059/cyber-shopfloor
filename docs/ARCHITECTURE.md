# Architecture

A plain-English tour of the Cyber Shopfloor Simulator codebase: what lives where, how content becomes screens,
and how to add a company, a scenario or a resource. `SPEC.md` is the source of truth for scope and behaviour;
`CONTRIBUTING.md` has the content rules and the checks to run. This file explains how the code fits together.

## The big picture

The simulator is a **static website**. `npm run build` turns it into plain HTML, CSS and JavaScript in `out/`,
which any web server can host. There is no backend or database, and nothing a learner types leaves their browser.

Three ideas run through the whole codebase:

1. **Content is data, not code.** Companies, scenarios, module wording, learning-aid references, statistics and
   resources are JSON files in `content/`. Components never contain scenario text.
2. **Any company works.** Scenarios name roles ("the materials supplier", "an office PC"), never real things. When a
   learner picks a company model, those roles are filled from that company's JSON. Adding a company needs no
   code changes.
3. **Engines are pure.** Scoring, scenario runs, effects timing, factory layout, readiness and report building
   are plain TypeScript functions with no React. They are unit tested, and the screens only display what the
   engines work out.

```
content/*.json ──(Zod, at build time)──► lib/content/load.ts ──► server components (app/)
                                                                   │
                                                                   ▼
                                    ContentProvider (client) ──► screens (components/)
                                                                   │  read and write
                                                                   ▼
                                                 progress store (Zustand + localStorage)
                                                 own companies (IndexedDB)
```

## Folder by folder

### `app/` — routes

Next.js App Router pages, one folder per URL. Pages are thin: they load content at build time and hand it to a
component in `components/`.

| Route | What it is |
|---|---|
| `/` | Landing page: hero, site status, company picker, modules |
| `/company` | The factory to explore (3D, or a 2D floor plan) |
| `/awareness`, `/awareness/[scenarioId]` | Module A: scenario list and the scenario player (one static page per scenario, from `generateStaticParams`) |
| `/essentials`, `/essentials/scope`, `/controls`, `/questionnaire` | Module B: intro, B1 scope, B2 fixes, B3 questionnaire preparation |
| `/plus`, `/plus/prepare`, `/assessment`, `/retest` | Module C (Cyber Essentials Plus) |
| `/debrief`, `/action-sheet` | Session summary and the printable action sheets |
| `/facilitator` | Trainer mode: playlist, presenter view, keyboard shortcuts |
| `/my-company`, `/my-company/readiness` | "Your own company": create, import, export, delete; readiness answers |
| `/report` | Readiness report (A4 print, .xlsx, JSON) |
| `/danzell` | Danzell question set readiness and workbook |
| `/resources` | Official NCSC and IASME resources |
| `/about` | About, disclaimer, credits |

`app/layout.tsx` wraps every page: fonts, the theme script (applies the saved light or dark theme before first
paint), the site header and footer, and `ContentProvider`. `app/globals.css` holds **every design token**
(colours, type, radius, motion) for light and dark themes, plus the shared component classes (`btn`, `card`,
`badge`, `secnum` and so on). The look is factory safety signage: safety yellow, black and white, with red,
orange and green kept for status. See the README "Design system" section.

### `content/` — everything the learner reads

| File or folder | What it holds |
|---|---|
| `companies/*.json` | The company models the app loads, in the internal shape. **Generated: don't edit by hand.** |
| `source/*.json` | Company JSON exactly as supplied by its author. Never edited. |
| `overrides/<id>.json` | Corrections to a supplied company, applied on import |
| `templates/company.template.json` | The shape to fill in for a new company |
| `scenarios/*.json` | Module A scenarios (A1–A6), one file each |
| `essentials.json` | Module B wording: intro, scope guidance, controls, questionnaire preparation |
| `plus.json` | Module C wording: the five Plus tests, evidence, assessor lines |
| `action-sheets.json` | Action sheet prompts and prefill templates |
| `learning-aid-refs.json` | Learning notes by ID (`AW-02`, `CE-03`…): short summaries the feedback links to |
| `stats.json` | Statistics, each with a named, dated source (none are shown without one) |
| `own.json` | "Your own company" wording: form hints, readiness questions, fix options |
| `danzell.json` | Danzell section structure, matching keywords and automatic-fail topics (no IASME question text) |
| `resources.json` | Official links, grouped, with where each one appears in the app |
| `site.json` | Site-wide wording such as the disclaimer |

Every file has a Zod schema in `lib/schema/`. `npm run validate:content` (also run before every build) checks
them all and fails the build on any error.

### `lib/` — logic, no screens

| Folder | Purpose |
|---|---|
| `schema/` | Zod schemas and TypeScript types for every content file (`company`, `scenario`, `fx`, `danzell`, `own`, `resources`…) |
| `content/` | `load.ts` reads and validates `content/` at build time (Node only, never in the browser). `validate.ts` runs cross-file checks such as "every learning aid ref exists". `review.ts` writes the scenario and module text section of `CONTENT_REVIEW.md` |
| `import/` | The company adapter (`companyAdapter.ts`), overrides (`overrides.ts`), Module C defaults (`plusDefaults.ts`) and the Node helper used by the import script |
| `engine/` | Pure engines: `tokens.ts` (fill scenario roles from a company), `run.ts` (scenario runs and impact meters), `progress.ts` (saved-progress shapes and derived views such as asset status), `essentials.ts` (Module B scoring), `plus.ts` (Module C results and sampling), `shapes.ts` (empty progress) |
| `fx/` | The effects system: `engine.ts` (resolve, schedule, draw-at-time), `select.ts` (target selectors), `useFxTimeline.ts` (plays cues, announces them), `sound.ts` (optional synthesised tones) |
| `factory/` | `layout.ts` turns any company into positions for both views; `routing.ts` routes every cable at right angles along the corridors (and defines the area titles and device badges it avoids); `layers.ts` the map layers; `overlays.ts` scope, findings, CE+ sample and per-area risk; `arrange.ts` which 3D model each device gets, its units and scale, and the filler props; `site.ts` the yard, road, gate, van bays and car park; `labels2d.ts` label placement on the plan; `cloud.ts` the cloud pictogram both views draw (its tiles, sign, home tile and the lines along it); `camera.ts` fits the camera round the site and the cloud; `network.ts` the router, internet and overhead tray paths effects follow |
| `store/` | `progress.ts` is the Zustand store for progress (per company), saved to `localStorage` through `safeStorage.ts`, which never throws |
| `own/` | "Your own company": draft types, validation, readiness answers to findings, conversion to the company template, the builder, the spreadsheet parser, .xlsx and JSON input and output, the IndexedDB store and the in-memory registry |
| `report/` | `build.ts` assembles the readiness report from company and progress; `exports.ts` writes the .xlsx and JSON versions |
| `danzell/` | `checks.ts` pre-fills the built-in readiness sheet (our own checks, A1–A8, in `content/danzell.json`); `parse.ts` reads an uploaded Danzell workbook; `sections.ts` rates readiness per section and per automatic-fail topic; `workbook.ts` writes the readiness workbook |
| `config/` | `modules.ts` (the three modules in teaching order), `brand.ts` (the logo switch: off until logos are approved) |
| `client/` | Small browser helpers: environment checks, the "reduce motion" setting, an effects-busy flag |

### `components/` — screens

One folder per area, matching the routes: `scenario/` (Module A player, message and screen mock-ups, verdicts),
`essentials/` (Module B), `plus/` (Module C), `factory/` (3D factory, 2D plan, isometric still, side list,
details panel), `fx/` (the effects layer drawn over the 3D scene), `own/`, `report/`, `danzell/`, `resources/`,
`debrief/`, `sheets/` (action sheets), `facilitator/`, `about/`, and `ui/` (header, footer, page header, status
pills, meters, theme toggle, motion settings). `providers/` holds the content providers described below.

The 3D factory (`components/factory/Factory3D.tsx`) uses React Three Fiber and is loaded with `next/dynamic`
and `ssr: false`, so three.js never runs during the build and only downloads on pages that show the factory. Its
colours come from `components/factory/palette.ts`, which mirrors the CSS tokens. Everything is built from simple
shapes (`models.ts`, `geometry.ts`); there are no downloaded models, textures or fonts.

## Awareness scenarios

Sixteen scenarios (A1–A16) in `content/scenarios/`, grouped into four tracks on the Awareness page (`track`: messages
and money, people and site, devices and data, new technology). Each names its learning aids; those that go beyond the
workshop handouts carry a `beyondHandout` note, listed at the top of the scenario section in `CONTENT_REVIEW.md`.
Effects include a person walking (`walk`, e.g. a tailgater coming in through the `gate`) and packets for texts,
calls, photos and QR codes. A unit test plays every scenario on both company models.

## The factory page

`components/factory/FactoryView.tsx` holds the page's state and works everything out once, then hands it to
whichever view is showing, so the 3D scene and the 2D plan always agree:

- **Layers** (`LayersPanel.tsx`, `lib/factory/layers.ts`): areas, devices and people by default; network, suppliers,
  data flows and the Module B/C layers on request. A connection shows when its layer is on, when it touches the
  selection (everything else fades to 15%), or while an effect involves both its ends.
- **Cable routes** (`lib/factory/routing.ts`): A* on a fine grid, right angles only, never across an area's title,
  a device or another area's floor; suppliers come in through a site entrance; routes sharing a corridor are spread
  into lanes. The 2D plan draws them with rounded corners under the labels; the 3D view paints them on the floor
  and runs the internet link straight up from the router. A unit test checks the rules for every company.
- **The cloud** (`lib/factory/cloud.ts`, `Cloud3D.tsx`): one cloud pictogram with a tile per online service, built
  once and placed twice. `buildLayout(company, 'scene')` stands it above the back of the building, leaning towards
  the camera, and puts the cloud services' positions on their tiles (so labels, state frames and effects follow);
  `buildLayout(company)` (the plan) scales it into the cloud area, choosing one or two rows. Lines to the cloud share
  one trunk from the router to the cloud's entry point, then run along a bus under the tiles. A "home & mobile" tile
  sits beside it when the company has mobile or home-working devices. The default camera
  (`lib/factory/camera.ts`) fits the site and the cloud on any screen shape.
- **Labels**: placed round their device on the plan (`labels2d.ts`); in 3D, `LabelDeclutter.tsx` nudges HTML labels
  apart after each frame and draws a leader when one has to move.
- **3D look**: `arrange.ts` picks a model from each device's name, shows multi-unit devices as several units scaled
  to their area, and fills free floor with props; `site.ts` builds the site round the building; lighting is a
  Lightformer environment with contact shadows. Software WebGL starts in low quality (`?quality=high|standard|low`
  forces a tier).
- **Staying in 3D** (`lib/client/quality.ts`, `lib/client/viewLog.ts`): automatic quality only moves between the
  High, Standard and Low tiers, after 5 seconds of continuous slow frames, never while the camera moves, an effect
  plays or after a tab switch, and never recreates the canvas. A lost WebGL context gets a fresh canvas (up to
  three tries); only if that fails, or WebGL isn't there at all, does the page show the floor plan, with "Try 3D
  again". The person's own choice of view is never changed. Every view, tier and WebGL change is logged with its
  reason (`__factoryLog` in the browser console).
- **Full screen** (`components/ui/FullScreen.tsx`): the factory, the scenario player and the Module B and C screens
  have a Full screen button (F; Shift+F in trainer mode, where F shows feedback). The page marks its scene with
  `data-fs-scene`; in full screen it fills the screen and the rest becomes a panel over it that can be hidden. Only
  classes change, so the canvas never remounts. Falls back to filling the window where the Fullscreen API isn't
  available; focus stays inside and returns to the button on exit.
- **Tools**: search and fly-to (`SearchBox.tsx`), the inspector (`Details.tsx`), the risk overlay, incident replay
  (`ReplayBar.tsx`, `lib/fx/replay.ts`: the effects clock is replaced by the scrubber), the guided tour
  (`GuidedTour.tsx`), the mini-map (`MiniMap.tsx`, fed by a small camera store so the page doesn't re-render) and
  PNG snapshots (`lib/client/snapshot.ts`). The readiness report includes the isometric still (`IsoFactory.tsx`).
- **Robustness**: camera limits and keyboard controls on the 3D view; WebGL context loss is recovered without a
  reload, falling back to the 2D plan if the graphics don't come back.

`docs/design/factory-v2/` has before and after screenshots and the frame-rate report.

### `scripts/`

- `validate-content.ts` — `npm run validate:content`
- `import-companies.ts` — `npm run import:companies`
- `content-review.ts` — `npm run content:review` (a unit test fails if `CONTENT_REVIEW.md` is out of date)
- `build-own-template.ts` — `npm run build:template`, writes `public/templates/your-company-template.xlsx`
- `dev/` — developer tools: screenshots, performance and bundle-size reports, the resource link checker, test
  fixture generators

### `tests/`

- `unit/` — Vitest tests for the engines, schemas, adapter, parsers, report, token contrast (WCAG AA for every
  colour pair in both themes) and content review freshness
- `e2e/` — Playwright smoke tests against the built site in `out/`, at 1280×720 and 375px, with axe
  accessibility scans (`helpers.ts`) and checks that no request leaves the site
- `fixtures/` — **dummy** data only (no real company, no IASME text)

### `public/` and `docs/`

`public/` holds the spreadsheet template. Optional partner logos go in `public/brand/` and are switched on in
`lib/config/brand.ts`. `docs/` holds this file and `screenshots/`.

## How content flows from JSON to screens

1. **Build time.** `lib/content/load.ts` reads every file in `content/`, parses it with its Zod schema and runs the
   cross-file checks. Errors stop the build.
2. **Server components.** `app/layout.tsx` passes the shared content (companies, module wording, references,
   stats) to `ContentProvider`. Pages that need more add it only where it's used, to keep each page small:
   `WithScenarios` adds scenarios (all of them, or just the one being played) and `WithOwnContent` adds the
   "Your own company" and Danzell wording.
3. **Client.** `ContentProvider` makes the content available through hooks (`useContent`, `useCompany`,
   `useScenarios`, `useCompanyProgress`…), loads saved progress, and adds any companies the user has saved on this
   device to the list of models.
4. **Screens** call the pure engines with the selected company and progress, and render the result. When the
   learner acts, the screen records the action in the progress store, and everything recalculates from there.

Because the selected company is just an input, every screen works for every company, including one the user
built themselves.

## The company adapter

Supplied company JSON doesn't have to match the internal shape. `lib/import/companyAdapter.ts`
maps it: it renames fields, works out zones, assets and people, and fills anything the simulation needs but the
file lacks with a sensible default (for example generic fix options for a free-text weakness). Nothing is
dropped: unknown fields go into `meta`. **Every generated default is listed**, so it can be reviewed in
`CONTENT_REVIEW.md`.

`npm run import:companies` runs each file in `content/source/` through the adapter, applies
`content/overrides/<id>.json` (a partial copy of the company, keyed by item id, used when wording must change
without touching the supplied file), adds Module C defaults from `plusDefaults.ts` if the company has no `plus`
block, validates the result and writes `content/companies/<id>.json`.

The same adapter builds the user's own company in the browser (see below), so own companies behave exactly like
bundled ones.

## The scenario engine (Module A)

A scenario (`content/scenarios/*.json`) is a set of steps: messages (email, chat, phone, a machine HMI), choices
with verdicts (`best`, `acceptable`, `risky`), impact effects on four meters (people, production, information,
reputation), red-flag phrases to spot, ordering tasks, and learning-aid references.

- **Tokens.** Text never names a company, person or supplier. It uses tokens such as
  `{{supplier:materialsSupplier.name}}` or `{{person:operator.jobTitle}}`. `lib/engine/tokens.ts` casts the first
  matching item in the selected company into each role. A scenario also declares what it `requires` (zone types,
  supplier kinds, roles). If a company lacks something, the scenario is hidden for that company rather than
  showing a gap.
- **Runs.** `lib/engine/run.ts` stores a run as the list of the learner's actions and works out everything else by
  replaying them. "Back" just drops the last action, and saved progress stays valid if scenario text is edited.
- **Outcomes.** `lib/engine/progress.ts` turns finished runs into asset states for the factory: assets in the
  scenario's zone (or the ones listed in `affects`) become compromised, at risk or protected. The landing page,
  the factory and the debrief all read these states.

## The effects system

What the learner sees happen in the 3D factory (an email travelling to the finance PC, a remote session line, a
locked screen) is data too. Steps and choices carry `fx` cues (schema in `lib/schema/fx.ts`) that pick their
targets with **selectors**, never names: `asset:office:IT`, `supplier:materialsSupplier`, `person:manager`,
`router`, `internet` (see `lib/fx/select.ts`).

`lib/fx/engine.ts` has three pure steps: **resolve** the cues for the selected company (positions, names, texts),
**schedule** them after anything already playing, and work out **what to draw at time t**, including states that
persist. `components/fx/FxLayer.tsx` draws that over the factory, and `useFxTimeline.ts` announces each cue's text
through an `aria-live` region, so every effect has a screen-reader equivalent. Under reduced motion, cues are
scheduled in the past, so they become instant state changes with the same text. Modules B and C use the same
engine (the scope boundary, fixes snapping into place, the assessor's sample).

## Modules A–C

- **Module A — Cyber Security Awareness** (`components/scenario/`). Pick a scenario, play it in the scenario player
  beside the factory, get feedback per choice with meters and learning-aid references, then an outcome. Results
  feed the factory states, the debrief and the awareness action sheet.
- **Module B — Cyber Essentials Readiness** (`components/essentials/`, `lib/engine/essentials.ts`). B1: put each
  device and service in scope, out of scope, or "check / seek advice". Where operational technology makes the
  boundary uncertain, "check / seek advice" is the right answer. B2: fix findings against the five controls
  within a budget (each finding and its fix options come from the company JSON). Readiness is shown per control.
  B3: prepare for the questionnaire (who answers, what evidence). The simulator never writes certification
  answers.
- **Module C — Cyber Essentials Plus** (`components/plus/`, `lib/engine/plus.ts`). Prepare, then an assessor
  samples individual devices and runs the five Plus-style tests. Each test check is linked to a Module B finding,
  so what was fixed in B2 decides what passes. Fix and retest with a new random sample. Companies without their
  own `plus` block get one generated by `plusDefaults.ts`.

The debrief and action sheets (`components/debrief/`, `components/sheets/`) summarise all three, prefilled from
progress and `content/action-sheets.json`.

## "Your own company"

Users can model their own business (SPEC §19). The data is processed only in their browser, saved only on their
device, and never sent, bundled or committed.

1. **Three ways in** (`components/own/`): a guided form, the spreadsheet template (`lib/own/sheet.ts` parses the
   upload), or a JSON file exported earlier (`lib/own/json.ts`, which re-validates the file and rebuilds the
   company rather than trusting it). All three produce the same **draft** plus **readiness answers**.
2. **Checks** in plain language (`lib/own/validate.ts`).
3. **Readiness answers become findings** (`lib/own/readiness.ts`): "No" gives the question's finding and fix
   options from `content/own.json`, "Not sure" gives a "check this" finding, and "Yes" gives none.
4. **Build** (`lib/own/build.ts`): the draft is converted to the company template shape (`convert.ts`) and run
   through the same company adapter as bundled companies. Its id starts with `my-`.
5. **Store** in IndexedDB (`lib/own/db.ts`), kept in memory by `registry.ts`. If storage is blocked, models last for
   the visit and the page says so. Export, import and "Delete all my data" are on `/my-company`.

From then on the own company appears in the company picker and every module, the report and Danzell work with it.

## Reports

`lib/report/build.ts` assembles a report from the selected company and progress: company summary, scope, findings
by control (automatic-fail topics first), a prioritised plan with target days, Danzell readiness by section, and
awareness results. `components/report/ReportPage.tsx` shows it, with print styles in `globals.css` for a clean A4
PDF through the browser's print dialog. `lib/report/exports.ts` writes the same content as .xlsx (one sheet per
section, via SheetJS) and as JSON. SheetJS loads only when an export is clicked. Every export carries the
generated date, the storage note and the disclaimer.

## Danzell support

Danzell is IASME's official Cyber Essentials question set from April 2026. **No IASME question text is bundled.**

- `content/danzell.json` describes the section structure (A1 Your company … A8 Malware protection, with A3
  Insurance marked `assessed: false` so it shows as "not assessed"), the evidence to gather per section, and the
  automatic-fail topics (A6.4 operating system and firmware updates within 14 days, A6.5 application updates
  within 14 days, MFA on cloud services in A7).
- `lib/danzell/parse.ts` reads the workbook the user uploads, entirely in the browser. It finds the question number
  and question columns by header, or by the shape of the numbers. It assigns each question to a section by heading
  row, then number prefix, then keywords. It flags automatic-fail topics by section and keywords (the booklet's
  numbers only break ties). If the layout isn't recognised, the page falls back to readiness by section.
- `lib/danzell/sections.ts` rates each section, and each automatic-fail topic on its own, from Module B and the
  readiness answers.
- `lib/danzell/workbook.ts` writes the readiness workbook. Question text is included only if the user ticks the
  box. Statuses and notes are saved on the device; question text is kept in memory only.

The section structure must be confirmed against an officially downloaded Danzell file (see `CONTENT_REVIEW.md`).

## Resources

`content/resources.json` lists official links (NCSC, IASME, Action Fraud…) in groups, each with a summary, a
last-checked date and **contexts** saying where it appears: `scenario:A1`, `control:firewalls`, `plus:CEP-01` or
`report:scope`. `components/resources/ResourceLinks.tsx` shows the links for a context. The scenario panels,
Module B fixes, Module C tests and report sections use it, and `/resources` lists everything.
`npm run check:resources` checks the URLs; some sites block automated checks, so confirm those in a browser.

## How to…

### Add a company

1. Put the supplied JSON, unchanged, in `content/source/<name>.json` (shape: `content/templates/company.template.json`).
   It must be fictional: no real company, staff names or branding.
2. Run `npm run import:companies`. This writes `content/companies/<id>.json` and lists every generated default in
   `CONTENT_REVIEW.md`.
3. If wording needs correcting, add `content/overrides/<id>.json` and import again. Never edit the source file or the
   generated company file.
4. Run `npm run validate:content`, then `npm run build`. The company appears in the picker; scenarios whose
   requirements it doesn't meet are hidden for it.

No code changes are needed.

### Add a scenario

1. Copy a file in `content/scenarios/` and give it a new `id` (e.g. `A7`) and file name.
2. Write steps using tokens for every company, person, supplier and asset name, and declare what it `requires`.
   Show what the learner sees and decides, never how an attack is carried out.
3. Reference learning aid sections by ID (they must exist in `learning-aid-refs.json`). Add `fx` cues with selectors
   if the factory should react.
4. Run `npm run validate:content` (it reports unknown tokens and undeclared requirements) and `npm run content:review`
   to add the text to `CONTENT_REVIEW.md` for subject-matter review.
5. Build. The scenario gets its own page automatically.

### Add a resource

1. Add an entry to `content/resources.json`: title, `https` URL, publisher, group, a one-line summary, today's date as
   `lastChecked`, and the contexts where it should appear (or none for the resources page only).
2. Run `npm run check:resources`, `npm run validate:content` and `npm run content:review`.

## Guardrails built into the code

- **Static and private:** `output: 'export'`, no backend, no analytics; e2e tests fail on any request to another site.
- **Storage is optional:** every `localStorage` and IndexedDB call is wrapped, and the app works without them.
- **Not certification:** the app never submits anything and never writes answers for an assessment. The disclaimer
  shows on the landing page, the Module B intro and the exported sheets.
- **Accessible:** WCAG 2.2 AA; status is always a shape and a word as well as a colour (▲ alarm, ◆ warning,
  ✓ verified); every effect has text; token contrast is unit tested; axe runs in the e2e tests.
- **Small pages:** three.js, SheetJS, Zod parsers and builders load only where they're used.
