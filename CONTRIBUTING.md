# Contributing

Thanks for thinking about helping. New scenarios, company models, accessibility fixes, bug reports and plain-English improvements to the wording are all welcome.

If you're planning something big, open an issue first so we can agree on the approach before you put the time in.

## Setting up

```bash
npm install
npx playwright install chromium   # once, for the end-to-end tests
npm run dev
```

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains where things live and how content flows from JSON to the screen. [`SPEC.md`](SPEC.md) is the full specification.

## Content rules

The simulator is used for training, so the content has to be careful. Please stick to these:

- **Fictional companies only.** Never use a real company's name, logo, staff or branding in `content/`, in tests or anywhere else in the repo. People in company models should be described by job title; names are optional and must be invented.
- **Content is data.** Scenario, company and module text goes in JSON under `content/`, never hard-coded in components. Scenarios use tokens (`{{supplier:materialsSupplier.name}}`, `{{person:operator.jobTitle}}`) rather than names, so they work with every company.
- **Don't edit supplied company files.** Files in `content/source/` stay as they were supplied. Corrections go in `content/overrides/<id>.json`.
- **No real attack techniques.** Scenarios show what someone sees and decides, never how to carry out an attack.
- **Not an official assessment.** Don't present anything as the Cyber Essentials questionnaire, the Cyber Essentials Plus test or certification advice, and don't copy the official IASME question set. Link to the NCSC and IASME instead.
- **Scope can be unclear.** Where it's genuinely uncertain whether something (often a production machine) is in Cyber Essentials scope, the right answer in the game is "check / seek advice".
- **Statistics need a source.** A number only appears if it has a named, dated source in `content/stats.json`.
- **No personal data.** No analytics, no tracking, no requests to other sites. Anything a user enters stays in their browser. Browser storage is a convenience: wrap reads and writes in try/catch, and the app must still work without it.

New or changed learner-facing text should show up in `CONTENT_REVIEW.md`: run `npm run content:review` (a unit test fails if you forget).

## Accessibility

Aim for WCAG 2.2 AA. Everything must work with a keyboard alone, focus must be visible, and nothing can rely on colour alone (status always has a shape and a word: ▲ alarm, ◆ warning, ✓ OK). Check new screens at 375px and 1280px wide, and in both light and dark themes. Colours come from the tokens in `app/globals.css`; if you add or change one, `tests/unit/themeContrast.test.ts` checks the contrast.

## Before you open a pull request

Run these and make sure they all pass:

```bash
npm run lint
npm run typecheck
npm run test
npm run validate:content
npm run build
npm run test:e2e
```

CI runs the same checks on every pull request.

In the pull request, say what changed and why, and include a screenshot for anything visual. Keep each pull request to one thing if you can.

## Adding things

- **A company:** see "Adding a company model" in the README.
- **A scenario or a resource:** see the "How to…" section of `docs/ARCHITECTURE.md`.

## Code of conduct

Please be kind and constructive. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
