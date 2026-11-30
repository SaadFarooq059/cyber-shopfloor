# Cyber Shopfloor Simulator

A browser-based cyber security training game for small and medium manufacturers. You pick a fictional company, walk round its factory in 3D, deal with the kind of incidents staff run into on a normal working day, and see what each decision does to people, production, information and reputation. At the end you get an action sheet for your own site.

It works in a workshop on a projector or on your own on a phone. Everything runs in the browser: there is no server, no account and no tracking.

![The landing page: the factory in 3D, with each area's status](docs/screenshots/home-light.png)

## What's in it

- **Module A: Cyber security awareness.** Six short scenarios (a change of bank details, a login approval request, a USB stick, a CNC program, a remote support call, locked files), with red-flag spotting, impact meters and a debrief.
- **Module B: Cyber Essentials readiness.** Decide what's in scope, fix findings against the five controls on a limited budget, and get ready for the questionnaire.
- **Module C: Cyber Essentials Plus.** See what an assessment looks like from the business's side: the assessor samples devices, runs the checks, and you fix and retest.
- **Your own company.** Model your own business with a guided form or a spreadsheet, then run every module against it. The data stays on your device.
- **Readiness report** you can print to PDF or export as .xlsx or JSON.
- **Danzell readiness.** Upload the official Cyber Essentials question set (it's read in your browser, not bundled) and get a per-question readiness workbook.
- **The factory** in 3D or as a floor plan: switch layers on and off (network, suppliers, data flows, Module B and C results), search and fly to anything, see a device's connections, suppliers, data and findings, tint areas by risk, replay a finished incident on a timeline, and save a snapshot.
- **Facilitator mode** with playlists, large type and keyboard shortcuts for running a session.

| The factory | Module B: fixing findings | Feedback (dark theme) |
|---|---|---|
| ![The 3D factory with areas, devices and suppliers](docs/screenshots/factory.png) | ![Module B controls walkthrough](docs/screenshots/module-b.png) | ![Scenario feedback in the dark theme](docs/screenshots/scenario-feedback-dark.png) |

> This is a training tool. It is not the Cyber Essentials questionnaire, not the Cyber Essentials Plus test and not certification advice. It never submits anything to anyone. For certification, use the current guidance from the [NCSC](https://www.ncsc.gov.uk/cyberessentials/overview) and [IASME](https://iasme.co.uk/cyber-essentials/).

## Getting started

You need Node.js 20 or later.

```bash
npm install
npm run dev            # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run build` | Validates the content, then builds the static site into `out/` |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end and accessibility tests (Playwright and axe) against `out/`. Build first. On the first run: `npx playwright install chromium` |
| `npm run validate:content` | Checks every file in `content/` against the schemas, tokens and cross-references |
| `npm run import:companies` | Maps company JSON in `content/source/` to `content/companies/` |
| `npm run content:review` | Regenerates the scenario and module text in `CONTENT_REVIEW.md` |

## How it's put together

Next.js (static export), TypeScript, React Three Fiber for the factory, Tailwind CSS, Zod for the content, Zustand for state, and SheetJS for spreadsheets.

All the text learners see lives as JSON in `content/`, and scenarios never name a real company or person. They use tokens such as `{{supplier:materialsSupplier.name}}`, which are filled in from whichever company is selected. That's why adding a company needs no code changes.

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) walks through the code folder by folder and explains how to add a company, a scenario or a resource. [`SPEC.md`](SPEC.md) is the full specification.

## Deploying

The build is plain static files, so any static host will do: GitHub Pages, Netlify, Cloudflare Pages, an S3 bucket, or Apache or nginx.

```bash
npm run build          # output in out/
npx serve out          # check it locally
```

- URLs use trailing slashes (`/awareness/A1/` is `awareness/A1/index.html`), so no rewrite rules are needed. Point the host's 404 page at `404.html`.
- To host under a sub-path such as `/cyber-sim/`, set `basePath: '/cyber-sim'` in `next.config.ts` and rebuild.
- Once a page has loaded it needs no network access. Progress is kept in the browser's local storage, and the site still works if storage is blocked.

## Adding a company model

1. Save the company JSON in `content/source/`. It can use the internal format or the template in `content/templates/company.template.json`. Keep it fictional.
2. Run `npm run import:companies`. Anything the file doesn't say is filled with a sensible default, and every default is listed in `CONTENT_REVIEW.md`.
3. Run `npm run validate:content`. It tells you if a scenario is hidden for the new company because something it needs is missing.
4. Build. The company appears in the picker, and the factory, scenarios and modules adapt to it.

To change a company's wording without touching its source file, put the change in `content/overrides/<companyId>.json`. The default company is set by `defaultCompanyId` in `content/site.json`.

## Design

The look borrows from factory safety signage: safety yellow `#FFC20E`, black and white. Red, orange and green are kept for status only (alarm ▲, warning ◆, OK ✓), and status always comes with a shape and a word, never colour alone. All the design tokens are at the top of `app/globals.css`, and `tests/unit/themeContrast.test.ts` checks every colour pair against WCAG 2.2 AA in both themes. The 3D factory reads the same palette from `components/factory/palette.ts`.

Fonts are Archivo and JetBrains Mono, self-hosted (SIL Open Font License). There are no requests to font services or CDNs.

## Accessibility

The aim is WCAG 2.2 AA: full keyboard use, visible focus, light and dark themes, reduced motion respected, and layouts checked at 1280×720 and 375px. The 3D factory has a keyboard-friendly list alongside it and a 2D floor plan when WebGL isn't available. Every route is scanned with axe in the end-to-end tests. If you find something that doesn't work with your setup, please open an issue.

## Measuring

Scripts in `scripts/dev/` run against a served build (`npm run build && npx serve out -l 4173`):

| Script | Measures |
|---|---|
| `node scripts/dev/size.mjs` | Gzipped first-load JS and HTML per page |
| `node scripts/dev/perf3d.mjs http://localhost:4173` | 3D draw calls and frame rate |
| `node scripts/dev/lighthouse.mjs http://localhost:4173 out.json` | Lighthouse scores for every page |
| `node scripts/dev/screenshots.mjs http://localhost:4173 <dir>` | Screenshots of every page at 1280×720 and 375px, light and dark |

## Contributing

Contributions are welcome, especially new scenarios, company models and accessibility fixes. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first; it covers the content rules (fictional companies only, no real attack techniques, sourced statistics). Security issues: see [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). The bundled fonts are under the SIL Open Font License. "Cyber Essentials" is a UK government scheme; this project isn't affiliated with or endorsed by the NCSC or IASME.
