# SPEC — Cyber Shopfloor Simulator (v1)

Context: a cyber security training simulation for UK small and medium manufacturers, for use in workshops or self-study.
Audience: SME manufacturers taking part in cyber security awareness and Cyber Essentials sessions.
Status: v1 specification. The simulator is **not tied to one business**: it loads one or more fictional company models from JSON (see §6.3–6.4). `company.sample.json` is the first model; more will be added.

---

## 1. Goals

1. Make the workshop content stick by letting manufacturers **practise decisions** in a factory that feels like theirs.
2. Tie every decision to a short, numbered learning note, so a trainer can say "this is section 02 of the awareness notes".
3. Work in **two modes**: a trainer presenting on a big screen to a group, and a learner playing alone during or after the session.
4. Finish with something practical: an **action sheet** that follows the learning notes.

Non-goals for v1: Cyber Essentials Plus, ISO 27001, the Industry 4.0 day content, user accounts, live multi-device voting, a backend.

## 2. Users and modes

| User | Mode | Needs |
|---|---|---|
| Trainer / facilitator | Facilitator mode on a projector or shared screen (in-room or online) | Large text, step-by-step reveal, "show red flags", record the group's choice, pause for discussion, keyboard shortcuts |
| Attendee (shop-floor, office, engineering, managers) | Learner mode on laptop or phone | Plain English, short scenarios (2–5 minutes each), immediate feedback, no jargon without explanation |
| Cyber Security Champion | Learner mode, Module B | Scope and five-controls exercise, exported readiness sheet to bring to the next session |

Awareness workshop context: a 2.5-hour online session, so each Awareness scenario must run in **under 5 minutes** in facilitator mode.

## 3. Learning aid reference IDs

Every decision, finding and debrief item links to one of these IDs. Their short summaries live in `content/learning-aid-refs.json`.

**Cyber Security Awareness (AW)**
- `AW-01` Why cyber matters in manufacturing — four impacts: People, Production, Information, Reputation
- `AW-02` Recognise suspicious messages — Unexpected, Urgent, Unusual, Secret → verify through a known channel, report it, don't forward it
- `AW-03` Shared responsibility — All staff, Operators, Engineers, Managers
- `AW-04a` Devices & media — Authorise, Follow process, Escalate
- `AW-04b` Operational technology — Expected, Controlled, Recoverable
- `AW-04c` Suppliers & remote support — Before, During, After
- `AW-05` Report early — Stop safely, Preserve, Report, Explain
- `AW-06` Action sheet — one behaviour, one process, one question, the reporting route

**Cyber Essentials Readiness (CE)**
- `CE-01` Purpose — organisation is certified, not individuals; a baseline, not a guarantee
- `CE-02` Define scope — office & admin; engineering & production; cloud, remote work & suppliers; seek advice on uncertain boundaries
- `CE-03-FW` Firewalls · `CE-03-SC` Secure configuration · `CE-03-SU` Security update management (high-risk fixes within 14 days) · `CE-03-UA` User access control (incl. MFA) · `CE-03-MP` Malware protection
- `CE-04` Questionnaire sections — organisation details, scope, technical controls, declaration by a board-level person
- `CE-05` Readiness homework — confirmed fact, gap/uncertainty, question to ask, owner and date
- `CE-06` Official resources — NCSC, IASME (links only)

## 4. Information architecture (routes)

```
/                         Landing: choose company model, Learner or Facilitator mode, module; disclaimer
/company                  Interactive site map of the selected company model (zones → assets → people)
/awareness                Module A scenario list (filter by role)
/awareness/[scenarioId]   Scenario player
/essentials               Module B intro + disclaimer
/essentials/scope         B1 Scope mapping
/essentials/controls      B2 Five controls walkthrough
/essentials/questionnaire B3 Questionnaire preparation
/action-sheet             Printable/exportable action sheet (Module A or B variant)
/debrief                  Results: impact meters, control readiness, decisions mapped to learning aid IDs
/facilitator              Presenter shell (wraps the same players with presenter controls)
/about                    Disclaimers, official resources, credits
```

Suggested folders:
```
app/                 routes above
components/          ui/, map/, scenario/, essentials/, facilitator/, debrief/
content/             companies/*.json (one file per company model), scenarios/*.json, learning-aid-refs.json, stats.json
content/source/      company JSON exactly as supplied by its author (never edited by hand)
lib/schema/          Zod schemas + inferred TS types
lib/import/          companyAdapter.ts (supplied company JSON → Company)
lib/engine/          scenario engine, scoring, readiness calculation
lib/store/           Zustand stores (progress, session, facilitator)
public/brand/        logos (behind config flag)
tests/               unit + e2e
```

## 5. Company models

The simulator works with **any fictional manufacturing business** described in JSON. A trainer picks the model closest to the room (e.g. modular buildings, food production, precision engineering). Every model must be fictional; confirm names are not real registered companies.

The first model, used for development, is below.

Working name **Yorvale Modular Ltd**.
A North Yorkshire manufacturer of modular and portable buildings, about 180 staff. It builds units off site, sells and hires them, delivers and installs them, and maintains a hire fleet. This gives a realistic mix of:
- **IT**: office PCs, email, finance, sales and hire booking
- **OT**: CNC panel cutting, welding line controllers, production floor HMI
- **Cloud**: email/office suite, ERP, customer hire portal
- **Suppliers & remote support**: IT managed service provider, CNC machine vendor, steel supplier, haulage
- **Field / Industry 4.0**: smart sensors fitted to hired units (a good "uncertain scope" example)

Zones (each is a clickable area on the site map): Sales, Hire & Finance Office · Design & Engineering · Production Floor · Stores & Dispatch · Cloud & Remote Working · Customer Sites.

Its data is in `content/companies/yorvale.json` (supplied as `company.sample.json`).

## 6. Data model

All types are defined as Zod schemas in `lib/schema/` and the TypeScript types are inferred from them.

### 6.1 Company

```ts
type ImpactKey = 'people' | 'production' | 'information' | 'reputation';
type ControlKey = 'firewalls' | 'secureConfiguration' | 'securityUpdates' | 'userAccessControl' | 'malwareProtection';
type RoleKey = 'allStaff' | 'operator' | 'engineer' | 'manager';
type AssetCategory = 'IT' | 'OT' | 'Cloud' | 'Network' | 'Mobile' | 'IoT';
type ScopeHint = 'likelyInScope' | 'likelyOutOfScope' | 'seekAdvice';

interface Company {
  id: string; name: string; tagline: string; location: string;
  headcount: number; description: string; isFictional: true;
  zones: Zone[]; assets: Asset[]; people: Person[];
  suppliers: Supplier[]; dataAssets: DataAsset[];
}
type ZoneType = 'office' | 'engineering' | 'production' | 'stores' | 'cloud' | 'field';
type SupplierKind = 'itProvider' | 'machineVendor' | 'materialsSupplier' | 'logistics' | 'cloudHost' | 'other';

interface Zone { id: string; type: ZoneType; name: string; description: string;
  map?: { x: number; y: number; w: number; h: number }; // % of map canvas; auto-layout if missing
}
interface Asset {
  id: string; zoneId: string; name: string; category: AssetCategory;
  description: string; internetConnected: boolean; ownerPersonId?: string;
  supplierIds?: string[];
  scopeHint: ScopeHint; scopeRationale: string;   // used in B1 feedback
  findings: Finding[];                            // used in B2
}
interface Finding {
  id: string; control: ControlKey; title: string; detail: string;
  severity: 'high' | 'medium' | 'low';
  fixOptions: FixOption[];                        // 2–3 options, one best
}
interface FixOption { id: string; label: string; cost: number;
  verdict: 'best' | 'acceptable' | 'ineffective'; feedback: string; }
interface Person { id: string; name: string; jobTitle: string; role: RoleKey; zoneId: string;
  isBoardLevel?: boolean; }
interface Supplier { id: string; kind: SupplierKind; name: string; service: string;
  access: 'remoteSupport' | 'onSite' | 'cloudService' | 'none'; assetIds: string[]; }
interface DataAsset { id: string; name: string;
  type: 'design' | 'productionProgram' | 'customer' | 'financial' | 'employee' | 'credential';
  storedOnAssetIds: string[]; }
```

### 6.2 Scenarios (Module A)

```ts
type FlagCategory = 'unexpected' | 'urgent' | 'unusual' | 'secret';

interface Scenario {
  id: string; module: 'awareness'; title: string; summary: string;
  roles: RoleKey[]; zoneType: ZoneType; estimatedMinutes: number;
  requires: { zoneTypes?: ZoneType[]; supplierKinds?: SupplierKind[];
              roles?: RoleKey[]; assetCategories?: AssetCategory[] };  // see §6.4
  learningAidRefs: string[]; startStepId: string; steps: Step[];
}
type Step =
  | { id: string; type: 'message'; channel: 'email' | 'phone' | 'chat' | 'inPerson' | 'letter';
      from: string; subject?: string; body: string;
      redFlags?: { id: string; quote: string; category: FlagCategory; explanation: string }[];
      next: string }
  | { id: string; type: 'event'; channel: 'machineHmi' | 'screen' | 'observation';
      title: string; body: string; next: string }
  | { id: string; type: 'decision'; prompt: string; choices: Choice[] }
  | { id: string; type: 'sequence'; prompt: string;        // order the steps (used for AW-05)
      items: { id: string; label: string }[]; correctOrder: string[];
      learningAidRef: string; next: string | null }
  | { id: string; type: 'outcome'; title: string; body: string };

interface Choice {
  id: string; label: string; next: string | null;
  verdict: 'best' | 'acceptable' | 'risky';
  effects: Partial<Record<ImpactKey, number>>;   // 0–40 damage added to each meter
  feedback: string; learningAidRef: string;
}
```

`redFlags[].quote` must be an exact substring of `body`; the player highlights it when spotted. Validate this in Zod with a refinement.

### 6.3 Importing company models

Company JSON may come from several authors over time, and not necessarily in the exact internal shape. For each one:
1. Save it unchanged in `content/source/`.
2. Map it with `lib/import/companyAdapter.ts` to the internal `Company` type, output to `content/companies/<id>.json`. Keep any extra fields in a `meta` object rather than dropping them. The adapter must accept the fields in `company.template.json` and tolerate missing optional ones.
3. Where a model lacks something the simulation needs (findings, scope hints, zone types, supplier kinds), generate a sensible default and list every generated item in `CONTENT_REVIEW.md` for review.
4. Unit test: every file in `content/companies/` passes the `Company` schema.
5. Adding a new company model must need **no code changes** — only a new JSON file.

### 6.4 Company-agnostic scenarios

Module A scenarios must work with any company model, so scenario text never hard-codes company, people or supplier names. Instead it uses tokens resolved at runtime from the selected company:

- `{{company.name}}`
- `{{zone:<ZoneType>.name}}` e.g. `{{zone:production.name}}`
- `{{supplier:<SupplierKind>.name}}` e.g. `{{supplier:materialsSupplier.name}}`
- `{{person:<RoleKey>.name}}` / `.jobTitle` — first matching person; `{{person:board.name}}` for a board-level person
- `{{asset:<AssetCategory>.name}}` e.g. `{{asset:OT.name}}`

Each scenario declares `requires` (the zone types, supplier kinds, roles and asset categories it uses). If a company model lacks one, the scenario is hidden for that model and `validate:content` prints a warning naming what is missing. Email addresses in scenarios use invented domains built from the token, e.g. `accounts@{{supplier:materialsSupplier.slug}}.example`.

Module B (scope and five controls) reads assets and findings directly from the selected company model, so it adapts automatically.

## 7. Module A — Cyber Security Awareness

**Player layout:** left: the "screen" the character sees (email client, phone call transcript, machine HMI, chat). Right: the impact panel with four meters (People, Production, Information, Reputation) and the current role. Bottom: choices.

**Red-flag spotting:** before deciding on a message, the learner can tap suspicious phrases and tag each as Unexpected / Urgent / Unusual / Secret. Score: flags found / total. Facilitator mode has a "Reveal red flags" button.

**Scenarios for v1** (write full content to the schema; outlines below):

| ID | Title | Role | Zone | Refs | Outline |
|---|---|---|---|---|---|
| A1 | New bank details from the steel supplier | manager (finance) | Office | AW-02 | Email from the regular steel supplier says their bank has changed and an overdue invoice must be paid today "before deliveries stop"; asks not to call because the office is moving. Best: verify using the phone number already on file, report, don't pay or forward. |
| A2 | "Production is waiting" password reset | allStaff | Office | AW-02, AW-03 | Chat message, apparently from the ops manager, asks the hire coordinator to approve a login prompt / share a code urgently. Best: refuse, verify through a known channel, report. |
| A3 | The USB stick in the car park | engineer | Engineering | AW-04a | A labelled USB stick ("Q3 bonuses") is found; separately a contractor offers a USB with an updated cutting program. Best: don't connect; hand in / follow the approved scanning process; escalate. |
| A4 | The CNC program that changed overnight | operator | Production | AW-04b, AW-05 | The panel saw HMI shows a changed program and unusual behaviour, no change recorded, outside the maintenance window. Best: stop safely, don't "fix" it yourself, report, preserve, explain. Wrong choices raise People and Production meters. |
| A5 | Remote support call from "the machine vendor" | engineer | Production | AW-04c | Caller claims to be from the CNC vendor and needs remote access now for an "urgent firmware fix". Best: confirm identity and purpose via known contact (Before), use the approved connection and supervise (During), close access and record changes (After). |
| A6 | The screen that says your files are locked | allStaff | Stores & Dispatch | AW-05, AW-01 | The dispatch PC shows a ransom-style message. Includes a `sequence` step: put Stop safely → Preserve → Report → Explain in order. Then a short "what happened next" outcome showing impact on all four areas. |

Each scenario: 3–6 steps, at least one decision with a `best`, an `acceptable` and a `risky` choice, feedback that explains *why* in one or two plain sentences, and an outcome screen.

**Example (A1, abbreviated):**
```json
{
  "id": "A1", "module": "awareness", "title": "New bank details from the steel supplier",
  "summary": "A familiar supplier asks you to pay an overdue invoice into a new account.",
  "roles": ["manager"], "zoneType": "office", "estimatedMinutes": 4,
  "requires": { "zoneTypes": ["office"], "supplierKinds": ["materialsSupplier"], "roles": ["manager"] },
  "learningAidRefs": ["AW-02"], "startStepId": "s1",
  "steps": [
    { "id": "s1", "type": "message", "channel": "email",
      "from": "accounts@{{supplier:materialsSupplier.slug}}.example", "subject": "URGENT: updated bank details – overdue invoice",
      "body": "Hi, our bank has changed following an audit. Please pay invoice RS-4471 into the new account below today, or we will have to pause deliveries to your site. Our phones are down during the office move, so please reply by email only and keep this between us until the change is announced.",
      "redFlags": [
        { "id": "f1", "quote": "our bank has changed", "category": "unusual", "explanation": "Changed bank details are a classic sign of invoice fraud." },
        { "id": "f2", "quote": "today, or we will have to pause deliveries", "category": "urgent", "explanation": "Pressure to act now so you skip checks." },
        { "id": "f3", "quote": "please reply by email only", "category": "secret", "explanation": "Discouraging a phone call stops you verifying." },
        { "id": "f4", "quote": "keep this between us", "category": "secret", "explanation": "Requests for secrecy bypass approval." }
      ],
      "next": "d1" },
    { "id": "d1", "type": "decision", "prompt": "What do you do?",
      "choices": [
        { "id": "c1", "label": "Call {{supplier:materialsSupplier.name}} on the number already in our supplier records and report the email", "next": "o1", "verdict": "best", "effects": {}, "feedback": "Verifying through a known channel exposes the fraud before any money moves.", "learningAidRef": "AW-02" },
        { "id": "c2", "label": "Reply to the email asking them to confirm the change", "next": "o2", "verdict": "risky", "effects": { "information": 15, "reputation": 10 }, "feedback": "Replying goes straight back to the fraudster, who will happily 'confirm'.", "learningAidRef": "AW-02" },
        { "id": "c3", "label": "Pay it so deliveries don't stop", "next": "o3", "verdict": "risky", "effects": { "production": 20, "reputation": 15, "information": 10 }, "feedback": "Urgency is the pressure tactic. The money is usually unrecoverable.", "learningAidRef": "AW-02" }
      ] }
  ]
}
```
(Outcome steps `o1`–`o3` omitted here; include them in the real file. Note the scenario names no company, supplier or person directly — tokens fill them in from whichever company model is selected.)

## 8. Module B — Cyber Essentials Readiness

Intro screen: CE-01 explained in plain English + disclaimer (§11).

### B1 Scope mapping (`CE-02`)
- Show assets as cards grouped by zone. Learner places each into **In scope**, **Out of scope** or **Check / seek advice**.
- Feedback uses `scopeHint` and `scopeRationale`. For `seekAdvice` assets, "Check / seek advice" is the best answer; a confident in/out answer is marked "acceptable — but confirm against the scheme rules".
- Teaching point: consider the whole organisation first; uncertain OT boundaries need checking.

### B2 Five controls walkthrough (`CE-03-*`)
- Learner visits each zone; in-scope assets show findings (icon per control).
- The learner has a limited **readiness budget** (default 20 points; configurable) and chooses a fix option for each finding.
- Teaching points to build into the findings: high-risk updates within 14 days; change default credentials; remove unused accounts/software; MFA where required; malware protection verified as active; supplier/remote access restricted and approved.
- Output: readiness per control (0–100%), shown as five bars, plus unresolved findings.

### B3 Questionnaire preparation (`CE-04`)
- Not the real questionnaire. For each of the four sections (organisation details, scope, technical controls, declaration), the learner assigns **who** is responsible (from the company's people) and **what evidence** they would check (choose from options such as "settings screenshot", "patch report", "user list", "assumption").
- "Assumption" is always marked weak: check settings, reports and records instead.
- Declaration must be assigned to a board-level person (`isBoardLevel: true`); explain why if not.

### B4 Readiness action sheet (`CE-05`)
Pre-filled from B1–B3 (one confirmed fact, one gap or uncertainty, one question to ask, action owner and target date), editable, then printable (print CSS) and downloadable as PDF via the browser print dialog. Includes the official resources links (`CE-06`) and the disclaimer.

## 9. Scoring and debrief

- **Impact meters** (Module A): four meters 0–100 of "damage", start at 0, capped at 100. Colour plus text label (Low / Moderate / High / Severe) — never colour alone.
- **Red-flag score**: found / total, per scenario.
- **Control readiness** (Module B): per control, % of in-scope findings fixed with a `best` option (acceptable = half credit).
- **Debrief screen**: list of decisions with verdict, one-line feedback and the learning aid ID as a chip ("Awareness notes section 02"). Group by learning aid section. Offer "Replay scenario" and "Go to action sheet".
- No leaderboards in v1.

## 10. Facilitator mode

- `/facilitator` wraps the same players with: larger type scale (min 24px body), presenter toolbar, step-by-step reveal, "Reveal red flags", "Show feedback", timer, and a **group choice** control where the trainer clicks the option the room chose (optionally entering vote counts).
- Keyboard: `→` next, `←` back, `R` reveal flags, `F` show feedback, `1–4` select choice, `T` timer, `Esc` exit.
- A facilitator session runs a playlist: trainer picks scenarios and order before starting.
- Future (not v1): live audience voting from phones via QR code — would need a backend.

## 11. Disclaimer text (use on landing, Module B intro, action sheet)

> This simulation is a training exercise based on a fictional company. It does not replace professional advice, your organisation's own procedures, or the official Cyber Essentials requirements, question set and certification process. For certification, use the current official guidance from the NCSC and IASME.

(Review the wording for your own deployment.)

## 12. Non-functional requirements

- Static export; no server runtime required. Total JS for first load under ~250 KB gzipped where practical.
- WCAG 2.2 AA; keyboard-only operable; screen-reader labels on map zones and meters; `prefers-reduced-motion` respected.
- Works on current Chrome, Edge, Safari, Firefox; projector 1280×720; phone 375px.
- Light and dark themes via CSS variables.
- Progress saved in localStorage (try/catch; app works without it). "Reset progress" button.
- No cookies, no third-party analytics, no personal data. Learner name is optional and only stored locally for the action sheet.
- Content validated at build: `npm run validate:content` fails the build on any schema error.

## 13. Milestones

| # | Deliverable | Done when |
|---|---|---|
| M0 | Scaffold: Next.js + TS + Tailwind + Zod + Zustand + Vitest + Playwright; schemas for §6; content validation script; sample data loads | `build` and `validate:content` pass |
| M1 | `/company` interactive site map (zones → assets → people → suppliers), landing page with disclaimer | Map works by keyboard and at 375px |
| M2 | Scenario engine + player; scenarios A1 and A4; impact meters; red-flag spotting; debrief for Module A | Both scenarios playable end to end; engine unit-tested |
| M3 | Scenarios A2, A3, A5, A6 (incl. sequence step); Awareness action sheet | All six playable; content added to `CONTENT_REVIEW.md` |
| M4 | Module B: B1, B2, B3, B4 + readiness scoring | Readiness sheet prints cleanly on A4 |
| M5 | Facilitator mode + playlists + keyboard shortcuts | A 4-scenario playlist runs on a projector without a mouse |
| M6 | Company model adapter + company picker; import supplied company JSON | Two company models load and both play Module A and B with no code changes; gaps listed |
| M7 | Accessibility pass, e2e smoke tests for every route, polish, `/about` page | All checks in CONTRIBUTING.md "Before you open a pull request" pass |

## 14. Acceptance criteria (v1)

1. A trainer can run Awareness scenarios A1–A6 in facilitator mode, each in under 5 minutes.
2. Every decision and finding shows a learning aid reference ID that matches §3.
3. A Cyber Security Champion can complete B1–B4 and print a readiness action sheet.
4. No real company names, logos or people appear in the bundled content.
5. Every statistic shown has a source in `content/stats.json`.
6. The app builds as a static export and runs offline once loaded.
7. Adding a new company model JSON (via the adapter) adds it to the picker and adapts the map, scenarios and Module B without code changes.

## 15. Open questions

1. Which other types of manufacturing business should get company models?
2. Should learner progress ever be collected centrally? (It would need consent and a backend.)
3. Is live audience voting from phones wanted later?

## 16. 3D factory view (scope addition, 2026-11-23)

The `/company` route shows the selected company model as a navigable low-poly 3D factory.

**Technology**
- React Three Fiber + `@react-three/drei`. The 3D canvas is loaded with `next/dynamic` and `ssr: false` from a client component, so the app still works with `output: 'export'`.
- Low-poly models built from simple geometry in code. No downloaded models, textures or fonts and no runtime network requests (so no drei helpers that fetch assets, e.g. `Environment` presets or `Text` with remote fonts; labels use HTML overlays).

**Layout generated from the company JSON (works for any company)**
- Each zone's `map {x,y,w,h}` (percent of the canvas) becomes a floor area; zones without `map` are auto-laid out on a grid.
- `cloud` zones float above the building; `field` zones sit outside the building footprint.
- One simple model per asset category: IT = desk + PC, OT = machine, Network = rack, Mobile = tablet, Cloud = floating cloud, IoT = sensor.
- People are simple figures in their zone. Suppliers are vans at the site edge, with lines to the assets they access.

**Interaction**
- Orbit/zoom camera. Selecting a zone flies the camera to it. Clicking an asset opens a side panel with its details (zone, category, owner, suppliers, data held, scope hint).
- Scenarios can be opened from the factory: the camera moves to the scenario's zone and the scenario player opens as an overlay.
- Asset states are shown in 3D and always with a text label as well as colour: red = compromised, orange = at risk, green = fixed (changed from amber on 2026-11-29: yellow is now the brand colour). States come from Module A outcomes (assets in the scenario's zone at risk/compromised by risky choices) and Module B fix choices (findings fixed = green, unresolved = amber).

**Accessibility**
- A keyboard-operable side list mirrors everything in the 3D view (zones, assets, people, suppliers, states).
- If WebGL is not available, or the user picks "Simple view", a 2D floor plan is shown from the same layout data. The choice is remembered locally.
- `prefers-reduced-motion`: camera moves jump instead of animating, and nothing idles/bobs.

**Performance (ordinary laptop at 1280×720)**
- Device pixel ratio capped at 1.5, instanced meshes for repeated geometry, no real-time shadows by default, render on demand.

## 17. Module C — Cyber Essentials Plus (scope addition, 2026-11-27)

A third module that shows what a Cyber Essentials Plus assessment looks like from the business's side. It is based on the five test areas in the current NCSC Cyber Essentials Plus test specification (v3.3). It describes what the learner **sees and decides**, never how a test is carried out technically. It does not copy the official document. Show the SPEC §11 disclaimer on the intro and the exported action sheet.

**Learning aid references:** `CEP-01`–`CEP-07` in `content/learning-aid-refs.json` (module `plus`). These are the simulator's own short notes (see `CONTENT_REVIEW.md`).

| ID | Topic |
|---|---|
| CEP-01 | External scan |
| CEP-02 | Patching (high/critical, CVSS 7.0+ or vendor-rated, available > 14 days = fail; unsupported = fail) |
| CEP-03 | Malware protection (harmless test files by email and browser: blocked / delivered-but-stopped pass, opened fails) |
| CEP-04 | MFA on every cloud service, normal and admin accounts, from an untrusted browser |
| CEP-05 | Account separation (an admin task must need separate admin credentials) |
| CEP-06 | Getting ready and sampling (valid CE first, scope unchanged, the assessor picks the sample) |
| CEP-07 | Retest (original sample plus a new random sample; a second failure loses the CE certificate too, per the 2026 rules) |

**Routes**
- `/plus` intro: CE Plus is a hands-on technical check by an independent assessor; you need a valid Cyber Essentials certificate first; the assessor chooses the sample of devices, not you. Disclaimer and official links.
- `/plus/prepare` **C1 Before the assessor arrives**: a readiness checklist built from the company model (certificate, scope unchanged, every in-scope device listed, a normal and an admin test account for every cloud service), then four common-mistake decisions (e.g. "only patch the devices we think will be sampled" = risky).
- `/plus/assessment` **C2 Assessment day**: the 3D factory stays in view; an assessor figure walks to each station and the sampled devices are bracketed and labelled on the floor. Five tests (CEP-01–05). The learner marks each finding pass or fail, then checks their answers and sees the reason.
- `/plus/retest` **C3 Retest**: one fix per failed test within a limited IT-time budget (enough for the best fix to each failure and nothing spare). The retest checks the original sample plus a new random sample of different devices, so fixes applied only to the sampled devices fail. A second failure means no CE Plus and the CE certificate is lost too.
- `/action-sheet/?v=plus` **C4 Plus action sheet**, in the same format as the other sheets: failed tests, fixes, owners and dates, plus links to NCSC and IASME.

**Results follow Module B.** Each Plus check can link to a Module B finding (`assetId/findingId`). If Module B has been played, an unfixed finding or one fixed "ineffectively" in B2 makes the matching test fail; "best" and "acceptable" fixes pass. If Module B hasn't been played, the company model's default state applies (fail when a finding is linked, unless `defaultResult` says otherwise).

**Data (optional `plus` block on the company, `lib/schema/company.ts`)**
- `services[]` (CEP-01): what the external scan sees when it passes (`seenPass`) and fails (`seenFail`).
- `devices[]` (CEP-02/03/05): one per in-scope end-user device type, with `units` (from "(x3)" in the name). The assessor samples individual units, so a retest's new sample can land on units the first one missed. Patch state is a list of missing updates (CVSS, vendor rating, days available, unsupported); malware outcomes when failing; the admin task tried and what happened.
- `cloud[]` (CEP-04): per cloud service, whether the normal and admin accounts were prompted when failing.
- `sampleSize` (optional): otherwise about a fifth of the units, at least 3.

**Adapter.** `lib/import/plusDefaults.ts` generates sensible defaults for any company model from its assets and findings, and lists every generated item in `CONTENT_REVIEW.md`. Supplied `plus` blocks and `content/overrides/<id>.json` win. Wording lives in `content/plus.json`.

**Simulation choices (not scheme rules):** the C2 sample always includes at least one weak device when there is one, and a retest after a sample-only fix includes at least one device that fix missed, so every run has something to learn from. A real sample is simply random.

**Also:** Module C appears on the landing page, in the main navigation, in the debrief, and as playlist steps C1–C3 in facilitator mode.

## 18. Animation (scope addition, 2026-11-28)

Every animation must SHOW a cyber concept, not decorate. Colour still means status only.

- **Factory life** (ambient, `/company`, landing hero, facilitator waiting screen): conveyor and machine heads, forklift, delivery van, walking people, floating cloud zone, data dashes between devices, the router, the cloud and the internet; supplier remote-access lines only while a session is active. First visit flies the camera in (skippable). Auto-tour circles the camera when idle (optional).
- **Effects** (`lib/fx`): Module A scenario steps and choices carry `fx` cues in their JSON (flow, spread, machineState, beacon, screenLock, block, isolate, padlock, glint, remoteLine), validated by Zod (`lib/schema/fx.ts`), targeting things by selector (`asset:<zone>:<category>`, `supplier:<kind>`, `person:<role>`, `router`, `internet`, `carpark` …), never by name, and listed in `CONTENT_REVIEW.md`. Module B plays one animation per control (an ineffective fix visibly fails) and draws the scope boundary; Module C shows the assessor walking the aisles, the sample spotlight, the external-scan radar, test files, MFA prompts and the retest spotlight.
- **Accessibility:** every effect has text (visible log + `aria-live`). `prefers-reduced-motion` or the "Reduce motion" setting: no camera flights, no ambient life, effects become instant state changes with the same words. Nothing flashes more than 3 times a second. Optional synthesised sound, off by default.
- **Trainer mode:** effects play slower and bigger; the next step waits for the effect on screen.
- **Performance:** render on demand except while something animates; instancing for repeated moving things; Factory life switches off if the frame rate stays under 30 and pauses in a hidden tab. Effects code loads with the 3D view; first-load JS stays under 200 KB per page. Measurements: `docs/design/animation/README.md`.


## 19. Your own company (scope addition, 2026-11-28)

Learners can build a model of their **own** business and run Modules A–C, a readiness report and a Danzell readiness
workbook against it. Still a static site: no backend, no accounts, nothing leaves the browser.

**Privacy rules.** Own-company data is processed only in the browser, saved only on the device (IndexedDB), never
sent anywhere, never bundled, never added to the repo. The app makes no network request while building, importing,
reporting or exporting. Job titles are encouraged instead of names (names optional, hint shown). "Delete all my
data" removes every own company, its progress, report edits and Danzell notes from the device. Storage is a
convenience: if IndexedDB is unavailable the model works for the session and the user is told to export it.

**Routes.**
```
/my-company              Create or edit your company: guided form, spreadsheet, or JSON import; saved models
/my-company/readiness    Readiness questions per device/service (generates findings)
/report                  Readiness report for the selected company (print, .xlsx, JSON)
/danzell                 Danzell question set readiness (upload the official file, or sections only)
/resources               NCSC and official resources, grouped by need
```

**19.1 Create your company** (`lib/own/*`). Three ways in, all producing the same draft (the company template shape,
SPEC §6.3) which goes through `lib/import/companyAdapter.ts` (own mode) and Zod (`OwnCompanySchema`):
- *Guided form:* about you, areas, devices and services, people (job titles), suppliers, data; plain words, one step
  at a time, Back/Next, preview before saving.
- *Spreadsheet:* a template `.xlsx` (sheets Instructions, Zones, Assets, People, Suppliers, Data; dropdowns for
  categories, types and yes/no; readiness columns on Assets) downloaded from the page and uploaded filled in. Rows
  refer to each other by name. Errors name the sheet, row and problem ("Row 7 on Assets: zone 'Warehouse' doesn't
  exist"). SheetJS Community Edition from the official cdn.sheetjs.com tarball, loaded only when a spreadsheet is
  read or written.
- *JSON:* a file exported from the app (`kind: "cyber-shopfloor-own-company"`, versioned).

Own companies get ids starting `my-`, `isFictional: false` and `meta.ownCompany: true`; bundled content still must be
fictional (`CompanySchema` unchanged for `/content`). They appear in the company picker as "Your company (stored on
this device)" and work everywhere a bundled model does, with no code changes per company.

**Readiness questions** (per device or service, answer Yes / No / Not sure; wording in `content/own.json`):
updates automatic or installed within 14 days; still supported by the maker; malware protection on; default passwords
changed and unused accounts removed; admin accounts separate from day-to-day accounts; MFA on every account (cloud
services); firewall on and remote admin closed (network devices); supplier remote access controlled. "No" creates a
Module B finding with fix options (`lib/own/readiness.ts`); "Not sure" creates a "check this" finding; Yes creates
none. Module C test state is then generated from those findings as for any model (§17).

**19.2 Readiness report** (`/report`, `lib/report/*`): company summary; scope list; findings by control with
status (from Module B fixes); Danzell readiness by section; Cyber Essentials Plus risks (which of CEP-01…05 would
likely fail and why); Awareness results if played; prioritised action plan (automatic-fail topics first, then
severity) with editable owner and target date. Print to PDF (A4 print CSS), export `.xlsx` (one sheet per section)
and JSON. Every report shows the generated date, "stored on this device only" (own companies) or "fictional model"
(bundled), and the disclaimer (§11).

**19.3 Danzell question set** (`/danzell`, `lib/danzell/*`). The app explains that Danzell is the official Cyber
Essentials question set for applications from 27 April 2026 and links to the IASME preview page. **No IASME
question text is bundled.** The user may upload the official Excel file; it is parsed in the browser (question
number and question columns found by header and by pattern; unrecognised format → sections-only mode). Questions map
to sections by heading, then number prefix (`content/danzell.json`, editable), then keywords. Sections follow the
April 2026 question booklet: A1 Your company, A2 Scope of assessment, A3 Insurance (information only, not a technical
control: shown as "not assessed", never rated), A4 Firewalls, A5 Secure configuration (incl. device locking), A6
Security update management, A7 User access control (incl. admin accounts and password-based authentication), A8
Malware protection. Per question: status (ready / gap / needs checking) from the user's readiness data, evidence to
gather, and a notes field (notes and statuses saved on the device; question text kept in memory only).
Automatic-fail questions are listed first: A6.4 (operating system and router/firewall firmware high-risk or critical
updates within 14 days), A6.5 (application updates within 14 days) and MFA on cloud services (in A7, around
A7.15–A7.17). They are matched by section and keywords in the uploaded file; the booklet numbers only break ties.
To be confirmed against an officially downloaded Danzell file (CONTENT_REVIEW.md). Export a "Danzell readiness workbook"
(`.xlsx`: number, section, status, evidence, notes; question text only if "include question text in my export" is
ticked). Without a file: readiness by section with links to the official documents.

**19.4 Resources** (`/resources`, `content/resources.json`, Zod: title, URL, publisher, group, one-line summary,
last-checked date, contexts). Grouped: Get started, Check yourself, Train staff, Practise, Certification, Report it.
Each scenario debrief, B2 control, C test and report section shows its 1–2 most relevant resources (by context tag).
`scripts/dev/check-resources.mjs` checks every URL still responds (dev only, never at runtime).

**Not certification.** The app never submits anything to IASME or anyone else and never writes answers for a
certification. It produces readiness notes; the organisation is responsible for its own declaration.

**Performance.** Parsers (SheetJS, Zod, adapter) and report/workbook builders load only when used; every page stays
under 200 KB first-load JS.
