# Content review

Everything a learner reads, collected in one place so someone with cyber security or Cyber Essentials knowledge can check it without opening the JSON. The two sections at the bottom are generated (`npm run import:companies` and `npm run content:review`); a unit test fails if the scenario section is out of date.

Tick an item once it has been checked. If something is wrong, fix it in `content/` (or in `content/overrides/` for a company model), never in this file.

## Open review items

### Learning notes (`content/learning-aid-refs.json`)
- ☐ Each summary is accurate, plain English and short. They are shown on feedback chips and in the debrief.
- ☐ Section numbers (the `section` field) follow the IDs (AW-04a is section 04).
- ☐ A6 sequence: the four steps (Stop safely, Preserve, Report, Explain) are in a sensible order with clear explanations (AW-05).

### Disclaimer (`content/site.json`)
- ☐ The wording suits your deployment. Then set `wordingReviewed: true`.

### Official resources (`content/site.json`, `content/resources.json`)
- ☐ Links still work and point to current NCSC and IASME pages. `npm run check:resources` checks most of them; IASME and Action Fraud block automated checks, so confirm those in a browser.

### Company models
- ☐ Yorvale Modular Ltd and Kestrelby Foods Ltd are fictional. Before a public deployment, check that neither name belongs to a registered UK company.
- ☐ Kestrelby Foods (`content/source/kestrelby.example.json`) is an example written to show that a second company needs no code changes. Replace or delete it if you add your own models.
- ☐ Generated defaults (listed under "Company model imports" below) make sense for each company.

### Module C: Cyber Essentials Plus (`content/plus.json`, `CEP-01`–`CEP-07`)
- ☐ The wording is our own summary of the five test areas in the NCSC Cyber Essentials Plus test specification (v3.3). Check it against the current specification.
- ☐ Retest rules: the retest covers the original sample plus a new random sample of different devices. Confirm this against the current scheme rules.

### Danzell (`content/danzell.json`)
- ☐ Confirm the section structure and automatic-fail topics against an officially downloaded Danzell file (details in the generated section below).

## Company model imports

<!-- import:start -->
_Updated by `npm run import:companies`. Do not edit between the markers._

### Yorvale Modular Ltd — `content/companies/yorvale.json` (from `content/source/company.sample.json`)

Overrides applied from `content/overrides/yorvale.json` (the supplied file is unchanged):

- ☐ company.assets[a-cad-ws].findings[f-cad-unsupported].fixOptions[x1].feedback: "Software must be supported and kept up to date." → "Applications count too: software must be supported, and its high-risk or critical updates installed within 14 days of release."
- ☐ company.assets[a-cad-ws].findings[f-cad-unsupported].fixOptions[x2].feedback: "Unsupported software won't get fixes, however careful users are." → "Unsupported software gets no security updates at all, so it can never meet the 14-day rule, however careful users are."
- ☐ company.assets[a-shopfloor-pc].findings[f-sf-patch].detail: "A critical operating system update was postponed 'until a quiet week'." → "A critical operating system update was released 30 days ago and postponed 'until a quiet week'."
- ☐ company.assets[a-shopfloor-pc].findings[f-sf-patch].fixOptions[x1].feedback: "Qualifying high-risk fixes are expected within 14 days — plan production around it and check it installed." → "High-risk or critical updates must be installed within 14 days of release, and missing this is an automatic fail. Plan production around it and check it installed."
- ☐ company.assets[a-shopfloor-pc].findings[f-sf-patch].fixOptions[x2].feedback: "Months of exposure on a shared, connected PC." → "Months past the 14-day limit on a shared, connected PC: this alone would fail the assessment."
- ☐ company.assets[a-m365].findings[f-mfa].fixOptions[x1].feedback: "MFA blocks most attacks that use stolen passwords." → "Cyber Essentials requires MFA on every account on every cloud service where it is available. This closes the gap."
- ☐ company.assets[a-m365].findings[f-mfa].fixOptions[x2].verdict: "acceptable" → "ineffective"
- ☐ company.assets[a-m365].findings[f-mfa].fixOptions[x2].feedback: "Better than nothing, but every account is a way in." → "Cyber Essentials requires MFA on all cloud service accounts where it is available. Leaving any users without it is an automatic fail."
- ☐ company.assets[a-m365].ce added
- ☐ company.assets[a-erp].ce added
- ☐ company.assets[a-hire-portal].ce added
- ☐ company.plus.services[svc-a-office-router].name: "Office internet router / firewall: admin login page" → "Office router: admin login page"
- ☐ company.plus.services[svc-a-remote-tool].seenFail: "Answers from anywhere on the internet, all day, with a login prompt." → "The panel saw vendor’s remote connection answers from anywhere on the internet, all day and night, with a login prompt."
- ☐ company.plus.devices[dev-a-shopfloor-pc].separation.task: "Install a new program" → "Change the security settings on the work order PC"

Generated defaults (please review):

- ☐ Plus CEP-01: service "Office internet router / firewall: admin login page" fails while "Remote admin open to the internet" is unfixed.
- ☐ Plus CEP-01: service "Vendor remote support connection" fails while "Remote access is always on" is unfixed.
- ☐ Plus CEP-01: service "Everything else on your internet address" (always passes).
- ☐ Plus device "Finance PCs (x3)" (3 units): patching passes; malware passes; account separation fails while "Everyone logs in as administrator" is unfixed.
- ☐ Plus device "Sales & hire laptops (x12)" (12 units): patching passes; malware fails while "Malware protection switched off on two laptops" is unfixed; account separation passes.
- ☐ Plus device "CAD workstations (x4)" (4 units): patching fails while "CAD add-on no longer supported" is unfixed; malware passes; account separation passes.
- ☐ Plus device "Production engineering laptop" (1 unit): patching passes; malware passes; account separation passes.
- ☐ Plus device "Shop-floor work order PC" (1 unit): patching fails while "High-risk update outstanding for 30 days" is unfixed; malware passes; account separation passes.
- ☐ Plus device "Dispatch tablets (x3)" (3 units): patching passes; malware passes; account separation passes.
- ☐ Plus CEP-04: cloud service "Email & office suite (cloud)" fails while "MFA not enforced for all users" is unfixed.
- ☐ Plus CEP-04: cloud service "ERP (orders, hire fleet, production)" passes.
- ☐ Plus CEP-04: cloud service "Customer hire portal" passes.

### Kestrelby Foods Ltd — `content/companies/kestrelby.json` (from `content/source/kestrelby.example.json`)

Overrides applied from `content/overrides/kestrelby.json` (the supplied file is unchanged):

- ☐ company.assets[a-email].ce added
- ☐ company.assets[a-portal].ce added

Generated defaults (please review):

- ☐ Company id "kestrelby" generated from the name.
- ☐ Tagline generated from the description: "A fictional bakery and chilled food manufacturer".
- ☐ isFictional set to true: confirm this model is fictional and the names are not real registered companies.
- ☐ Zone "Maintenance Workshop": type "engineering" inferred from its name.
- ☐ Site map positions were missing for one or more zones: the factory view lays all zones out automatically.
- ☐ Supplier "Halvard Bakery Systems (fictional)": kind "machineVendor" inferred from its name and service.
- ☐ Asset "Office PCs (x6)": scope hint "likelyInScope" generated (IT, internet connected).
- ☐ Asset "Office PCs (x6)": scope rationale generated.
- ☐ Asset "Office PCs (x6)": finding "Shared admin account used for daily work" generated from knownWeaknesses (control: userAccessControl, generic fix options).
- ☐ Asset "Office PCs (x6)": finding "Windows updates paused since the spring" generated from knownWeaknesses (control: securityUpdates, generic fix options).
- ☐ Asset "Office router and Wi-Fi": scope hint "likelyInScope" generated (Network, internet connected).
- ☐ Asset "Office router and Wi-Fi": scope rationale generated.
- ☐ Asset "Office router and Wi-Fi": finding "Router still has the default admin password" generated from knownWeaknesses (control: secureConfiguration, generic fix options).
- ☐ Asset "Maintenance laptop": scope hint "likelyInScope" generated (IT, internet connected).
- ☐ Asset "Maintenance laptop": scope rationale generated.
- ☐ Asset "Maintenance laptop": finding "USB sticks used to move recipe files to the oven controller" generated from knownWeaknesses (control: secureConfiguration, generic fix options).
- ☐ Asset "Maintenance laptop": finding "Anti-virus subscription expired last month" generated from knownWeaknesses (control: malwareProtection, generic fix options).
- ☐ Asset "Tunnel oven line controller": scope hint "seekAdvice" generated (OT, not internet connected).
- ☐ Asset "Tunnel oven line controller": scope rationale generated.
- ☐ Asset "Dough mixer control panel": scope hint "seekAdvice" generated (OT, not internet connected).
- ☐ Asset "Dough mixer control panel": scope rationale generated.
- ☐ Asset "Oven vendor remote access box": scope hint "likelyInScope" generated (Network, internet connected).
- ☐ Asset "Oven vendor remote access box": scope rationale generated.
- ☐ Asset "Oven vendor remote access box": finding "Vendor remote access box is always on" generated from knownWeaknesses (control: firewalls, generic fix options).
- ☐ Asset "Label printing PC": scope hint "likelyInScope" generated (IT, internet connected).
- ☐ Asset "Label printing PC": scope rationale generated.
- ☐ Asset "Label printing PC": finding "Unsupported operating system on the label printing PC" generated from knownWeaknesses (control: securityUpdates, generic fix options).
- ☐ Asset "Picking handhelds (x5)": scope hint "likelyInScope" generated (Mobile, internet connected).
- ☐ Asset "Picking handhelds (x5)": scope rationale generated.
- ☐ Asset "Picking handhelds (x5)": finding "Handhelds are shared and have no screen lock" generated from knownWeaknesses (control: secureConfiguration, generic fix options).
- ☐ Asset "Chiller temperature sensors": scope hint "seekAdvice" generated (IoT, internet connected).
- ☐ Asset "Chiller temperature sensors": scope rationale generated.
- ☐ Asset "Email and files (cloud)": scope hint "likelyInScope" generated (Cloud, internet connected).
- ☐ Asset "Email and files (cloud)": scope rationale generated.
- ☐ Asset "Email and files (cloud)": finding "MFA only turned on for directors" generated from knownWeaknesses (control: userAccessControl, generic fix options).
- ☐ Asset "Wholesale ordering portal": scope hint "likelyInScope" generated (Cloud, internet connected).
- ☐ Asset "Wholesale ordering portal": scope rationale generated.
- ☐ Asset "Wholesale ordering portal": finding "A former sales rep's login still works" generated from knownWeaknesses (control: userAccessControl, generic fix options).
- ☐ Asset "Café and shop tills": scope hint "likelyInScope" generated (IT, internet connected).
- ☐ Asset "Café and shop tills": scope rationale generated.
- ☐ Plus CEP-01: service "Office router and Wi-Fi: admin login page" passes.
- ☐ Plus CEP-01: service "Oven vendor remote access box" fails while "Vendor remote access box is always on" is unfixed.
- ☐ Plus CEP-01: service "Everything else on your internet address" (always passes).
- ☐ Plus device "Office PCs (x6)" (6 units): patching fails while "Windows updates paused since the spring" is unfixed; malware passes; account separation fails while "Shared admin account used for daily work" is unfixed.
- ☐ Plus device "Maintenance laptop" (1 unit): patching passes; malware fails while "Anti-virus subscription expired last month" is unfixed; account separation passes.
- ☐ Plus device "Label printing PC" (1 unit): patching fails while "Unsupported operating system on the label printing PC" is unfixed; malware passes; account separation passes.
- ☐ Plus device "Picking handhelds (x5)" (5 units): patching passes; malware passes; account separation passes.
- ☐ Plus device "Café and shop tills" (1 unit): patching passes; malware passes; account separation passes.
- ☐ Plus CEP-04: cloud service "Email and files (cloud)" fails while "MFA only turned on for directors" is unfixed.
- ☐ Plus CEP-04: cloud service "Wholesale ordering portal" passes.
<!-- import:end -->

## Scenario and module text (full)

<!-- scenarios:start -->
_Generated by `npm run content:review` from `/content`. Edit the JSON, not this section._

Tokens such as `{{supplier:materialsSupplier.name}}` are filled in from the selected company model (SPEC §6.4).

Effects (“fx”) are what the 3D factory shows at that step or choice. Targets are selectors such as `asset:office:IT` (the first IT device in the office) or `supplier:machineVendor`, filled in from the selected company model; `:all` means every match. Each effect is also announced to screen readers: the custom text is shown after “says”, otherwise a sentence is generated from the names (e.g. “Infection spread to CNC panel saw controller.”).

### Beyond the handout — please review

These scenarios go beyond the workshop learning aids. Each still names the nearest aid; the note says what is new.

- ☐ **A8 The boss on the phone** (nearest: AW-02): Voices copied with AI tools ("voice cloning") aren't covered by the workshop handout. The answer is AW-02's: verify through a channel you already trust, whoever seems to be asking.
- ☐ **A10 Right behind you at the gate** (nearest: AW-03, AW-05): Physical access (tailgating, challenging visitors politely) goes beyond the workshop handout. Mapped to AW-03 (everyone has a part to play) and AW-05 (report early).
- ☐ **A11 Record week!** (nearest: AW-03, AW-05): What staff share on social media isn't covered by the workshop handout. Mapped to AW-03 (everyone has a part to play) and AW-05 (report early).
- ☐ **A12 The password on the sticky note** (nearest: AW-03, AW-05): Passwords and shared accounts aren't covered by the workshop handout (they're part of Cyber Essentials user access control, CE-03-UA). Mapped to AW-03 and AW-05.
- ☐ **A15 The AI wrote the quote** (nearest: AW-03): Using public AI tools with company information goes beyond the workshop handout. Mapped to AW-03 (everyone has a part to play); check the company has a policy on approved AI tools.
- ☐ **A16 Scan to keep your parking permit** (nearest: AW-02, AW-05): QR codes used to send people to fake sign-in pages aren't named in the workshop handout. The checks are AW-02's: unexpected, urgent, unusual, and verify through a known channel.

### A1 — New bank details from a regular supplier

- ☐ Reviewed · Track: messages · Roles: manager · Zone: office · 4 min · Refs: AW-02
- Summary: A familiar supplier asks you to pay an overdue invoice into a new account, today.

**s1 · Message (email)** — from: accounts@{{supplier:materialsSupplier.slug}}-payments.example · subject: “URGENT: updated bank details – overdue invoice”

> Hi, our bank has changed following an audit. Please pay invoice RS-4471 into the new account below today, or we will have to pause deliveries to your site. Our phones are down during the office move, so please reply by email only and keep this between us until the change is announced. Thanks, Accounts Team, {{supplier:materialsSupplier.name}}

Red flags:
- “our bank has changed” — *unusual*: Changed bank details are a classic sign of invoice fraud.
- “today, or we will have to pause deliveries” — *urgent*: Pressure to act now so you skip your normal checks.
- “please reply by email only” — *secret*: Discouraging a phone call stops you verifying through a channel you trust.
- “keep this between us” — *secret*: Asking for secrecy is a way to bypass approval.

- Effect: *flow*: email travels supplier:materialsSupplier → asset:office:IT — says: “An email that looks like it's from {{supplier:materialsSupplier.name}} travels in from the site edge to the finance computer.”
→ next: d1

**d1 · Decision** — You are responsible for supplier payments. What do you do?

- **BEST** · Call {{supplier:materialsSupplier.name}} on the number already in our supplier records, and report the email through our reporting route
  - Feedback: Verifying through a channel you already trust exposes the fraud before any money moves, and reporting it protects colleagues who got the same email.
  - AW-02 · no impact · → o1
  - Effect: *block*: money from asset:office:IT blocked before internet — says: “The payment is stopped before it leaves the site.”
  - Effect: *flow*: alert travels asset:office:IT → people:office — says: “A warning about the fake email goes out to colleagues.”
- **ACCEPTABLE** · Put the payment on hold and ask a colleague whether the email looks genuine
  - Feedback: Holding the payment stops the loss, but a colleague's opinion isn't verification. Check with the supplier using details you already hold, and report it.
  - AW-02 · production +5 · → o2
  - Effect: *block*: money from asset:office:IT blocked before internet — says: “The payment is held before it leaves the site.”
- **RISKY** · Reply to the email and ask them to confirm the new details
  - Feedback: Replying goes straight back to whoever sent it. If it's a fraudster, they will happily 'confirm'.
  - AW-02 · information +10 · → s2
  - Effect: *flow*: email travels asset:office:IT → internet — says: “Your reply goes out across the internet to the fraudster, not to the supplier.”
- **RISKY** · Pay it now so deliveries don't stop
  - Feedback: Urgency is the pressure tactic. Money sent to a fraudster's account is usually unrecoverable.
  - AW-02 · production +20, reputation +15, information +10 · → o3
  - Effect: *flow*: money travels asset:office:IT → internet — says: “The payment leaves the site for the fraudster's account.”

**s2 · Message (email)** — from: accounts@{{supplier:materialsSupplier.slug}}-payments.example · subject: “RE: URGENT: updated bank details – overdue invoice”

> Thanks for checking. Yes, the new details are correct and our director has personally approved them. Please make the payment within the hour so we can release your next delivery. No need to call, the lines are still down.

Red flags:
- “our director has personally approved them” — *unusual*: Name-dropping authority is used to make you stop asking questions.
- “within the hour” — *urgent*: The deadline has got even tighter: more pressure, less time to check.
- “No need to call” — *secret*: Again steering you away from the one check that would expose them.

- Effect: *flow*: email travels internet → asset:office:IT — says: “The 'confirmation' comes back from the fraudster's side of the internet.”
→ next: d2

**d2 · Decision** — They've 'confirmed' it. What now?

- **BEST** · Stop. Call the supplier on the number in our records and report both emails
  - Feedback: It's never too late to verify. A reply from the same email thread proves nothing.
  - AW-02 · no impact · → o4
  - Effect: *block*: money from asset:office:IT blocked before internet — says: “The payment is stopped before it leaves the site.”
  - Effect: *flow*: alert travels asset:office:IT → people:office — says: “A warning about the fake email goes out to colleagues.”
- **RISKY** · Pay it: they've confirmed in writing
  - Feedback: A confirmation from the same sender is no confirmation at all. Only a channel you already trust counts.
  - AW-02 · production +20, reputation +15, information +5 · → o3
  - Effect: *flow*: money travels asset:office:IT → internet — says: “The payment leaves the site for the fraudster's account.”

**o1 · Outcome** — Fraud stopped before any money moved

> The supplier's credit controller hasn't changed bank details and hasn't moved offices. Their email account may have been copied or spoofed. Your report lets IT block the sender and warn the rest of the finance team, two of whom had the same email.
>
> Nothing was lost, and the supplier thanks you for telling them.

**o2 · Outcome** — Payment held, but the check was weak

> Your colleague thought the email looked fine, but you kept the payment on hold until the supplier's account manager rang about the late invoice. Only then did everyone realise the email was fake.
>
> No money was lost, but the genuine invoice was paid late and nobody reported the fraud attempt for two days.

**o3 · Outcome** — The money has gone

> Two weeks later the real supplier chases the unpaid invoice. The payment went to a fraudster's account and the bank can't recover it. You still owe the supplier, deliveries are paused while it's sorted out, and the incident has to be explained to the directors and the insurer.
>
> The warning signs were all in the first email: unexpected, urgent, unusual and secret.

**o4 · Outcome** — Caught in time

> The supplier confirms they never sent either email. Replying told the fraudster your address is live, so expect more attempts, but no money moved. Your report lets IT block the sender and warn colleagues.
>
> Next time, skip the reply and go straight to a number you already hold.

### A2 — "Production is waiting" password reset

- ☐ Reviewed · Track: messages · Roles: allStaff · Zone: office · 4 min · Refs: AW-02, AW-03
- Summary: A chat message that seems to come from a senior manager asks you to approve a sign-in or share a code, quickly.

**e1 · Event (screen)** — Sign-in request on your phone

> You are at your desk in the {{zone:office.name}}. Your phone buzzes with a sign-in approval request for your work account: "Are you trying to sign in? Approve / Deny". You aren't signing in to anything.

- Effect: *flow*: login travels internet → asset:cloud:Cloud — says: “Someone out on the internet is trying to sign in to your work account.”
→ next: s1

**s1 · Message (chat)** — from: {{person:manager.name}} ({{person:manager.jobTitle}}) – external account

> Hi, it's me. I'm locked out and production is waiting on the schedule. IT sent a code to your phone by mistake, can you read it out to me or just press Approve? Need it in the next 5 mins. Don't bother IT, they're swamped. Just between us, thanks!

Red flags:
- “production is waiting” — *urgent*: Pressure about production is used to rush you past your normal caution.
- “IT sent a code to your phone by mistake” — *unexpected*: Sign-in codes go to the account owner. A code you didn't ask for means someone is trying to get into your account.
- “read it out to me or just press Approve” — *unusual*: Nobody genuine ever needs your code or your approval to sign in as themselves.
- “in the next 5 mins” — *urgent*: A tight deadline leaves no time to check.
- “Don't bother IT” — *secret*: Steering you away from IT stops the one check that would expose this.
- “Just between us” — *secret*: Requests for secrecy are a way to get round normal process.

- Effect: *flow*: chat travels internet → person:allStaff — says: “A chat message arrives, apparently from a manager, asking for your code.”
→ next: d1

**d1 · Decision** — What do you do?

- **BEST** · Deny the request, share nothing, check with {{person:manager.firstName}} on a number or in person you already know, and report it to IT
  - Feedback: Denying stops the sign-in, checking through a known channel confirms it wasn't them, and reporting lets IT secure your account.
  - AW-02 · no impact · → o1
  - Effect: *block*: login from internet blocked before asset:cloud:Cloud — says: “The sign-in is denied: it never reaches your account.”
  - Effect: *padlock*: padlock closed on asset:cloud:Cloud
- **ACCEPTABLE** · Deny the request and ignore the message
  - Feedback: You stopped this attempt, but someone clearly has your password. Without a report, IT can't reset it or warn others.
  - AW-03 · information +10 · → o2
  - Effect: *block*: login from internet blocked before asset:cloud:Cloud — says: “The sign-in is denied: it never reaches your account.”
- **RISKY** · Press Approve: you don't want to hold up production
  - Feedback: Approving a sign-in you didn't start hands your account to whoever is asking.
  - AW-02 · information +25, reputation +10 · → e2
  - Effect: *padlock*: padlock open on asset:cloud:Cloud — says: “You approve it: the padlock on your cloud account opens for the attacker.”
- **RISKY** · Reply with the code from your phone
  - Feedback: A sign-in code is the last lock on your account. Sharing it gives the attacker full access.
  - AW-02 · information +25, reputation +10 · → e2
  - Effect: *flow*: data travels person:allStaff → internet — says: “The code goes out to the attacker.”
  - Effect: *padlock*: padlock open on asset:cloud:Cloud — says: “The padlock on your cloud account opens for the attacker.”

**e2 · Event (screen)** — Ten minutes later

> Colleagues start asking why you've emailed them an 'updated schedule' link. You didn't send anything. Your sent folder shows dozens of messages you don't recognise.

- Effect: *flow*: email travels asset:cloud:Cloud → people:office — says: “Fake 'updated schedule' emails go out from your account to colleagues.”
→ next: d2

**d2 · Decision** — Your account is being misused. What now?

- **BEST** · Report it to IT straight away and tell colleagues not to open the link, even though it means admitting you approved it
  - Feedback: Fast, honest reporting is what limits the damage. Everyone makes mistakes: hiding them is what makes them expensive.
  - AW-03 · no impact · → o3
  - Effect: *flow*: alert travels person:allStaff → supplier:itProvider — says: “You report it straight away to IT support.”
  - Effect: *padlock*: padlock closed on asset:cloud:Cloud — says: “IT lock the account: the padlock closes again.”
- **ACCEPTABLE** · Change your password quietly and hope nobody notices
  - Feedback: Changing the password helps, but colleagues may still open the link and IT can't check what else was accessed.
  - AW-03 · information +10, reputation +10 · → o4
  - Effect: *padlock*: padlock closed on asset:cloud:Cloud — says: “The password changes and the padlock closes, but nobody else knows to check.”
- **RISKY** · Say nothing: it's an IT problem
  - Feedback: Cyber security is everyone's job. Staying silent gives the attacker more time inside the business.
  - AW-03 · information +20, reputation +15, production +10 · → o4
  - Effect: *spread*: infection spreads asset:cloud:Cloud → asset:cloud:Cloud:2 → asset:office:IT — says: “Nobody stops it: the attacker uses your account to reach other systems.”

**o1 · Outcome** — Account protected

> {{person:manager.firstName}} never sent the message: the chat came from an outside account using their name and photo. IT ({{supplier:itProvider.name}}) resets your password, checks your account and warns other staff, three of whom had the same message.
>
> You spotted it, stopped it and told the people who could fix it.

**o2 · Outcome** — Stopped, but not reported

> The attacker gave up on you, but they still had your password. A week later IT notices odd sign-in attempts and finds the same trick worked on a colleague who did press Approve.
>
> A quick report would have got your password reset and the warning out sooner.

**o3 · Outcome** — Damage limited by fast reporting

> IT locks your account within minutes, removes the emails and checks what was accessed. Two colleagues had clicked the link and their passwords are reset too.
>
> It was a stressful morning, but because you reported quickly, customers and suppliers didn't receive the emails.

**o4 · Outcome** — The attack spread

> The fake 'schedule' emails reach customers and suppliers from a trusted address. Several people sign in through the link and lose their own passwords. IT only finds out days later, when a customer complains.
>
> The longer an incident stays hidden, the bigger it gets.

### A3 — The USB stick in the car park

- ☐ Reviewed · Track: devices · Roles: engineer · Zone: engineering · 4 min · Refs: AW-04a
- Summary: You find a labelled USB stick, and later a contractor offers you an updated program on theirs.

**e1 · Event (observation)** — Found in the car park

> Walking in from the car park, you spot a USB stick on the ground near the entrance to {{zone:engineering.name}}. It has a printed label: "Q3 bonuses – CONFIDENTIAL".

- Effect: *glint*: something glints at carpark — says: “A USB stick glints on the ground in the car park.”
→ next: d1

**d1 · Decision** — What do you do with the USB stick?

- **BEST** · Don't plug it in anywhere. Hand it to IT or your manager as a found device and say where you found it
  - Feedback: Unknown media is never authorised. Handing it in lets IT deal with it safely and spot whether someone is targeting the site.
  - AW-04a · no impact · → s1
  - Effect: *block*: usb from carpark blocked before asset:engineering:IT:2 — says: “The stick never goes near a computer: it's handed in unopened.”
- **ACCEPTABLE** · Throw it in the bin
  - Feedback: Safe for you, but nobody learns that someone may be leaving USB sticks around the site. Escalate it instead.
  - AW-04a · information +5 · → s1
- **RISKY** · Plug it into a spare laptop to find out whose it is
  - Feedback: A tempting label is the bait. Plugging in unknown media can run harmful software before you see a single file.
  - AW-04a · information +20, production +5 · → e2
  - Effect: *flow*: usb travels carpark → asset:engineering:IT:2 — says: “The stick is plugged into the engineering laptop.”

**e2 · Event (screen)** — Nothing much seems to happen

> The laptop shows one spreadsheet that won't open. You shrug, pull the stick out and put it in your pocket. Nobody else knows you plugged it in.

- Effect: *spread*: infection spreads asset:engineering:IT:2 → router → asset:production:OT:all — says: “Nothing shows on screen, but malware from the stick spreads from the laptop towards the production machines.”
→ next: s1

**s1 · Message (inPerson)** — from: A visiting contractor

> Morning! I've got the updated program for the {{asset:OT.name}} here on my stick. Can you just load it on your laptop now? Saves me waiting for the paperwork. It's the same as last time, nobody needs to know.

Red flags:
- “I've got the updated program” — *unexpected*: Nobody asked for a program change. Unplanned changes should come through the agreed change process.
- “Can you just load it on your laptop now?” — *urgent*: Being asked to do it 'now' skips scanning and approval.
- “Saves me waiting for the paperwork” — *unusual*: Skipping the paperwork means skipping the control that keeps production safe.
- “nobody needs to know” — *secret*: Secrecy around a production change is a big warning sign, however friendly the person.

→ next: d2

**d2 · Decision** — The contractor is waiting. What do you do?

- **BEST** · Thank them, but say program changes come through the approved change process and media gets scanned on the approved station first. Tell your manager they asked
  - Feedback: Authorise, follow process, escalate: the program can still be loaded later, safely and on record.
  - AW-04a · no impact · → o1
  - Effect: *block*: usb from zone:engineering blocked before asset:production:OT — says: “The contractor's stick is turned away: program changes go through the approved process.”
- **ACCEPTABLE** · Scan the stick with the laptop's malware protection, then load the program
  - Feedback: Scanning is a good habit, but it doesn't approve the change. An unapproved program can still be wrong or unsafe.
  - AW-04a · production +10 · → o2
  - Effect: *flow*: usb travels zone:engineering → asset:engineering:IT:2 — says: “The stick is scanned on the laptop. Nothing is found, but nobody has approved the program.”
- **RISKY** · Load it now: they've done this before
  - Feedback: Familiar faces don't make unapproved media safe. You've connected an unknown device straight into the route to production.
  - AW-04a · production +25, people +10, information +10 · → o3
  - Effect: *flow*: file travels asset:engineering:IT:2 → asset:production:OT — says: “An unchecked program file goes from the laptop to the machine.”
  - Effect: *machineState*: asset:production:OT becomes erratic
  - Effect: *beacon*: warning beacon on at asset:production:OT (with the previous effect)

**o1 · Outcome** — Process followed, nothing lost

> Your manager checks with the contractor's company: there was a genuine update, but it hadn't been approved yet. It's scanned, tested and loaded the next day with a change record.
>
> IT also confirms the car-park USB stick contained hidden software designed to run when plugged in. Several sticks were found around the site.

**o2 · Outcome** — Scanned, but not approved

> The scan came back clean, but the program was an old version with the wrong settings. A whole batch has to be scrapped and redone, and the shift loses half a day.
>
> Scanning checks for malware. Only the change process checks the program is the right one.

**o3 · Outcome** — An unknown device reached production

> The stick also carried software that spread to the engineering laptop. IT has to take the laptop and the machine's program library offline to check them, and production stops while it's cleaned up.
>
> Anything that connects to production equipment must be authorised and follow the agreed process, every time.

### A4 — The machine program that changed overnight

- ☐ Reviewed · Track: devices · Roles: operator · Zone: production · 4 min · Refs: AW-04b, AW-05
- Summary: At the start of your shift the machine's program has changed, nobody recorded it, and the machine is behaving oddly.

**e1 · Event (machineHmi)** — {{asset:OT.name}}: program P-2214, modified 02:47

> Start of shift on the {{zone:production.name}}. The screen shows today's machine program was modified at 02:47 last night. There is no entry in the change log and no planned maintenance. On the first test run the machine moves faster than usual and the first parts come out of tolerance.

- Effect: *machineState*: asset:production:OT becomes erratic — says: “The machine runs faster than usual and moves erratically.”
- Effect: *beacon*: warning beacon on at asset:production:OT (with the previous effect)
→ next: d1

**d1 · Decision** — You're the operator. What do you do?

- **BEST** · Stop the machine using the normal safe stop procedure, don't change anything, and tell your shift lead straight away
  - Feedback: An unexpected, unrecorded change is not 'controlled'. Stopping safely and reporting protects people first, then production.
  - AW-04b · production +5 · → s1
  - Effect: *machineState*: asset:production:OT becomes stopping — says: “Safe stop: the machine winds down under control.”
- **ACCEPTABLE** · Finish the current sheet, then stop and mention it to the shift lead at break
  - Feedback: You did report it, but running on with a machine behaving oddly risks scrap and safety. Report early.
  - AW-05 · production +10, people +5 · → s1
  - Effect: *machineState*: asset:production:OT becomes stopping — says: “It runs on for the rest of the sheet, then winds down.”
- **RISKY** · Reload last week's version of the program from the USB stick in the drawer and carry on
  - Feedback: 'Fixing' it yourself destroys the evidence of what changed and how, and the cause is still there.
  - AW-04b · production +20, information +15 · → e2
  - Effect: *flow*: file travels asset:engineering:IT → asset:production:OT — says: “Last week's program is loaded over the changed one: the evidence is overwritten.”
  - Effect: *machineState*: asset:production:OT becomes erratic — says: “The machine still misbehaves.”
- **RISKY** · Carry on: it probably just needs recalibrating
  - Feedback: Machine behaviour that isn't expected is a safety issue first. Never run on and hope.
  - AW-04b · people +30, production +25 · → e2
  - Effect: *machineState*: asset:production:OT becomes erratic — says: “Carrying on: the machine keeps misbehaving.”

**e2 · Event (observation)** — Twenty minutes later

> The machine overruns and trips its emergency stop. Nobody is hurt, but a batch is scrap and the machine won't restart. Your shift lead comes over and asks what happened.

- Effect: *machineState*: asset:production:OT becomes stopped — says: “The machine overruns and trips its emergency stop.”
→ next: s1

**s1 · Message (inPerson)** — from: Your shift lead

> Right, the machine is stopped. Before engineering arrive, what do we do about the screen and the program, and what do we tell them?

→ next: d2

**d2 · Decision** — What do you suggest?

- **BEST** · Leave the machine and program exactly as they are, photograph the screen, and write down the time, what we saw and what we did
  - Feedback: Preserve and explain: the evidence shows engineers and IT what changed, which makes recovery quicker and safer.
  - AW-05 · no impact · → o1
  - Effect: *isolate*: asset:production:OT isolated from the network — says: “The machine and its program are left exactly as they are, cut off for the investigation.”
  - Effect: *flow*: alert travels person:operator → person:manager — says: “It's reported, with what you saw and when.”
- **ACCEPTABLE** · Write it up at the end of the shift
  - Feedback: Writing it up is right, but details fade fast. Note the times and what you saw while it's fresh.
  - AW-05 · production +5 · → o2
- **RISKY** · Clear the error and reset the machine so the next shift can start cleanly
  - Feedback: Clearing errors wipes the evidence, and the next shift inherits a machine nobody understands.
  - AW-05 · production +15, information +10 · → o3
  - Effect: *machineState*: asset:production:OT becomes running — says: “The error is cleared and the machine reset: the evidence is gone.”
  - Effect: *beacon*: warning beacon off at asset:production:OT (with the previous effect)

**o1 · Outcome** — Stopped safely and recovered

> With the screen photos and your notes, engineering and IT trace the change to a remote connection that had been left open. They close it, restore the approved program from a known-good copy and check the machine before restarting.
>
> The machine is back in production by lunchtime. Your notes go into the incident record.

**o2 · Outcome** — Recovered, slowly

> Engineering restore the approved program, but nobody can say exactly when the odd behaviour started or which batches were affected, so the whole morning's output is re-inspected.
>
> A few notes at the time would have saved hours.

**o3 · Outcome** — The evidence is gone

> With the errors cleared and the program overwritten, nobody can tell what changed or how. Engineering can't be sure the machine is safe, so it stays offline for two days of checks, and the cause may still be there.
>
> Stop safely, preserve, report, explain: in that order.

### A5 — Remote support call from "the machine vendor"

- ☐ Reviewed · Track: people · Roles: engineer · Zone: production · 5 min · Refs: AW-04c
- Summary: A caller says they're from the machine vendor and need remote access right now for an urgent fix.

**s1 · Message (phone)** — from: Caller: "{{supplier:machineVendor.name}} support" (withheld number)

> Hi, this is Dan from {{supplier:machineVendor.name}} support. We've spotted a fault on your {{asset:OT.name}} from our end and need to push an urgent firmware fix before it damages the machine. I need you to open remote access for me right now, it'll only take ten minutes. Our ticket system is down so there's no reference number, and you don't need to bother your manager with it.

Red flags:
- “We've spotted a fault on your” — *unexpected*: You didn't report a fault. Unrequested contact about a problem you didn't know about is a common opener.
- “urgent firmware fix” — *urgent*: Urgency pushes you to skip the checks you'd normally make.
- “right now” — *urgent*: No time to confirm who's calling: that's the point.
- “Our ticket system is down so there's no reference number” — *unusual*: No reference means nothing you can check against your records.
- “you don't need to bother your manager” — *secret*: Cutting out the person who approves access is a red flag.

- Effect: *flow*: chat travels internet → person:engineer — says: “A caller claiming to be from {{supplier:machineVendor.name}} asks for remote access now.”
→ next: d1

**d1 · Decision** — Before: what do you do about the call?

- **BEST** · Say you'll call back. Hang up and ring {{supplier:machineVendor.name}} on the number in your supplier records to confirm who they are and why
  - Feedback: Before any access: confirm identity and purpose through a contact you already hold, not one the caller gives you.
  - AW-04c · no impact · → e1
  - Effect: *flow*: chat travels person:engineer → supplier:machineVendor — says: “You ring {{supplier:machineVendor.name}} back on the number you already have.”
- **ACCEPTABLE** · Tell them you need your manager's approval first and ask them to email the request
  - Feedback: Involving your manager is right, but an email from the caller proves nothing. Verify using contact details you already have.
  - AW-04c · production +5 · → e2
- **RISKY** · Open the remote connection: they know the machine model, so they must be genuine
  - Feedback: Knowing your machine model is easy to find out. Access without checking who is connecting hands control to a stranger.
  - AW-04c · production +30, people +15, information +20 · → o4
  - Effect: *remoteLine*: remote line internet → asset:production:OT: open — says: “A remote connection opens from an unknown caller straight to the machine.”
  - Effect: *beacon*: warning beacon on at asset:production:OT

**e1 · Event (observation)** — The real vendor

> The vendor's support desk says nobody called you, and they've logged the call as suspicious. They do have a genuine update due for the {{asset:OT.name}}, so you book a supervised session for next Tuesday morning.

→ next: d2

**e2 · Event (screen)** — An email arrives

> An email arrives with a 'remote access request form'. Your manager notices the sender's address is slightly wrong and rings the vendor on the number in your records. The vendor never called. They do have a genuine update due, so a supervised session is booked for next Tuesday.

→ next: d2

**d2 · Decision** — During: it's Tuesday and the genuine vendor engineer is ready. How do they connect?

- **BEST** · Enable the approved remote connection just for this session, and watch the screen while they work
  - Feedback: During: use the agreed connection, only for as long as needed, with someone supervising.
  - AW-04c · no impact · → d3
  - Effect: *remoteLine*: remote line supplier:machineVendor → asset:production:OT: supervised — says: “The approved connection opens for this job only, with someone watching the whole time.”
- **ACCEPTABLE** · Enable the approved connection and check in with them at the end
  - Feedback: The right route, but nobody sees what happens during the session. Supervise it.
  - AW-04c · production +5 · → d3
  - Effect: *remoteLine*: remote line supplier:machineVendor → asset:production:OT: open — says: “The approved connection opens, but nobody is watching all the time.”
- **RISKY** · Let them install their own remote tool on the machine PC so they can connect whenever they need to
  - Feedback: An extra, always-available way in that you don't control is exactly what attackers look for.
  - AW-04c · production +10, information +15 · → d3
  - Effect: *remoteLine*: remote line supplier:machineVendor → asset:production:OT: open — says: “The vendor's own remote tool goes on: a way in that you don't control.”

**d3 · Decision** — After: the update is done. What now?

- **BEST** · Close the connection, check the machine runs as expected, and record what was changed and by whom
  - Feedback: After: close access, check the result and keep a record, so any future problem can be traced.
  - AW-04c · no impact · → o1
  - Effect: *remoteLine*: remote line supplier:machineVendor → asset:production:OT: closed — says: “The connection is closed and the machine checked: running as expected.”
- **ACCEPTABLE** · Close the connection and leave the paperwork for later
  - Feedback: Closing access is the key step, but without a record nobody will know what changed.
  - AW-04c · information +5 · → o2
  - Effect: *remoteLine*: remote line supplier:machineVendor → asset:production:OT: closed
- **RISKY** · Leave access open in case they need to come back
  - Feedback: An open connection is an open door, for anyone who finds it.
  - AW-04c · production +15, information +15 · → o3
  - Effect: *remoteLine*: remote line supplier:machineVendor → asset:production:OT: open — says: “The remote connection is left open in case they need it again.”

**o1 · Outcome** — Before, during and after: done properly

> The fake caller got nothing. The genuine update went in under supervision, the connection was closed, and the change record shows exactly what was done.
>
> The vendor adds a call-back check to their own process and thanks you for reporting the fake call.

**o2 · Outcome** — Safe, but undocumented

> Access was checked and closed, so the machine is safe. A month later the machine shows a new warning and nobody can say what the update changed, so the vendor has to be called back to investigate.
>
> A two-line record would have answered it in minutes.

**o3 · Outcome** — The door was left open

> The connection stays open for weeks. Nobody notices until the machine's program changes overnight with no record. The vendor says it wasn't them.
>
> Supplier access needs closing down after every session, not just checking at the start.

**o4 · Outcome** — A stranger had control of the machine

> The caller wasn't from the vendor. Once connected, the machine's programs were changed and the controller locked. Production on that line stops for several days while the real vendor rebuilds and checks the machine, and engineers must confirm it's safe before anyone works near it again.
>
> Before any supplier connects: confirm who they are and why, through a contact you already trust.

### A6 — The screen that says your files are locked

- ☐ Reviewed · Track: devices · Roles: allStaff · Zone: stores · 5 min · Refs: AW-05, AW-01
- Summary: The dispatch computer shows a ransom-style message. Put the reporting steps in order, then decide what to do.

**e1 · Event (screen)** — YOUR FILES HAVE BEEN LOCKED

> You come back to the shared computer in {{zone:stores.name}} after loading a delivery. The screen is red. A message says all files have been locked, shows a countdown timer and tells you how to pay to get them back. The icon for today's delivery schedule has turned into a blank page.

- Effect: *screenLock*: screens lock: asset:stores:IT+Mobile — says: “The dispatch screen turns into a ransom message: the files are locked.”
→ next: q1

**q1 · Sequence** — Before you act: put the four steps for reporting early in the right order. (AW-05)

Shown in this order:
- Report: tell IT or your manager straight away, using the agreed route
- Explain: say what you saw, when, and what you did
- Stop safely: stop using it, don't click anything and don't try to fix it
- Preserve: leave it switched on and as it is, don't delete anything, and note what's on screen

Correct order: stop → preserve → report → explain · → next: d1

**d1 · Decision** — Back to the red screen. A delivery is due out in an hour. What do you actually do?

- **BEST** · Don't switch it off or try to fix it. Stop using it, keep others off it, photograph the screen and report it straight away. Only disconnect it from the network if our procedure says so
  - Feedback: Reporting immediately gives the right people the most time to act, and leaving it on keeps the evidence. The decision to disconnect or shut down systems belongs to management, following the organisation's procedure.
  - AW-05 · production +10 · → o1
  - Effect: *isolate*: asset:stores:IT+Mobile isolated from the network — says: “Reported within minutes: IT isolate the dispatch device and the spread stops there.”
- **ACCEPTABLE** · Leave it exactly as it is, finish loading the delivery, then report it
  - Feedback: Not touching it was right, but report straight away: every minute unreported gives it more time to spread.
  - AW-05 · production +15, information +10 · → o4
  - Effect: *screenLock*: screens lock: asset:stores:IT+Mobile:all — says: “While the delivery is loaded, the message reaches more dispatch screens.”
  - Effect: *isolate*: asset:stores:IT+Mobile:all isolated from the network — says: “Reported at last: IT isolate the affected dispatch devices.”
- **RISKY** · Switch it off at the wall to stop it, then go and find a manager
  - Feedback: Switching off can destroy evidence of how the attack got in and what it touched. Leave it on and report it: the decision to disconnect or shut down systems belongs to management.
  - AW-05 · production +20, information +20, reputation +10 · → o2
  - Effect: *isolate*: asset:stores:IT+Mobile isolated from the network — says: “Switched off at the wall: it stops, but the evidence of how it got in goes with it.”
- **RISKY** · Try to fix it yourself: restart it, or follow the on-screen instructions to get the files back so the deliveries can go out
  - Feedback: Trying to fix it destroys evidence and wastes time, and paying guarantees nothing. It isn't your decision to make: report it so the right people can respond.
  - AW-01 · production +30, information +25, reputation +25, people +5 · → o3
  - Effect: *spread*: infection spreads asset:stores:IT+Mobile → router → asset:office:IT → asset:production:IT — says: “Restarting doesn't help: the infection spreads from dispatch across the network.”
  - Effect: *screenLock*: screens lock: asset:any:IT+Mobile:all — says: “Screens lock one by one across the site.”
  - Effect: *machineState*: asset:production:OT:all becomes stopping — says: “With production planning locked, the line slows and stops.”

**o1 · Outcome** — What happened next: contained

> IT isolate the dispatch computer within minutes and find it's the only device affected. Today's deliveries go out a few hours late using the schedule from the cloud system.
>
> People: drivers kept safe on paper run sheets. Production: half a day of disruption in dispatch. Information: no customer data taken. Reputation: two customers told of a short delay.

**o2 · Outcome** — What happened next: contained, but the evidence was lost

> Switching off stopped that computer, but IT lost the evidence of how the attack got in and what it reached. They have to treat every device in the area as suspect and check each one before anyone can use them.
>
> People: no one hurt. Production: dispatch runs on paper for two days. Information: unclear what was accessed or copied. Reputation: several customers told of delays.

**o3 · Outcome** — What happened next: it spread

> By the afternoon the locked-files message is on computers across the site, including the office and production planning. Deliveries stop, production plans are lost and customer records may have been copied.
>
> People: drivers and site teams stood down and unsure what's safe. Production: days of lost output. Information: customer and staff data at risk. Reputation: customers, insurers and possibly regulators must be told.

**o4 · Outcome** — What happened next: contained, a little late

> By the time you reported it, the message had also appeared on the second dispatch computer. IT isolate both, and today's deliveries go out late from the cloud copy of the schedule.
>
> People: drivers kept safe on paper run sheets. Production: most of a day of disruption in dispatch. Information: still being checked. Reputation: several customers told of delays.

### A7 — Your parcel is held

- ☐ Reviewed · Track: messages · Roles: allStaff, operator · Zone: stores · 3 min · Refs: AW-02, AW-05
- Summary: A text on the dispatch phone says a parcel is held and asks for a small payment.

**s1 · Message (sms)** — from: +44 7700 900461

> PARCEL HELD: we tried to deliver your parcel today but there is a £1.45 redelivery fee to pay. Pay within 2 hours or it will be returned to the sender: parcel-redelivery-uk.example/pay. Do not reply to this message.

Red flags:
- “we tried to deliver your parcel today” — *unexpected*: Nobody here was expecting a parcel on the dispatch handset. Messages you weren't expecting deserve a second look.
- “Pay within 2 hours” — *urgent*: A short deadline is there to stop you thinking it through or checking.
- “a £1.45 redelivery fee” — *unusual*: A tiny fee by text link is a classic hook: the real target is the card or sign-in details the page asks for.
- “Do not reply to this message” — *unusual*: You can't check with the sender, only follow the link they want you to use.

- Effect: *flow*: sms travels internet → asset:stores:Mobile — says: “A text message arrives on the dispatch handset.”
→ next: d1

**d1 · Decision** — The text is on the {{asset:Mobile.name}} you use for deliveries. What do you do?

- **BEST** · Don't tap the link. Report the text the way your company asks (to IT or your manager; a scam text can also be forwarded to 7726), then delete it
  - Feedback: Unexpected, urgent and unusual: three warning signs. Reporting means IT can warn everyone else who gets the same text.
  - AW-02 · no impact · → o1
  - Effect: *block*: sms from internet blocked before asset:stores:Mobile — says: “The link is never opened: the text is reported and deleted.”
- **ACCEPTABLE** · Delete it and get on with the shift
  - Feedback: Safe for you, but nobody else is warned, and the same text may be on every handset in the team.
  - AW-02 · information +5 · → o3
- **RISKY** · Tap the link to see whether it's a real delivery
  - Feedback: The link is the trap. Checking a delivery means going to the courier's own site or app, never a link in a text.
  - AW-02 · information +15 · → e1
  - Effect: *flow*: login travels asset:stores:Mobile → internet — says: “The handset opens a page that looks like a courier's site.”

**e1 · Event (screen)** — A payment page

> The page looks like a courier's website. It asks for your name, address and card number, then for the sign-in of the company email account on the handset "to confirm your identity".

→ next: d2

**d2 · Decision** — The page wants your details. What now?

- **BEST** · Close it and tell IT or your manager straight away exactly what you tapped and what you saw
  - Feedback: Reporting early, even after a slip, is what limits the damage. IT can check the handset and the account.
  - AW-05 · no impact · → o2
  - Effect: *block*: login from asset:stores:Mobile blocked before internet — says: “Nothing is typed in: the page is closed and reported.”
- **ACCEPTABLE** · Close it and say nothing: you didn't type anything in
  - Feedback: Probably no harm done, but IT can't warn others or check the handset if nobody tells them.
  - AW-05 · information +5 · → o3
- **RISKY** · Fill it in: it's only £1.45
  - Feedback: The fee was never the point. Card details and the company email sign-in are now with someone else.
  - AW-02 · information +25, reputation +10 · → o4
  - Effect: *flow*: login travels asset:stores:Mobile → internet — says: “Card details and the email sign-in go to the fake page.”
  - Effect: *padlock*: padlock open on asset:cloud:Cloud — says: “Someone else signs in to the company email.”

**o1 · Outcome** — Reported, and others warned

> IT sends a warning to the dispatch team: three more handsets had the same text, and nobody tapped the link.
>
> A short report turned one person's good catch into everyone's.

**o2 · Outcome** — A slip, caught early

> IT checks the handset and resets the email password as a precaution. Nothing was taken.
>
> Telling someone straight away is what made this a non-event.

**o3 · Outcome** — Nothing happened to you

> You were fine, but a colleague on the next shift got the same text and paid. Nobody had warned the team.
>
> Report scam messages, even when you didn't fall for them.

**o4 · Outcome** — Details handed over

> The card is used within the hour, and the company email account starts sending the same scam to customers. IT has to lock the account and contact everyone who received it.
>
> Check deliveries on the courier's own app or website, never through a link in a text.

### A8 — The boss on the phone

- ☐ Reviewed · Track: messages · Roles: manager, allStaff · Zone: office · 4 min · Refs: AW-02 · **Beyond the handout**
- Summary: A call that sounds exactly like the managing director asks finance for an urgent same-day payment.

**s1 · Message (phone)** — from: Caller: {{person:board.name}} ({{person:board.jobTitle}})

> It's me. I'm about to go into a meeting with a new customer and I need you to make a same-day payment of £18,400 to secure their order. I'll text you the account details. Don't mention it to anyone yet, it's confidential until the deal is signed. My battery's nearly dead, so just get it done before two o'clock.

Red flags:
- “make a same-day payment of £18,400” — *unexpected*: A large payment out of the blue, outside the usual approval process.
- “get it done before two o'clock” — *urgent*: A deadline that leaves no time to check.
- “I'll text you the account details” — *unusual*: New bank details by text, for a supplier nobody has set up, is not how payments are normally made.
- “Don't mention it to anyone yet” — *secret*: Secrecy cuts out the colleagues who would normally catch a mistake.

- Effect: *flow*: call travels internet → asset:office:IT — says: “A call comes in to the finance office. The voice sounds just like {{person:board.jobTitle}}.”
→ next: d1

**d1 · Decision** — The voice sounds exactly like {{person:board.firstName}}. What do you do?

- **BEST** · Say you'll call straight back, then ring {{person:board.firstName}} on the number you already have, and follow the normal payment approval, whoever is asking
  - Feedback: Voices can be copied. Calling back on a number you already trust is the check that works, and a real boss will understand.
  - AW-02 · no impact · → o1
  - Effect: *block*: money from asset:office:IT blocked before internet — says: “No payment goes out until the request is checked on a known number.”
- **ACCEPTABLE** · Ask a question only the real {{person:board.firstName}} would know
  - Feedback: Better than nothing, but a lot about a business and its people can be found online. A call back on a known number is stronger.
  - AW-02 · no impact · → e1
- **RISKY** · Make the payment: it's definitely their voice, and they're the boss
  - Feedback: Recognising a voice isn't proof any more. Pressure plus secrecy plus new bank details is the pattern of this fraud.
  - AW-02 · reputation +15, production +10, information +5 · → o3
  - Effect: *flow*: money travels asset:office:IT → internet — says: “£18,400 leaves the company account.”

**e1 · Event (observation)** — They know the answer

> The caller answers your question easily and sounds irritated: "Come on, we haven't got time for this." A text arrives with the account details.

→ next: d2

**d2 · Decision** — They passed your question. Now what?

- **BEST** · Still call back on the number you already have before paying anything
  - Feedback: The right check doesn't change because the caller is convincing or cross.
  - AW-02 · no impact · → o2
  - Effect: *block*: money from asset:office:IT blocked before internet — says: “The payment is held until the call back.”
- **ACCEPTABLE** · Ask a second person in finance to approve it before it goes
  - Feedback: Two people is a good control, but neither of you has checked who was really on the phone.
  - AW-02 · reputation +5 · → o4
- **RISKY** · Pay it now
  - Feedback: A good answer to a question doesn't prove who is calling.
  - AW-02 · reputation +15, production +10, information +5 · → o3
  - Effect: *flow*: money travels asset:office:IT → internet — says: “£18,400 leaves the company account.”

**o1 · Outcome** — It wasn't them

> {{person:board.firstName}} answers from their desk: there's no new customer and no payment. The call used a copy of their voice, probably made from a video on the company website.
>
> You report the call so everyone in finance knows what to listen for.

**o2 · Outcome** — Checked anyway

> The call back reaches the real {{person:board.firstName}}, who knew nothing about it. The caller had found the answer to your question on social media.
>
> Your check held because you didn't stop at the first one.

**o3 · Outcome** — The money has gone

> {{person:board.firstName}} walks in an hour later and knows nothing about it. The bank is contacted, but most of the money has already been moved on.
>
> Any request to pay, however senior it sounds, is checked on a number you already trust.

**o4 · Outcome** — Caught by the second check

> Your colleague hesitates and rings {{person:board.firstName}} before approving. The request was fake.
>
> Two people helped, but only the call back on a known number proved it.

### A9 — The real supplier, the wrong account

- ☐ Reviewed · Track: messages · Roles: manager, allStaff · Zone: office · 4 min · Refs: AW-02
- Summary: A genuine supplier's email account, in a thread you know, asks for payments to go to a new bank account.

**s1 · Message (email)** — from: Accounts, {{supplier:materialsSupplier.name}} · subject: “RE: RE: Invoice 30418, March delivery”

> Hi, thanks for confirming the March delivery below. Please note our bank has changed this month, so this invoice and all future payments need to go to our new account (details attached). Could you process it today, as our finance cut-off is tonight. Please reply to this email only while our phone lines are being upgraded. Many thanks, Accounts

Red flags:
- “our bank has changed this month” — *unexpected*: A change of bank details is exactly what fraudsters want you to accept, even in a genuine thread.
- “all future payments need to go to our new account” — *unusual*: Every future payment rerouted at once: worth a phone call.
- “Could you process it today” — *urgent*: A same-day deadline leaves no time to check.
- “Please reply to this email only” — *secret*: If you can only reply by email, you can only reach whoever is reading that mailbox.

- Effect: *flow*: email travels supplier:materialsSupplier → asset:office:IT — says: “An email arrives from {{supplier:materialsSupplier.name}}'s real address, in a thread you recognise.”
→ next: d1

**d1 · Decision** — It's from their real address, in a thread you've used for weeks. What do you do?

- **BEST** · Phone {{supplier:materialsSupplier.name}} on the number in your own records (not one from the email) to confirm the change before paying, and tell your manager
  - Feedback: A real address in a real thread only proves the mailbox, not who is using it. A phone call to a number you already have does.
  - AW-02 · no impact · → o1
  - Effect: *block*: money from asset:office:IT blocked before internet — says: “No payment goes to the new account until the supplier confirms by phone.”
- **ACCEPTABLE** · Reply to the email asking them to confirm the new details
  - Feedback: Asking is good, but the reply goes straight back to whoever controls the mailbox.
  - AW-02 · no impact · → e1
  - Effect: *flow*: email travels asset:office:IT → supplier:materialsSupplier — says: “Your reply goes back into the same mailbox.”
- **RISKY** · Update the bank details and pay: it's their real email address
  - Feedback: This is how a hacked mailbox is used: genuine address, genuine history, false bank details.
  - AW-02 · reputation +10, production +15, information +5 · → o3
  - Effect: *flow*: money travels asset:office:IT → internet — says: “The payment goes to an account the supplier doesn't own.”

**e1 · Event (screen)** — A quick reply

> Two minutes later: "Yes, confirmed, the new account is correct. Please go ahead today. Thanks!"

→ next: d2

**d2 · Decision** — They've confirmed by email. Now what?

- **BEST** · Phone them on the number in your records anyway before changing anything
  - Feedback: An email confirming an email isn't a check. The phone call is.
  - AW-02 · no impact · → o2
- **ACCEPTABLE** · Hold the payment and ask your manager what to do
  - Feedback: Holding it is wise. Your manager will still need to check with the supplier on a known number.
  - AW-02 · no impact · → o4
- **RISKY** · Pay today as asked
  - Feedback: The confirmation came from the same mailbox that asked for the change.
  - AW-02 · reputation +10, production +15, information +5 · → o3
  - Effect: *flow*: money travels asset:office:IT → internet — says: “The payment goes to an account the supplier doesn't own.”

**o1 · Outcome** — Their mailbox had been taken over

> {{supplier:materialsSupplier.name}} hasn't changed banks. Someone had got into their email account and was replying to their customers' threads. They warn everyone they trade with.
>
> Your call protected your money and theirs.

**o2 · Outcome** — The phone call settled it

> The supplier knew nothing about the emails. Their account had been hacked, and the "confirmation" was the fraudster.
>
> Always check a change of bank details on a number you already have.

**o3 · Outcome** — Paid to the wrong account

> A month later, {{supplier:materialsSupplier.name}} chases the unpaid invoice. The money went to a fraudster, and you still owe the supplier.
>
> Changes to bank details are checked by phone on a known number, every time.

**o4 · Outcome** — Held, then checked

> Your manager rings the supplier: their mailbox had been hacked. The payment is made to the right account a day late, with an apology.
>
> Holding a payment while you check is always fine.

### A10 — Right behind you at the gate

- ☐ Reviewed · Track: people · Roles: allStaff, operator · Zone: production · 4 min · Refs: AW-03, AW-05 · **Beyond the handout**
- Summary: A man in hi-vis follows you through the staff gate and onto the shop floor without signing in.

**e0 · Event (observation)** — Someone at your shoulder

> You badge in through the staff gate. A man in a hi-vis jacket with a clipboard is right behind you. "Cheers, mate. I'm from the fire alarm company, they're expecting me on {{zone:production.name}}." He hasn't got a visitor badge.

- Effect: *walk*: a visitor walks from carpark to gate — says: “A man in hi-vis walks up close behind you at the staff gate.”
→ next: d1

**d1 · Decision** — The gate is opening. What do you do?

- **BEST** · Politely ask him to sign in at reception, where he'll get a badge and be met. Let the gate close behind you
  - Feedback: Friendly and firm. Signing in is how the site knows who is here and why, and genuine contractors expect it.
  - AW-03 · no impact · → o1
  - Effect: *walk*: a visitor walks from gate to zone:office — says: “He's sent round to reception to sign in.”
- **ACCEPTABLE** · Let him in, but walk him to reception yourself
  - Feedback: Kind, and you kept an eye on him, but he was on site before anyone knew he was there.
  - AW-03 · people +5 · → o2
  - Effect: *walk*: a visitor walks from gate to zone:office — says: “You walk him to reception.”
- **RISKY** · Hold the gate for him: he looks like he's meant to be here
  - Feedback: Hi-vis and a clipboard are easy to get. Holding the gate lets anyone past every check the site has.
  - AW-03 · people +10, information +10 · → e1
  - Effect: *walk*: a visitor walks from gate to zone:production — says: “He follows you straight onto the shop floor.”

**e1 · Event (observation)** — On the shop floor

> Twenty minutes later you see him on {{zone:production.name}}, photographing the {{asset:OT.name}} screen and an open cabinet of network equipment. Nobody has asked who he is.

- Effect: *flow*: photo travels asset:production:OT → internet — says: “He photographs the machine screen and the network cabinet.”
→ next: d2

**d2 · Decision** — What do you do now?

- **BEST** · Don't confront him alone. Tell your supervisor or the site manager straight away and describe what you saw
  - Feedback: Report early and explain what you saw: the right person can deal with him safely.
  - AW-05 · no impact · → o3
  - Effect: *beacon*: warning beacon on at asset:production:OT — says: “The supervisor is alerted and heads to the machine.”
- **ACCEPTABLE** · Go over and ask him who he's here to see
  - Feedback: Asking is reasonable, but tell a supervisor too: he may have a ready answer.
  - AW-03 · people +5 · → o4
- **RISKY** · Leave it: someone else must have let him in
  - Feedback: Everyone assuming someone else checked is how strangers end up on the shop floor.
  - AW-03 · information +20, production +10, reputation +5 · → o5
  - Effect: *flow*: photo travels asset:production:OT → internet — says: “The photos leave the site with him.”

**o1 · Outcome** — Signed in, or gone

> Reception has no fire alarm visit booked. By the time they ring the alarm company, the man has driven off.
>
> Holding the line at the gate is everyone's job, and it only takes a polite word.

**o2 · Outcome** — Kept an eye on him

> At reception it turns out no visit was booked, and he leaves. He was only on site for two minutes, with you beside him.
>
> Next time, ask him to wait at the gate and call reception to come and get him.

**o3 · Outcome** — Reported, and dealt with

> The site manager finds him and asks for ID. He leaves quickly. IT changes the passwords visible in his photos, and the network cabinet is locked.
>
> You reported what you saw without putting yourself at risk.

**o4 · Outcome** — A ready answer

> He says a name you don't recognise and carries on. You mention it to your supervisor at break; by then he's gone, with his photos.
>
> If something feels off, tell a supervisor straight away as well.

**o5 · Outcome** — Nobody asked

> A week later the machine's remote login is used from outside the company: the photo showed the login details on the screen. Production stops while it's investigated.
>
> If you see someone you don't know where they shouldn't be, report it.

### A11 — Record week!

- ☐ Reviewed · Track: people · Roles: allStaff, manager · Zone: production · 3 min · Refs: AW-03, AW-05 · **Beyond the handout**
- Summary: A proud team photo on social media shows a whiteboard with passwords and machine details.

**e0 · Event (screen)** — A proud post

> A colleague has posted a team photo on social media: "Record week on {{zone:production.name}}!" Behind the team you can read the whiteboard: the Wi-Fi password, the sign-in for the {{asset:OT.name}}, and the name of the company that supports it remotely. The post is public and has 40 likes.

- Effect: *flow*: photo travels zone:production → internet — says: “A photo of the team, and the whiteboard behind them, goes online.”
→ next: d1

**d1 · Decision** — You've spotted what's on the whiteboard. What do you do?

- **BEST** · Message your colleague privately to take the post down now, and tell your manager so the passwords are changed and the board is wiped
  - Feedback: Kind and quick: the post comes down, and the details in it stop working.
  - AW-03 · no impact · → o1
  - Effect: *padlock*: padlock closed on asset:production:OT — says: “The passwords on the whiteboard are changed.”
- **ACCEPTABLE** · Comment on the post telling them to remove it
  - Feedback: Right idea, but a public comment points everyone to exactly what you want hidden.
  - AW-03 · information +5 · → o2
- **RISKY** · Like it: it's a great photo
  - Feedback: Passwords and supplier names on a public post are an invitation.
  - AW-03 · information +15 · → e1
  - Effect: *flow*: photo travels internet → internet — says: “The photo is shared and saved by people you don't know.”

**e1 · Event (machineHmi)** — A sign-in at 3 a.m.

> A week later, the {{asset:OT.name}} screen shows the remote-support account signed in at 03:12. Nobody on the night shift used it.

- Effect: *padlock*: padlock open on asset:production:OT — says: “Someone outside the company signs in to the machine's remote support.”
→ next: d2

**d2 · Decision** — The night shift reports the odd sign-in. What should happen?

- **BEST** · Report it straight away so the remote access is closed and passwords changed. Leave the screen as it is for whoever investigates
  - Feedback: Report, preserve, explain: closing the access fast matters most, and the screen is evidence.
  - AW-05 · no impact · → o3
  - Effect: *isolate*: asset:production:OT isolated from the network — says: “The machine's remote access is cut off while it's checked.”
- **ACCEPTABLE** · Change the machine's password yourself
  - Feedback: Helpful, but the remote-support account may still be open, and nobody knows what was changed.
  - AW-05 · production +5 · → o4
- **RISKY** · Ignore it: the machine is still running
  - Feedback: Running normally now doesn't mean nobody is inside.
  - AW-05 · production +25, people +10 · → o5
  - Effect: *machineState*: asset:production:OT becomes erratic — says: “The machine starts behaving oddly.”

**o1 · Outcome** — Down in ten minutes

> Your colleague takes the post down, a bit embarrassed. The passwords are changed that afternoon, and the whiteboard now only shows the production targets.
>
> What's behind you in a photo matters as much as who's in it.

**o2 · Outcome** — Down, but seen

> The post comes down, but your comment drew attention to it and the photo had already been saved and shared. The passwords are changed the next day.
>
> A private message would have done the same job without the spotlight.

**o3 · Outcome** — Closed quickly

> IT closes the remote access and finds a sign-in from abroad using the password from the whiteboard. Nothing was changed on the machine.
>
> Fast reporting kept a near miss a near miss.

**o4 · Outcome** — Only half fixed

> The machine password is changed, but the remote-support account stays open until IT finds it two days later.
>
> Report it so the whole route in can be closed.

**o5 · Outcome** — Production stops

> Settings on the machine had been changed overnight. A batch is ruined and the line is down for a day while it's checked.
>
> An unexpected sign-in is always worth reporting.

### A12 — The password on the sticky note

- ☐ Reviewed · Track: devices · Roles: operator, allStaff · Zone: production · 3 min · Refs: AW-03, AW-05 · **Beyond the handout**
- Summary: A shared login is written on the shop-floor PC, and the same password is used for the ordering system.

**e0 · Event (observation)** — A sticky note on the screen

> On the shop-floor PC there's a sticky note: "Login: floor1 / Password: Shift2024!" Everyone on every shift uses it. You know the same password is used for the online ordering system, because the supervisor set them both up on the same day.

- Effect: *glint*: something glints at zone:production — says: “A sticky note with a shared password on the shop-floor PC.”
→ next: d1

**d1 · Decision** — What do you do about the sticky note?

- **BEST** · Take the note down and tell your supervisor: ask for the password to be changed, never reused elsewhere, and for people to have their own logins
  - Feedback: Shared, written down and reused: three problems with one fix. Your own login also shows what was done by whom.
  - AW-03 · no impact · → o1
  - Effect: *padlock*: padlock closed on asset:cloud:Cloud — says: “The ordering system gets its own password.”
- **ACCEPTABLE** · Take the note down and keep the password in your head
  - Feedback: The note's gone, but the password is still shared, and still opens the ordering system too.
  - AW-03 · information +5 · → o2
- **RISKY** · Leave it: it's handy on the night shift
  - Feedback: Anyone who walks past, or sees a photo of the screen, can sign in as everyone.
  - AW-03 · information +15 · → e1

**e1 · Event (screen)** — Signed in from somewhere else

> The ordering system shows a warning: "New sign-in from an unrecognised device." Next week's orders have been changed.

- Effect: *padlock*: padlock open on asset:cloud:Cloud — says: “Someone signs in to the ordering system with the shared password.”
→ next: d2

**d2 · Decision** — Someone has used the shared login. What do you do?

- **BEST** · Report it now, and say the same password is on the shop-floor PC so both get changed
  - Feedback: Report and explain everything you know: the shared password is the clue IT needs.
  - AW-05 · no impact · → o3
  - Effect: *padlock*: padlock closed on asset:cloud:Cloud — says: “Both passwords are changed and the stranger is signed out.”
- **ACCEPTABLE** · Change the orders back yourself
  - Feedback: Fixing the orders helps the customer, but whoever got in can still get in.
  - AW-05 · production +10 · → o4
- **RISKY** · Say nothing in case you get blamed for the sticky note
  - Feedback: Reporting early isn't about blame. Keeping quiet gives whoever got in more time.
  - AW-05 · production +20, reputation +15 · → o5
  - Effect: *flow*: data travels asset:cloud:Cloud → internet — says: “Customer orders are copied out of the ordering system.”

**o1 · Outcome** — One login each

> The supervisor sets up individual logins that week and changes the ordering system's password. The night shift gets a quick way to sign in that doesn't need a sticky note.
>
> A password that's shared, written down and reused is three risks at once.

**o2 · Outcome** — Out of sight, still shared

> A month later the ordering system is signed in to from outside using the old password: someone had photographed the note weeks before.
>
> Taking the note down was a start. The password needed changing too.

**o3 · Outcome** — Locked out quickly

> IT changes both passwords and finds the stranger had got in with the shared one. The orders are put right before anything ships.
>
> Your report joined the dots.

**o4 · Outcome** — Put right, for now

> The orders are fixed, but they're changed again the following night. Only then is it reported.
>
> Someone using your login is always reported, not just tidied up.

**o5 · Outcome** — Wrong orders shipped

> Changed orders go out to the wrong customers, and customer details are copied. It takes a week to unpick.
>
> Nobody is in trouble for reporting a problem early.

### A13 — Stolen from the van

- ☐ Reviewed · Track: devices · Roles: allStaff, manager · Zone: stores · 3 min · Refs: AW-05, AW-04a
- Summary: A driver calls: the delivery van has been broken into and the handheld with today's customer list has gone.

**s1 · Message (phone)** — from: Caller: your delivery driver

> Hi, it's me. I stopped for fuel and someone's broken into the van. They've taken my bag with the {{asset:Mobile.name}} in it. It's got today's delivery list with customers' addresses, and it's still signed in to our email. Should I just carry on with the round?

- Effect: *walk*: a thief walks from carpark to gate — says: “Someone walks off with the driver's bag and the handheld in it.”
→ next: d1

**d1 · Decision** — The driver is waiting. What do you tell them?

- **BEST** · Make sure they're safe and report it to the police; meanwhile you report the lost device to IT and your manager right now so it can be locked and signed out
  - Feedback: Stop safely, report straight away: the sooner IT knows, the less time anyone has with the device.
  - AW-05 · no impact · → q1
  - Effect: *screenLock*: screens lock: asset:stores:Mobile — says: “IT locks the handheld remotely.”
  - Effect: *padlock*: padlock closed on asset:cloud:Cloud — says: “The handheld is signed out of the company email.”
- **ACCEPTABLE** · Carry on with the round and report it when they're back
  - Feedback: The deliveries matter, but a device still signed in to email should be reported now, not at the end of the day.
  - AW-05 · information +10 · → o2
- **RISKY** · Don't worry about it: it's only a handheld, we'll buy another
  - Feedback: The device is cheap; the email account and the customer list on it aren't.
  - AW-04a · information +25, reputation +15 · → o3
  - Effect: *padlock*: padlock open on asset:cloud:Cloud — says: “Someone signs in to the company email from the stolen handheld.”

**q1 · Sequence** — Put what happens next in order. (AW-05)

Shown in this order:
- The driver makes sure they're safe and calls the police
- You report the lost handheld to IT straight away
- IT locks the device and signs it out of email and other accounts
- Your manager decides whether customers need to be told

Correct order: i1 → i2 → i3 → i4 · → next: o1

**o1 · Outcome** — Locked within minutes

> The handheld is locked and signed out before anyone can use it. Your manager checks what customer details were on it and decides who needs to know.
>
> Lost or stolen kit is reported straight away, whatever it cost.

**o2 · Outcome** — Five hours later

> By the time it's reported, the email account on the handheld has sent messages to customers asking them to update their payment details.
>
> Report lost devices as soon as you know, even mid-shift.

**o3 · Outcome** — More than a handheld

> The handheld is used to read company email and send fake invoices to customers. Several customers have to be told their details were on a stolen device.
>
> A lost device is reported straight away so it can be locked.

### A14 — Sent to the wrong Sam

- ☐ Reviewed · Track: devices · Roles: engineer, allStaff · Zone: engineering · 3 min · Refs: AW-05
- Summary: Customer drawings go to someone at a different customer because the email address filled itself in.

**e0 · Event (screen)** — The email has gone

> You've just emailed the full drawing pack for a customer's new building, with their site address and contact details, to "Sam". As it sends, you notice the address filled itself in: it went to a Sam at a different customer.

- Effect: *flow*: file travels asset:engineering:IT → internet — says: “Customer drawings go to the wrong email address.”
→ next: d1

**d1 · Decision** — The email has gone. What do you do?

- **BEST** · Tell your manager (or whoever handles data protection) straight away, try to recall the email, and politely ask the other Sam to delete it and confirm
  - Feedback: Report and explain: the business may need to decide quickly whether it has to tell the customer or anyone else.
  - AW-05 · no impact · → o1
  - Effect: *block*: file from internet blocked before internet — says: “The mistake is reported and the other Sam deletes the email.”
- **ACCEPTABLE** · Email the other Sam asking them to delete it, and leave it at that
  - Feedback: A good instinct, but the business needs to know too: it's their decision what happens next.
  - AW-05 · information +10 · → o2
- **RISKY** · Say nothing and hope they don't open it
  - Feedback: Mistakes happen. Hiding them is what turns a slip into a breach the business finds out about later.
  - AW-05 · information +20, reputation +15 · → o3

**o1 · Outcome** — Handled properly

> The other Sam confirms the email is deleted. Your manager tells the customer what happened and what was done about it; they appreciate the honesty.
>
> Reporting a mistake straight away is what makes it manageable.

**o2 · Outcome** — Deleted, but not told

> The other Sam deletes it. Weeks later, the customer hears about it from someone else and asks why nobody told them.
>
> The business can only handle a mistake it knows about.

**o3 · Outcome** — Found out later

> The other Sam's company works for a competitor of your customer. The drawings turn up in a rival bid, and your customer asks how.
>
> Tell someone straight away: everyone sends an email to the wrong person sometime.

### A15 — The AI wrote the quote

- ☐ Reviewed · Track: newtech · Roles: allStaff, engineer, manager · Zone: office · 3 min · Refs: AW-03 · **Beyond the handout**
- Summary: A colleague pastes a customer's drawings and the price list into a free public AI chatbot.

**s1 · Message (chat)** — from: A colleague in {{zone:office.name}}

> This AI chatbot is brilliant! I pasted in the customer's drawings and our price list and it wrote the whole quote in seconds. You should use it for the tender you're doing. It's free and you don't need to ask IT.

Red flags:
- “I pasted in the customer's drawings and our price list” — *unusual*: Customer drawings and prices are confidential. Pasting them into a public website sends them outside the company.
- “It's free” — *unusual*: Free public tools may keep what you type and use it to train themselves. Approved tools have agreed terms.
- “you don't need to ask IT” — *secret*: Skipping the people responsible for company information is a warning sign, however handy the tool.

- Effect: *flow*: file travels asset:office:IT → internet — says: “Customer drawings and the price list go to a public AI website.”
→ next: d1

**d1 · Decision** — You've got a tender to write. What do you do?

- **BEST** · Don't put customer or pricing information into a public AI tool. Ask your manager or IT which tools are approved, and mention what your colleague did
  - Feedback: AI can help, but company and customer information stays in tools the business has approved.
  - AW-03 · no impact · → o1
  - Effect: *block*: file from asset:office:IT blocked before internet — says: “The tender stays inside the company's own systems.”
- **ACCEPTABLE** · Use it, but take out the customer's name first
  - Feedback: Better, but drawings and prices still identify the job and still leave the business.
  - AW-03 · information +10 · → o2
- **RISKY** · Paste the whole tender in: it'll save hours
  - Feedback: Hours saved, but the customer's confidential information has left the company.
  - AW-03 · information +20, reputation +10 · → o3
  - Effect: *flow*: file travels asset:office:IT → internet — says: “The whole tender goes to a public AI website.”

**o1 · Outcome** — Help, within the rules

> IT points you to an approved AI tool that keeps company information private, and reminds the office what can and can't go into public ones. Your colleague's quote is checked with the customer.
>
> New tools, same rule: company information stays in approved places.

**o2 · Outcome** — Still recognisable

> The customer later spots parts of their own design in a competitor's brochure. They can't prove where it came from, but they ask hard questions.
>
> Removing a name doesn't make a drawing anonymous.

**o3 · Outcome** — Out of the company's hands

> The tender is written in minutes, but the customer's contract says their drawings must not be shared. When they find out, they put future work on hold.
>
> Check which AI tools are approved before putting work into them.

### A16 — Scan to keep your parking permit

- ☐ Reviewed · Track: newtech · Roles: allStaff · Zone: office · 4 min · Refs: AW-02, AW-05 · **Beyond the handout**
- Summary: A new QR code sticker on the staff parking poster asks you to sign in with your work account.

**e0 · Event (observation)** — A new sticker on the poster

> On the staff parking poster, someone has stuck a new QR code over the old one: "New parking permits: scan and sign in with your work account by Friday or your permit will be cancelled."

- Effect: *glint*: something glints at carpark — says: “A QR code sticker on the car-park poster catches the light.”
→ next: d1

**d1 · Decision** — You need your parking permit. What do you do?

- **BEST** · Don't scan it. Check with reception or facilities whether permits really changed, and report the sticker so it can be removed
  - Feedback: Unexpected, urgent, and asking for your work sign-in: check through people you already know.
  - AW-02 · no impact · → o1
  - Effect: *block*: qr from carpark blocked before internet — says: “The QR code is never scanned: the sticker is reported.”
- **ACCEPTABLE** · Scan it to see where it goes, but don't sign in
  - Feedback: Not signing in was the key thing, but even opening the page can tell its owner a phone took the bait.
  - AW-02 · information +5 · → o2
  - Effect: *flow*: qr travels carpark → internet — says: “A phone opens the page behind the sticker.”
- **RISKY** · Scan it and sign in with your work account
  - Feedback: A QR code is just a link you can't read. Your work sign-in should only go into pages you reached yourself.
  - AW-02 · information +20 · → e1
  - Effect: *flow*: qr travels carpark → internet — says: “A phone scans the sticker and opens a sign-in page.”

**e1 · Event (screen)** — A familiar sign-in page

> The page looks just like your company's email sign-in. After you type your password it says "Error, please try again later". The web address at the top isn't your company's.

- Effect: *flow*: login travels internet → asset:cloud:Cloud — says: “Your work password goes to a fake page, and someone tries it on the real email.”
- Effect: *padlock*: padlock open on asset:cloud:Cloud
→ next: d2

**d2 · Decision** — Something's not right. What now?

- **BEST** · Report it to IT straight away so they can reset your password and check your account, and warn colleagues about the sticker
  - Feedback: Report early and explain what you did: IT can shut the door before it's used.
  - AW-05 · no impact · → o3
  - Effect: *padlock*: padlock closed on asset:cloud:Cloud — says: “IT resets the password and signs the stranger out.”
- **ACCEPTABLE** · Change your password yourself and say nothing
  - Feedback: Changing it helps, but IT can't check whether someone already got in, or warn others.
  - AW-05 · information +10 · → o4
- **RISKY** · Try again later
  - Feedback: The error is part of the trick. Your password has already gone.
  - AW-02 · information +25, reputation +10 · → o5

**o1 · Outcome** — Sticker removed

> Facilities hadn't changed anything. They find the same sticker on the canteen poster too and remove both, and IT warns everyone.
>
> An unexpected QR code asking for your work sign-in gets the same checks as a suspicious email.

**o2 · Outcome** — Close call

> The page was a fake sign-in. You didn't type anything, so no harm done, but you should still report the sticker so it comes down.
>
> When in doubt, don't scan: ask.

**o3 · Outcome** — Shut in time

> IT resets your password and finds a failed sign-in attempt from abroad minutes after yours. The stickers are removed and everyone is warned.
>
> Reporting straight away made the difference.

**o4 · Outcome** — Changed, but unchecked

> Your new password stops the stranger, but they had already set up a rule forwarding your email to themselves. IT only finds it weeks later.
>
> Tell IT, so they can check what happened while someone else was in.

**o5 · Outcome** — Someone else in your inbox

> Your email account is used to send the same fake parking message to everyone in the company. IT has to lock several accounts.
>
> If a sign-in page seems odd after you've typed your password, report it at once.

### Module B wording — `content/essentials.json`

- ☐ Reviewed

**Intro: Cyber Essentials readiness**

> Cyber Essentials certifies the organisation, not individual people. It is a baseline set of technical controls that stops many common attacks. It is not a guarantee that nothing will go wrong.

> In this module you play the company's Cyber Security Champion getting ready for the assessment. You will decide what is in scope, work through findings against the five technical controls with a limited budget, decide who would prepare each part of the questionnaire, and finish with a readiness sheet to bring to the next session.

> This is practice with a fictional company. It is not the official questionnaire and does not tell you whether you would pass.

**B1 intro:** Place every device and service into In scope, Out of scope, or Check / seek advice. Start from the whole organisation and only carve things out when you can explain why.

**B1 teaching point:** Consider the whole organisation first. Machines and controllers on the production floor can be hard to call: where the boundary is uncertain, the right move is to check against the current scheme rules or ask an assessor, not to guess.

**B2 intro:** Visit each area and choose a fix for every finding. Your readiness budget is less than the cost of fixing everything the best way, so you will have to prioritise. Your results show as readiness per control.

B2 teaching points:
- High-risk or critical security updates must be installed within 14 days of release: operating systems, router and firewall firmware, and applications. Missing this is an automatic fail.
- Change default passwords and settings.
- Remove accounts and software you no longer need.
- MFA must be on for every account on every cloud service where it is available. Missing it is an automatic fail.
- Check that malware protection is actually switched on, not just installed.
- Supplier and remote access should be restricted and approved.

**B3 intro:** This is not the real questionnaire. It practises the preparation: for each of the four sections, decide who in the company should own the answers and what evidence they would check before answering.

B3 evidence options:
- Settings screenshot (*strong*): Shows how a device or service is actually configured today.
- Patch / update report (*strong*): Shows which updates are installed and how quickly.
- User and admin account list (*strong*): Shows who has access, and who has admin rights.
- Device and software inventory (*strong*): The starting point for scope: you can't protect what you haven't listed.
- Supplier contracts and access records (*strong*): Shows what suppliers manage and how they connect.
- Company registration and contact details (*strong*): Needed for the organisation details, and easy to get wrong if copied from memory.
- Board or director sign-off record (*strong*): Shows the declaration has been seen and agreed at the right level.
- Assumption ("I'm sure it's fine") (*weak*): An assumption is not evidence. Check the settings, reports and records instead.

B3 sections:
- Organisation details: Who the organisation is: legal name, contacts, size and the people responsible.
- Scope: Which parts of the business, devices, cloud services and networks the assessment covers.
- Technical controls: How firewalls, configuration, updates, user access and malware protection are actually set up.
- Declaration: Confirmation that the answers are true, signed off at board level. — board-level feedback: The declaration must be made by a board-level person (for example a director), because the organisation, not an individual, is being certified.

Default readiness budget: 80% of the total cost of every best fix in the selected company, rounded down (a company's readinessBudget overrides it).

### Action sheet wording — `content/action-sheets.json`

- ☐ Reviewed

**My cyber awareness action sheet** — One behaviour, one process, one question and the reporting route. We have suggested wording from your choices in the scenarios: change it so it fits your own job.

- Behaviour for AW-01: Think about all four impacts (people, production, information, reputation) when something looks wrong, not just my own task.
- Behaviour for AW-02: Check any unexpected, urgent, unusual or secret request through a contact I already trust before I act on it.
- Behaviour for AW-03: Treat cyber security as part of my job: speak up and report, even when it seems like an IT problem.
- Behaviour for AW-04a: Only use devices and USB media that are authorised, and hand in anything I find.
- Behaviour for AW-04b: Question any machine change or behaviour that isn't expected, controlled and recoverable.
- Behaviour for AW-04c: Confirm who a supplier is before giving access, supervise while they work, and close access afterwards.
- Behaviour for AW-05: If something seems wrong: stop safely, preserve the evidence, report it straight away and explain what I saw.
- Default behaviour: Pause and verify before acting on any request that feels unexpected or urgent.
- Process: Find out how we confirm changes to supplier bank details, and who approves remote access for suppliers.
- Question: Who do I contact out of hours if I think something is wrong with a machine or a computer?
- Reporting route hint: Write down exactly who you report to (name, phone number, email or helpdesk) and how to reach them out of hours.

**Cyber Essentials readiness sheet** — Bring this to your next session or meeting. We have pre-filled it from your choices: edit anything that doesn't match your own organisation.

- Confirmed fact: {asset} is in scope: {rationale}
- Gap (finding): Unresolved: {finding} ({asset}).
- Gap (scope): Not yet sure whether {asset} is in scope: {rationale}
- Question: How should we treat {asset} for Cyber Essentials scope, and what would we need to check?
- Default question: Which parts of our production equipment need checking against the scheme rules for scope?
- Target date: today + 14 days

### Module C wording — `content/plus.json`

- ☐ Reviewed (check against the current NCSC Cyber Essentials Plus test specification)

**Sampling rule (ASSUMPTION, to confirm)** — ☐ Reviewed

> The assessor groups the in-scope devices by type and operating system (for example Windows 11 desktops, Windows 11 laptops, Android tablets) and treats cloud services as their own group, then picks at random from every group. How many are picked from a group grows with its size: 1 device → 1, 2–5 → 2, 6–19 → 3, 20–60 → 4, more than 60 → 5. This follows the approach of the NCSC Cyber Essentials Plus test specification (a random sample of each device type and operating system); the exact numbers are our assumption for the simulation. Check them against the current specification and your certification body.

- Table: 1 → 1, 2–5 → 2, 6–19 → 3, 20–60 → 4, 61+ → 5
- Weaknesses per unit: A weakness found in Module B doesn't always affect every unit: by default, missing updates and switched-off malware protection affect about half of a device type's units (chosen once per company, not by the sample), and admin rights or missing MFA affect them all. A company model can set this per device.
- Groups: type and operating system from the company model (`plus.devices[].kind` and `os`), else from the device name: laptops → Windows 11 laptops; servers → Windows Server servers; tablets, handhelds and phones → Android; anything else → Windows 11 desktops. Cloud services are one group.
- Retest (2026 rules as described to us): every unit that failed is checked again, plus a new random sample of different devices from the same groups (the same devices only where a group has no others). A second failure: no CE Plus, and the Cyber Essentials certificate is lost too.
- Seeded: the sample code (6 characters) replays the same sample and retest. Second failure text: “Cyber Essentials certificate also lost”.

**Results report: Assessment results** — ☐ Reviewed

- Intro: What the practice assessment found, what it didn't see, and what to do next.
- Disclaimer (top and bottom, and in the exports): A simulation, not a real assessment. Results come from a fictional or self-described company model and a random sample; a real Cyber Essentials Plus assessment is carried out by a licensed certification body.
- Hidden weaknesses: Not tested today, but still a risk: these devices weren't in the sample, so the assessor didn't see their problems. They could be caught at the retest, or found by an attacker.
- Action plan: Automatic-fail items first (security updates within 14 days, MFA on cloud services), then high, then medium. Fix each problem on every device, not just the ones that were sampled.
- Severity: patching (14 days) and MFA on cloud services → Automatic fail; external scan and malware protection → High; account separation → Medium. Default target dates: 14, 30 and 60 days.
- Danzell sections: CEP-01 → A4 Firewalls, CEP-02 → A6 Security update management, CEP-03 → A8 Malware protection, CEP-04 and CEP-05 → A7 User access control.

**Intro: Cyber Essentials Plus**

> Cyber Essentials is a questionnaire you answer about your own business. Cyber Essentials Plus checks that the answers are true. An independent assessor tests your systems hands-on: they scan what your business shows to the internet, and then look at a sample of your devices and cloud accounts.

> This module walks you through it with the company model you picked: getting ready, assessment day, and what happens when something fails. The results follow your choices in Module B, so a finding you left open there will show up here.

Key points:
- It is a hands-on technical check by an independent assessor, not another questionnaire.
- You need a valid Cyber Essentials certificate first, for the same scope.
- The assessor chooses the sample of devices, not you. Assume any in-scope device could be picked.
- If something fails, you get a chance to fix it and be retested. The retest looks at new devices as well as the ones that failed.

**C1 intro:** Before the assessor comes, check the basics, then decide how you'd handle four common situations. These are the mistakes that most often turn a pass into a fail.

C1 checklist:
- certificate: Your Cyber Essentials certificate is current and covers the same scope. Check with your certification body how recent it needs to be.
- scope: Nothing in scope has changed since the self-assessment: no new offices, cloud services or types of device you haven't declared.
- devices: You have a list of every in-scope device, so the assessor can pick from all of them.
- accounts: For every cloud service, a normal test account and an admin test account are ready, set up the same way as your real users' accounts.

**C1 · The assessor will test a sample of your devices for missing updates. How do you get ready?** (CEP-02)

- **BEST** · Install every high and critical update on every in-scope device, then run a check to confirm they went on
  - Feedback: Right. Any device could be sampled, and the retest picks new ones, so every device has to meet the 14-day rule.
- **RISKY** · Update the devices we think they'll pick: the office PCs and the manager's laptop
  - Feedback: The assessor chooses the sample, not you. A shop-floor PC or a tablet in the van is just as likely to be picked.
- **ACCEPTABLE** · Turn on automatic updates the night before and hope they finish
  - Feedback: Automatic updates are good practice, but switching them on the night before doesn't prove anything installed. Check that they did.

**C1 · Since your Cyber Essentials self-assessment you've bought six new laptops for the sales team. What do you do?** (CEP-06)

- **BEST** · Tell your certification body before the assessment and ask whether the scope or the certificate needs updating
  - Feedback: Right. Plus tests the scope you declared. Changes need sorting out first, not explaining on the day.
- **RISKY** · Say nothing: they're new, so they'll be fine
  - Feedback: New doesn't mean set up correctly, and hiding in-scope devices from the assessor undermines the whole assessment.
- **RISKY** · Keep the new laptops out of the office on assessment day
  - Feedback: That hides devices from a check that exists to see the real picture. If it comes out, expect to fail.

**C1 · The assessor needs to sign in to your cloud services to test MFA. What do you give them?** (CEP-04)

- **BEST** · A normal test account and an admin test account for each service, with MFA set up like everyone else's
  - Feedback: Right. They need to see what a real user and a real admin go through, on every service.
- **RISKY** · Your own admin login and password, so it's quick
  - Feedback: Never share your own credentials. It also only shows the admin path, not what normal users get.
- **ACCEPTABLE** · One admin test account for the email service only
  - Feedback: A start, but the test covers normal and admin accounts on every in-scope cloud service.

**C1 · Someone suggests switching off malware protection on a few PCs so the assessor's test files don't cause trouble. What do you do?** (CEP-03)

- **BEST** · No. Check protection is on, up to date and can't be switched off by users, on every device
  - Feedback: Right. The test files are harmless. The point is to see your protection stop them.
- **RISKY** · Switch it off just for the day, then back on
  - Feedback: Any test file that opens unchallenged is a fail, and if those PCs are sampled they will fail.

**C2 intro:** The assessor works through five tests. For each, look at what they found and decide: pass or fail? Then check your answers. The assessor walks the factory to each device as you go.

**C2 sample note:** The assessor picked these devices at random from each group of your in-scope devices. You didn't choose them. Type a sample code to replay the same sample, or re-roll for a new one.

**CEP-01 · External scan**

- The assessor: From outside your network, the assessor scans your business's internet address to see what answers.
- You decide: For each thing the scan found, is it acceptable to be reachable from the internet?
- Rule shown after checking: Nothing should answer from the internet unless the business needs it and it is protected. A router admin page or a remote access login open to anyone is a fail.

**CEP-02 · Patching**

- The assessor: On each sampled device, the assessor runs a scan, signed in, that lists missing updates with their severity and how long they've been available.
- You decide: Does this device pass or fail on updates?
- Rule shown after checking: Fail if any update rated high or critical (CVSS 7.0 or more, or rated high or critical by the vendor) has been available for more than 14 days, or if the software is no longer supported. Lower-rated or newer updates don't fail on their own.

**CEP-03 · Malware protection**

- The assessor: The assessor sends harmless test files to each sampled device by email and through the web browser, and watches what happens.
- You decide: Did the device's protection do its job?
- Rule shown after checking: Blocked: stopped before it arrived. Delivered: it arrived, but protection stopped it when the user tried to open it. Opened: it opened with nothing stopping it or warning the user. Any test file that opens unchallenged is a fail.

**CEP-04 · MFA on cloud services**

- The assessor: The assessor signs in to each cloud service from a browser it hasn't seen before, once with a normal account and once with an admin account.
- You decide: Was MFA asked for on both accounts?
- Rule shown after checking: Every account on every cloud service needs MFA where the service offers it. If either account gets in without a second factor, it's a fail.

**CEP-05 · Account separation**

- The assessor: On each sampled device, a standard user tries an admin task, such as installing software.
- You decide: Were separate admin credentials needed?
- Rule shown after checking: Everyday accounts must not have admin rights. If the admin task goes through without a separate admin account, it's a fail.

**C3 intro:** Some tests failed. You get a chance to fix them before the assessor comes back. Your IT time is limited, so pick one fix for each failure.

C3 rules:
- The retest checks every device that failed, plus a new random sample of different devices from the same groups. Fixing only the devices the assessor saw may not pass: the new sample can land on the ones you didn't fix.
- A second failure means no Cyber Essentials Plus, and under the 2026 rules you lose your Cyber Essentials certificate too. Check the current rules with your certification body.

Budget label: Days of IT time before the retest

**C3 fixes for CEP-01**

- **BEST** · Close the admin page and remote access to the internet, or limit them to approved addresses, and record who approved it (2 days)
  - Feedback: The scan now finds nothing it shouldn't.
- **INEFFECTIVE** · Change the admin password to something stronger and leave the page open (1 days)
  - Feedback: A strong password helps, but the login page is still reachable from the internet, which is what the scan fails.
- **INEFFECTIVE** · Ask the IT provider to explain to the assessor why it's needed (0 days)
  - Feedback: An explanation doesn't change what the scan finds. It still fails.

**C3 fixes for CEP-02**

- **BEST** · Update every in-scope device, replace unsupported software, and check every device afterwards (3 days)
  - Feedback: Every device now meets the 14-day rule, wherever the assessor looks.
- **SAMPLEONLY** · Update the devices the assessor sampled (1 days)
  - Feedback: Only the devices you knew about were fixed.
- **INEFFECTIVE** · Schedule the updates for next month's maintenance window (0 days)
  - Feedback: The updates are still missing at the retest, more than 14 days after release.

**C3 fixes for CEP-03**

- **BEST** · Turn protection on for every device, stop users switching it off, and check it is active everywhere (2 days)
  - Feedback: Every device now stops the test files.
- **SAMPLEONLY** · Turn protection back on for the devices that failed (1 days)
  - Feedback: Only the devices the assessor saw were fixed.
- **INEFFECTIVE** · Send everyone a reminder not to open strange attachments (0 days)
  - Feedback: Awareness helps, but the test checks technical protection, which is still off.

**C3 fixes for CEP-04**

- **BEST** · Turn on MFA for every account on every cloud service where it is available, and check the test accounts (2 days)
  - Feedback: Both normal and admin accounts are now asked for a second factor.
- **INEFFECTIVE** · Turn on MFA for admin accounts only (1 days)
  - Feedback: Normal accounts still get in without MFA. Every account needs it where the service offers it.
- **INEFFECTIVE** · Make everyone change their password (0 days)
  - Feedback: New passwords don't add a second factor. Still a fail.

**C3 fixes for CEP-05**

- **BEST** · Give everyone a standard everyday account, and separate admin accounts only for the few who need them, on every device (3 days)
  - Feedback: Admin tasks now need separate credentials on every device.
- **SAMPLEONLY** · Remove admin rights on the devices that were sampled (1 days)
  - Feedback: Only the sampled devices changed.
- **INEFFECTIVE** · Ask staff not to install anything without asking (0 days)
  - Feedback: A rule people can ignore isn't separation. The everyday accounts are still administrators.

- Awarded: Every retested device and account passed. In the simulation, that means Cyber Essentials Plus is awarded.
- Not awarded: A second failure. In the simulation, that means no Cyber Essentials Plus, and under the 2026 rules the Cyber Essentials certificate goes too, so the business has to start again.

**Cyber Essentials Plus action sheet** — What failed in the practice assessment, how to fix it for every device, who will do it and by when. Use it to plan for your real assessment.

- Before booking the real assessment, we will: Check every in-scope device and cloud account against the five tests, not just the ones we think will be sampled, and confirm our Cyber Essentials certificate and scope are current.
- Target date: today + 21 days

### Your own company wording and readiness questions — `content/own.json` (SPEC §19)

- ☐ Reviewed (each "No" becomes a Module B finding with these fixes; "Not sure" a check)

**Intro: Your own company**

> Build a simple model of your own business: its areas, devices and online services, the people who use them (by job title), your suppliers and the data you hold. The simulator then runs every module, the readiness report and the Danzell readiness workbook against it.

> Everything you enter stays in this browser on this device. Nothing is uploaded or sent anywhere, and it is never added to the simulator itself. Use Export to keep a copy or move it to another device, and Delete all my data when you have finished.

- Privacy note: Stored on this device only. Nothing you enter is sent anywhere.
- Names hint: Use job titles (for example "Finance Manager") rather than people's names. Names are optional and stay on this device.
- Not certification: This produces readiness notes for your own use. It never submits anything to IASME or anyone else and does not answer the Cyber Essentials assessment for you: your organisation is responsible for its own declaration.

**updates · Are security updates installed automatically, or always within 14 days of release?** · automatic-fail topic

- Asked for: IT, Mobile, Network, OT, IoT · control: securityUpdates · severity: high · column: "Updates within 14 days?"
- Hint: Include the operating system, firmware and apps. High-risk or critical updates must go on within 14 days.
- Evidence: Update settings screenshot or patch report showing install dates
- If No: **Security updates not always installed within 14 days** — You said security updates are not installed automatically or within 14 days of release on this device or system.
- **BEST** · Turn on automatic updates (or schedule them) so high-risk and critical updates go on within 14 days, then check they installed (2 pts)
  - Feedback: High-risk or critical updates must be installed within 14 days of release. Automatic updates plus a check closes the gap.
- **INEFFECTIVE** · Install updates when someone has time each quarter (1 pts)
  - Feedback: A quarterly routine leaves updates outstanding for longer than 14 days, which would fail.
- **INEFFECTIVE** · Leave updates until something breaks (0 pts)
  - Feedback: Nothing changes, so the gap stays open.

**supported · Is it still supported by the maker (still getting security updates)?** · automatic-fail topic

- Asked for: IT, Mobile, Network, OT, IoT · control: securityUpdates · severity: high · column: "Still supported by the maker?"
- Hint: Old operating systems, routers or apps the maker no longer updates count as unsupported.
- Evidence: Model and version, and the maker's support end date
- If No: **Software no longer supported by the maker** — You said this runs software the maker no longer supports with security updates.
- **BEST** · Upgrade or replace it, or move it out of scope on a separate network with no internet access, and record the decision (3 pts)
  - Feedback: Unsupported software in scope would fail. Upgrading, replacing or properly separating it deals with that.
- **INEFFECTIVE** · Keep using it but tell staff to be careful (0 pts)
  - Feedback: Care doesn't make unsupported software supported.
- **INEFFECTIVE** · Plan to replace it next year (1 pts)
  - Feedback: A plan is a start, but until then the unsupported software is still in scope.

**malware · Is malware protection turned on, and can users not switch it off?**

- Asked for: IT, Mobile · control: malwareProtection · severity: medium · column: "Malware protection on?"
- Hint: For example the anti-malware built into the operating system, kept up to date.
- Evidence: Screenshot of protection status on each type of device
- If No: **Malware protection not on everywhere** — You said malware protection is not turned on (or users can switch it off) on this device type.
- **BEST** · Turn protection on for every device, stop users switching it off, and check it is active (1 pts)
  - Feedback: Protection on every device, kept on, is what's needed.
- **ACCEPTABLE** · Turn it on for the devices you know about (1 pts)
  - Feedback: Better, but devices you missed are still unprotected.
- **INEFFECTIVE** · Rely on staff being careful (0 pts)
  - Feedback: Nothing changes, so the risk stays.

**defaults · Have default passwords been changed and unused accounts or software removed?**

- Asked for: IT, Mobile, Network, OT, IoT, Cloud · control: secureConfiguration · severity: high · column: "Default passwords changed?"
- Hint: Default passwords are the ones it came with, such as admin/admin on a router or machine panel.
- Evidence: A record of changed defaults and the list of accounts on it
- If No: **Default passwords or unused accounts still in place** — You said default passwords have not all been changed, or unused accounts or software are still there.
- **BEST** · Change every default password, remove unused accounts and software, and record the change (1 pts)
  - Feedback: Fixes the cause and leaves a record, which is what an assessor would look for.
- **ACCEPTABLE** · Change the main admin password only (1 pts)
  - Feedback: A step in the right direction, but other defaults and unused accounts remain.
- **INEFFECTIVE** · Leave it: it has never caused a problem (0 pts)
  - Feedback: Nothing changes, so the risk stays.

**admin · Do people use a separate admin account only for admin tasks (not for email and web browsing)?**

- Asked for: IT, Cloud · control: userAccessControl · severity: medium · column: "Separate admin accounts?"
- Hint: Everyday work should be done with a normal account; admin rights only when needed.
- Evidence: List of accounts showing who has admin rights
- If No: **Day-to-day work done with admin accounts** — You said people use admin accounts for everyday work such as email and browsing.
- **BEST** · Give each person a normal account for daily work and a separate admin account only where needed (1 pts)
  - Feedback: Separating admin from everyday use limits the damage if an account is tricked.
- **INEFFECTIVE** · Ask admins to be careful when browsing (0 pts)
  - Feedback: The admin rights are still used for risky everyday tasks.
- **INEFFECTIVE** · Share one admin login between the people who need it (0 pts)
  - Feedback: Shared accounts make it impossible to see who did what and are harder to remove.

**mfa · Is multi-factor authentication (MFA) on for every account on this service, including admins?** · automatic-fail topic

- Asked for: Cloud · control: userAccessControl · severity: high · column: "MFA on every account?"
- Hint: MFA means a second step such as an app prompt or code as well as the password.
- Evidence: Admin console screenshot showing MFA enforced for all users
- If No: **MFA not on for every account** — You said MFA is not turned on for every account on this cloud service.
- **BEST** · Turn on MFA for every account on the service where it is available, admins included (2 pts)
  - Feedback: MFA is required on all cloud service accounts where available. This closes the gap.
- **INEFFECTIVE** · Turn on MFA for managers and finance only (1 pts)
  - Feedback: Leaving any accounts without MFA would fail.
- **INEFFECTIVE** · Ask staff to use stronger passwords instead (0 pts)
  - Feedback: Strong passwords help but don't replace MFA on cloud services.

**firewall · Is a firewall on, with remote admin and any unused ports closed to the internet?**

- Asked for: Network, IT · control: firewalls · severity: high · column: "Firewall on, remote admin closed?"
- Hint: For the router, the firewall's settings page; for computers, the built-in firewall.
- Evidence: Firewall rules or settings screenshot, with who approved each open rule
- If No: **Firewall settings not checked: remote admin or ports may be open to the internet** — You said the firewall is off, or remote admin or unused ports may be open to the internet.
- **BEST** · Turn the firewall on, close remote admin and unused ports, and record who approved any rule left open (1 pts)
  - Feedback: Fixes the cause and leaves a record, which is what an assessor would look for.
- **ACCEPTABLE** · Ask the IT provider whether anything is open (0 pts)
  - Feedback: A good first step, but nothing is closed yet.
- **INEFFECTIVE** · Leave it as it is for now (0 pts)
  - Feedback: Nothing changes, so the risk stays.

**remote · Is supplier remote access switched on only when needed, and supervised?**

- Asked for: OT, IoT, Network · control: firewalls · severity: medium · column: "Supplier remote access controlled?"
- Hint: Answer Yes if no supplier connects remotely.
- Evidence: How remote sessions are started, approved and logged
- If No: **Supplier remote access left open** — You said a supplier's remote access is left on all the time or isn't supervised.
- **BEST** · Switch remote access on only for an agreed session, supervise it, and switch it off afterwards (1 pts)
  - Feedback: Access exists only while it's needed and someone knows about it.
- **ACCEPTABLE** · Ask the supplier to change their password (0 pts)
  - Feedback: Helps, but the connection is still open all the time.
- **INEFFECTIVE** · Leave it open so support is quicker (0 pts)
  - Feedback: Nothing changes, so the risk stays.

**Not sure** → "Check: <question>" — You weren't sure about this. Find out and record the answer: it decides whether there is a gap.

- **BEST** · Check it now, fix it if needed, and record what you found (for example a screenshot) (1 pts)
  - Feedback: Now you know, and you have evidence for the assessment.
- **INEFFECTIVE** · Assume it's fine (0 pts)
  - Feedback: An assumption isn't evidence, and the gap may still be there.

### Danzell readiness wording — `content/danzell.json` (SPEC §19.3; no IASME question text)

- ☐ Reviewed. The section structure (A1–A8) and the automatic-fail topics follow the April 2026 Cyber Essentials question booklet (Danzell). **Confirm them against an officially downloaded Danzell file** (section headings, question numbers, and the wording that identifies A6.4, A6.5 and the MFA-on-cloud-services questions) and adjust the JSON if they differ.

**Intro: Danzell question set readiness**

> Danzell is the official Cyber Essentials question set for applications from 27 April 2026, assessed against version 3.3 of the NCSC Requirements for IT Infrastructure. It is published by IASME, the Cyber Essentials delivery partner.

> The simulator does not include the IASME questions. Work through the built-in readiness sheet below: our own checks, section by section, pre-filled from your readiness answers. When you have the official Excel file from the IASME preview page, you can upload it too: it is read in your browser and its questions appear under the matching sections. Nothing is sent anywhere, and the question text is not saved or exported unless you choose to include it.

- Not certification: These are readiness notes to work from. The simulator never submits answers to IASME and does not answer the assessment for you: your organisation completes and declares its own answers.

- **A1 Your company** — evidence: Registered name and number, address, main contact, number of staff, and who at board level will sign the declaration
- **A2 Scope of assessment** — evidence: A device and cloud service list (with makes, models and operating systems), network diagram, and the scope decisions with reasons
- **A3 Insurance** — **Not assessed**: Information only, not a technical control, so it is not assessed here. Answer it on the official form if it applies to you. — evidence: Eligibility and contact details for any cyber insurance included with certification
- **A4 Firewalls** — evidence: Firewall or router settings showing the default password changed, remote admin closed, and each open inbound rule with who approved it
- **A5 Secure configuration** — evidence: A record of default passwords changed, unused accounts and software removed, auto-run turned off, and device locking (PIN, password or biometric) set on every device
- **A6 Security update management** — evidence: Update settings or patch reports showing high-risk and critical updates installed within 14 days, and that all software is licensed and supported
- **A7 User access control** — evidence: A list of user and admin accounts (and who has admin rights and why), how accounts are created and removed, the password-based authentication approach, and screenshots showing MFA on every cloud service account
- **A8 Malware protection** — evidence: Screenshots showing malware protection on and up to date on each type of device, or how apps are restricted to an approved list

Automatic-fail topics (matched by section and keywords; the booklet numbers only break ties):
- Operating system and router/firewall firmware updates within 14 days (booklet: A6.4): High-risk or critical updates to operating systems and router or firewall firmware not installed within 14 days of release is an automatic fail. · section: A6 · keywords: 14 days, fourteen days + one of: operating system, firmware, router, firewall
- Application updates within 14 days (booklet: A6.5): High-risk or critical updates to applications not installed within 14 days of release is an automatic fail. · section: A6 · keywords: 14 days, fourteen days + one of: application, apps, software
- MFA on every cloud service account (booklet: A7.15, A7.16, A7.17): Cloud service accounts without MFA (where it is available) are an automatic fail. · section: A7 · keywords: multi-factor, mfa, two-factor, 2fa + one of: cloud, online service

**Built-in Danzell readiness sheet** — our own wording from the NCSC Requirements for IT Infrastructure v3.3, not IASME question text. ☐ Reviewed

> Work through these checks without uploading anything. They follow the sections of the Danzell question set (A1 to A8) and are written in our own words from the NCSC Requirements for IT Infrastructure v3.3. They are not the official questions: download those from IASME when you are ready to apply.

Shown at the top:
- Automatic fail: A6 Security update management: high-risk or critical updates installed within 14 days of release, for operating systems and router or firewall firmware, and for applications. Missing either is an automatic fail.
- Automatic fail: A7 User access control: MFA on every account on every cloud service, wherever the service offers it. Missing it is an automatic fail.
- Must meet: A6 Security update management: all software is licensed and still supported by its maker. Unsupported software must be removed, or kept out of scope on a separate network.

*A1 – Your company*

- `org-details`: Your organisation's registered name, number and address are correct and match what you will put on the application. — evidence: Companies House (or charity) record and your trading address — pre-filled from: not pre-filled (needs checking)
- `org-signer`: Someone at board level (a director or equivalent) knows they will sign the declaration and has seen these notes. — evidence: Name and role of the board-level person who will sign — pre-filled from: the board-level person
- `org-contact`: There is a named contact for the assessment who can answer questions about your IT, or who knows who can. — evidence: Contact name, email and phone number — pre-filled from: not pre-filled (needs checking)

*A2 – Scope of assessment*

- `scope-boundary`: You have decided what is in scope: the whole organisation, or a clearly separated part with its own network boundary. — evidence: A short scope statement and a network diagram showing the boundary — pre-filled from: scope decisions
- `scope-devices`: Every computer, laptop, server, tablet and phone in scope is listed with its make, model and operating system, including staff-owned devices used for work. — evidence: A device list (from your device management tool or a spreadsheet) — pre-filled from: scope decisions
- `scope-cloud`: Every cloud service the organisation uses is listed (email, file storage, accounts, ordering and so on): cloud services you use are always in scope. — evidence: A list of cloud services, with who manages each one — pre-filled from: scope decisions (Cloud)
- `scope-home`: Devices used at home or on the move that reach organisation data are included, and are protected by their own firewall rather than the home router. — evidence: Who works from home or on the road, and how their devices are protected — pre-filled from: not pre-filled (needs checking)
- `scope-ot`: Machines and production equipment are clearly in or out of scope, with the reasons written down. Where the boundary is unclear, take advice. — evidence: Scope decisions for machines and their controllers, with reasons (Module B, B1) — pre-filled from: scope decisions (OT)

*A3 – Insurance*

- `ins-info`: Find out whether your organisation can take up the cyber insurance offered with certification, and who would be the contact. This is information only and is not assessed. — evidence: Eligibility and the contact for any insurance included with certification — pre-filled from: not pre-filled (needs checking)

*A4 – Firewalls*

- `fw-boundary`: Every device in scope is protected by a firewall: a router or firewall at the edge of the office network, and the device's own firewall when it is used on other networks (home, public Wi-Fi). — evidence: Router or firewall make and model; screenshots of device firewalls switched on — pre-filled from: findings (firewalls) matching “firewall|boundary|port”; own company: question “firewall”
- `fw-password`: The default admin password on every router and firewall has been changed to a strong, unique one. — evidence: When it was changed and who holds it — pre-filled from: findings matching “default (admin )?password”; own company: question “defaults”
- `fw-remote-admin`: Router and firewall settings can't be changed from the internet, or, where that is needed, it is protected by MFA or limited to known addresses. — evidence: A screenshot of the remote management setting — pre-filled from: findings (firewalls) matching “remote admin”; own company: question “firewall”
- `fw-inbound`: Each connection allowed in through the firewall has a business reason and was approved, and is removed when it's no longer needed. Supplier remote access is on only when needed, and supervised. — evidence: A list of open inbound rules and remote access, with who approved each — pre-filled from: findings (firewalls) matching “remote access|always on|inbound”; own company: question “remote”

*A5 – Secure configuration*

- `sc-defaults`: Default and easily guessed passwords on every device and service have been changed. — evidence: A record of default passwords changed, device by device — pre-filled from: findings matching “default (admin )?password”; own company: question “defaults”
- `sc-unused`: Accounts, software and services that aren't needed have been removed or switched off. — evidence: What was removed or switched off, and when — pre-filled from: findings (secureConfiguration) matching “unused|unnecessary|not needed”; own company: question “defaults”
- `sc-autorun`: Auto-run is off, so files on USB sticks or downloads don't open by themselves. — evidence: The auto-run setting on each type of device — pre-filled from: findings (secureConfiguration) matching “auto|usb”
- `sc-lock`: Every device needs a PIN, password or fingerprint to unlock, and repeated wrong guesses are blocked or slowed down. — evidence: Device unlock settings (for example from your device management tool) — pre-filled from: findings (secureConfiguration) matching “screen lock|unlock”

*A6 – Security update management*

- `su-supported` **[must meet]**: All software in scope is licensed and still supported by its maker (still getting security updates). Anything unsupported is removed, or kept out of scope on a separate network. — evidence: Software list with versions and the maker's support end dates — pre-filled from: findings (securityUpdates) matching “unsupported|no longer supported|end of (life|support)”; own company: question “supported”
- `su-os-14` **[automatic fail: Operating system and router/firewall firmware updates within 14 days]**: High-risk or critical updates for operating systems and for router or firewall firmware are installed within 14 days of release. — evidence: Update settings or a patch report showing install dates — pre-filled from: findings (securityUpdates) matching “updates? (paused|outstanding)|high-risk update|patch|firmware|14 days”; own company: question “updates”
- `su-apps-14` **[automatic fail: Application updates within 14 days]**: High-risk or critical updates for applications (office software, browsers, PDF readers, design and other tools) are installed within 14 days of release. — evidence: Application update settings or a patch report — pre-filled from: findings (securityUpdates) matching “updates? (paused|outstanding)|high-risk update|patch|14 days”; own company: question “updates”
- `su-auto`: Automatic updates are switched on wherever they can be. — evidence: Screenshots of automatic update settings on each type of device — pre-filled from: findings (securityUpdates) matching “updates? (paused|outstanding)|automatic”; own company: question “updates”

*A7 – User access control*

- `ua-mfa-cloud` **[automatic fail: MFA on every cloud service account]**: MFA is on for every account on every cloud service where the service offers it, including admin accounts. — evidence: Screenshots of the MFA setting for each cloud service, for normal and admin accounts — pre-filled from: findings (userAccessControl) matching “mfa|multi-factor|two-factor”; own company: question “mfa”
- `ua-admin`: Admin rights are given only to people who need them, through a separate admin account that isn't used for email or web browsing. — evidence: A list of admin accounts, who holds each and why — pre-filled from: findings (userAccessControl) matching “admin”; own company: question “admin”
- `ua-own-accounts`: Everyone has their own account for everyday work: no shared logins. — evidence: The user account list compared with the staff list — pre-filled from: findings (userAccessControl) matching “shared”
- `ua-leavers`: New accounts are approved before they're created, and accounts are removed promptly when someone leaves or no longer needs them. — evidence: How accounts are requested, approved and removed, and the last check of old accounts — pre-filled from: findings (userAccessControl) matching “leaver|former|still (active|works)”
- `ua-passwords`: Where passwords are used, they're long enough (at least 12 characters, or at least 8 with MFA or a block on common passwords) and repeated guessing is limited. — evidence: Your password rules and the lock-out or throttling settings — pre-filled from: not pre-filled (needs checking)

*A8 – Malware protection*

- `mp-on`: Malware protection is on and up to date on every device that supports it, and users can't switch it off (or apps are limited to an approved list). — evidence: Screenshots of malware protection on and up to date on each type of device — pre-filled from: findings (malwareProtection) matching “malware|anti-?virus”; own company: question “malware”
- `mp-web`: Malware protection, or the web browser, checks files when they're opened and warns about or blocks known harmful websites. — evidence: The relevant protection or browser settings — pre-filled from: findings (malwareProtection) matching “malware|anti-?virus”; own company: question “malware”
- `mp-apps`: Phones and tablets only install apps from the official app store or an approved list. — evidence: Device management settings or a note of how app installs are controlled — pre-filled from: not pre-filled (needs checking)


### Which Cyber Essentials controls apply — `content/ce-applicability.json`

- ☐ Reviewed. Our own wording from the NCSC Cyber Essentials Requirements for IT Infrastructure v3.3. Rules apply by asset category, then the adjustments below in order, then any per-asset override in the company JSON (`asset.ce`). OT and IoT are always "check with an adviser" (enforced by the schema and the code).

- Title: Cyber Essentials controls
- Note shown in the section: A guide to how the controls usually apply; confirm against the official requirements.
- Out of scope: **Out of scope, controls not assessed** — Scope must be justified: an out-of-scope device must be kept apart from the internet and from in-scope systems, with the reason written down. Machines: For machines and connected sensors, take advice before deciding.
- Levels: Applies · Partly applies · Not applicable · Check with an adviser; statuses: Met · Gap · Not checked yet
- Controls: Firewalls (FW, Danzell A4; resources: ce-requirements, check-your-cyber); Secure configuration (SC, Danzell A5; resources: ce-requirements, cyber-action-toolkit); Security update management (SU, Danzell A6; resources: ce-requirements, early-warning); User access control (UA, Danzell A7; resources: ce-requirements, cyber-action-toolkit); Malware protection (MP, Danzell A8; resources: ce-requirements, small-orgs-guide)
- Tokens: {This} = "This PC" or "Each PC" for "(x6)"; nouns from the name (laptop → laptop, workstation → workstation, \bPCs?\b → PC, \btills?\b → till, server → server, tablet → tablet, handheld → handheld, phone → phone, router|firewall → router, remote access box|modem → remote access box, remote (support )?connection|remote tool → remote connection, sensor → sensor, control panel|\bHMI\b → control panel, controller|\bPLC\b → controller, portal → portal), else by category (IT → computer, OT → machine, Cloud → service, Network → network device, Mobile → device, IoT → sensor)

- ☑ **Resolved:** cloud shared responsibility checked against the NCSC Cyber Essentials Requirements for IT Infrastructure v3.3, **Table 1** (firewalls: IaaS both, PaaS provider and sometimes the applicant, SaaS provider; secure configuration: both for all three; security update management: IaaS both, PaaS both, SaaS provider; user access control: the applicant for all three; malware protection: IaaS both, PaaS provider and sometimes the applicant, SaaS provider). Levels: the applicant or both → Applies; the provider (sometimes also the applicant) → Partly applies, with the contract reminder.
- On every cloud service: Your organisation is always responsible for making sure each control is in place. Where the provider does it, make sure that's committed to in your contract.
- Who does it (NCSC Requirements for IT Infrastructure v3.3, Table 1): Your organisation · Both: your organisation and the provider · The provider · The provider, and sometimes your organisation too

Cloud service types (who is responsible for what):
- **Software as a service (SaaS)**: The provider runs the software, the servers and the network; you are responsible for who has an account, and you share responsibility for its settings.
- **Platform as a service (PaaS)**: The provider runs the servers and the platform; you are responsible for accounts and share responsibility for settings and updates of your own application.
- **Infrastructure as a service (IaaS)**: The provider runs the physical servers and network; you share responsibility for firewalls, settings, updates and malware protection on the virtual machines you set up, and you are responsible for accounts.

**IT** — Desktops, laptops and servers: all five controls apply.

- *Firewalls* — **Applies**: {This} connects to the internet, so a firewall must protect it: the office router, and its own firewall when used on other networks.
  - Check: The device's own firewall is switched on
  - Check: It is behind the office router or firewall when on site
  - Check: Nothing is allowed in through the firewall without an approved reason
  - Readiness sheet rows: fw-boundary, fw-inbound
- *Secure configuration* — **Applies**: {This} must be set up securely, so attackers can't use default settings, spare accounts or software nobody needs.
  - Check: Default passwords changed and unused accounts removed
  - Check: Software that isn't needed is removed; auto-run is off
  - Check: It locks with a password, PIN or fingerprint
  - Readiness sheet rows: sc-defaults, sc-unused, sc-autorun, sc-lock
- *Security update management* — **Applies**: {This} connects to the internet, so high-risk and critical updates must be installed within 14 days, and its software must still be supported.
  - Check: Automatic updates are on for the system and the apps
  - Check: No update marked critical or high-risk is older than 14 days
  - Check: The operating system and apps still get security updates
  - Readiness sheet rows: su-supported, su-os-14, su-apps-14, su-auto
- *User access control* — **Applies**: Each person needs their own account on {this}, with admin rights only for admin tasks, and MFA on the cloud services it reaches.
  - Check: Everyone signs in with their own named account
  - Check: Day-to-day work isn't done with an admin account
  - Check: Cloud services used from it ask for MFA
  - Readiness sheet rows: ua-own-accounts, ua-admin, ua-mfa-cloud, ua-leavers
- *Malware protection* — **Applies**: {This} opens email, files and websites, so malware protection must be on, up to date and not easy to switch off.
  - Check: Malware protection is on and updating itself
  - Check: Users can't switch it off
  - Check: It checks files when opened and warns about harmful websites
  - Readiness sheet rows: mp-on, mp-web

**OT** — Machines and controllers: check scope with an adviser first. No definitive answer here.

- *Firewalls* — **Check with an adviser**: Scope first: whether {this} is in scope depends on how it is connected. If it is in scope, it must sit behind a firewall that only lets in what's needed.
  - Check: Ask an adviser whether it is in scope
  - Check: Write down how it is connected and to what
  - Readiness sheet rows: scope-ot
- *Secure configuration* — **Check with an adviser**: If {this} is in scope, secure settings are usually one of the main concerns: default passwords on machine controllers are common.
  - Check: Ask an adviser whether it is in scope
  - Check: Default passwords on the controller and its software are changed
  - Check: Ports and services nobody uses are switched off
  - Readiness sheet rows: scope-ot, sc-defaults
- *Security update management* — **Check with an adviser**: If {this} is in scope, updates are usually the other main concern: many controllers run software the maker no longer supports.
  - Check: Ask an adviser whether it is in scope
  - Check: Ask the machine maker whether its software still gets security updates
  - Readiness sheet rows: scope-ot, su-supported
- *User access control* — **Check with an adviser**: Scope first. If {this} is in scope, logins to it and to any engineering software should be named and limited.
  - Check: Ask an adviser whether it is in scope
  - Check: List who can change its programs or settings
  - Readiness sheet rows: scope-ot
- *Malware protection* — **Check with an adviser**: Scope first. Machine controllers often can't run malware protection; an adviser can say what is expected if {this} is in scope.
  - Check: Ask an adviser whether it is in scope
  - Check: Ask the machine maker what protection it supports
  - Readiness sheet rows: scope-ot

**Cloud** — Cloud services: always in scope. Accounts are yours, settings are shared, and the rest depends on the service type (NCSC v3.3, Table 1).

- *Firewalls* — **Partly applies**: Who looks after the firewall for {this} depends on the service type (IaaS, PaaS or SaaS): ask {provider} which type it is.
  - Check: Find out whether the service is SaaS, PaaS or IaaS
  - Check: Note what the provider is responsible for
  - Readiness sheet rows: fw-boundary
- *Secure configuration* — **Applies** (who: Both: your organisation and the provider): Secure settings on {this} are shared with {provider} whatever the service type: you are responsible for the settings you control, such as default passwords, sharing options and admin settings.
  - Check: Default passwords and sample accounts are gone
  - Check: Sharing and admin settings are reviewed
  - Check: Features nobody uses are switched off
  - Readiness sheet rows: sc-defaults, sc-unused
- *Security update management* — **Partly applies**: Who updates {this} depends on the service type (IaaS, PaaS or SaaS): ask {provider} which type it is and which parts you must keep updated.
  - Check: Find out what the provider updates and what you update
  - Check: Keep anything you install on it up to date
  - Readiness sheet rows: su-apps-14
- *User access control* — **Applies** (who: Your organisation): Every account on {this} must use MFA, including admin accounts: missing MFA on a cloud service is an automatic fail.
  - Check: MFA is on for every user and admin account
  - Check: Accounts of people who have left are removed
  - Check: Admin accounts are separate and used only for admin tasks
  - Readiness sheet rows: ua-mfa-cloud, ua-admin, ua-leavers
- *Malware protection* — **Partly applies**: Who provides malware protection for {this} depends on the service type (IaaS, PaaS or SaaS); the devices you use to reach it need their own.
  - Check: Find out what the provider protects
  - Check: The devices used to reach it have malware protection on
  - Readiness sheet rows: mp-on

**Network** — Routers, firewalls and remote access boxes: firewalls and secure settings matter most.

- *Firewalls* — **Applies**: {This} sits between the internet and the business network, so its firewall rules decide what can get in.
  - Check: Every rule letting traffic in has an approved business reason
  - Check: Settings can't be changed from the internet, or only with MFA or from known addresses
  - Check: Rules no longer needed are removed
  - Readiness sheet rows: fw-boundary, fw-remote-admin, fw-inbound, fw-password
- *Secure configuration* — **Applies**: Default admin passwords on {this} are widely published, so they must be changed, and features nobody uses switched off.
  - Check: The default admin password is changed to a strong, unique one
  - Check: The admin page isn't reachable from the internet
  - Check: Unused features (such as remote management or UPnP) are off
  - Readiness sheet rows: fw-password, sc-defaults, sc-unused
- *Security update management* — **Applies**: {This} is exposed to the internet, so firmware updates marked critical or high-risk must be installed within 14 days.
  - Check: Firmware is up to date (within 14 days for critical or high-risk fixes)
  - Check: The model still gets firmware updates from its maker
  - Readiness sheet rows: su-os-14, su-supported
- *User access control* — **Applies**: Admin access to {this} must be limited to the people who manage it, each with their own login where it can.
  - Check: Only named people (or the IT supplier) have the admin login
  - Check: Admin logins change when someone leaves
  - Readiness sheet rows: ua-admin, ua-leavers
- *Malware protection* — **Not applicable**: Network devices like {this} don't usually run malware protection; keeping the firmware updated and settings locked down protects them instead.
  - Check: Covered by keeping firmware updated and the admin login secure

**Mobile** — Tablets and phones: device lock, updates, accounts and app sources apply; firewalls partly.

- *Firewalls* — **Partly applies**: {This} relies mostly on the protection built into its operating system, plus the office firewall when on site Wi-Fi.
  - Check: It isn't set up to accept incoming connections
  - Check: It uses the office Wi-Fi or mobile data, not open hotspots, for work
  - Readiness sheet rows: fw-boundary
- *Secure configuration* — **Applies**: {This} can be lost or picked up by anyone, so it must lock with a PIN, password or fingerprint, and default settings must be changed.
  - Check: It locks with a PIN of at least six digits, a password or a fingerprint
  - Check: Repeated wrong guesses lock it or slow it down
  - Check: Apps and accounts that aren't needed are removed
  - Readiness sheet rows: sc-lock, sc-unused, sc-defaults
- *Security update management* — **Applies**: {This} connects to the internet, so its operating system and apps must update within 14 days, and the model must still be supported.
  - Check: Automatic updates are on
  - Check: The model still gets security updates from its maker
  - Readiness sheet rows: su-supported, su-os-14, su-apps-14, su-auto
- *User access control* — **Applies**: The accounts on {this} reach business data, so each person needs their own login and cloud services must ask for MFA.
  - Check: Shared devices sign in to business apps with each person's own account
  - Check: Cloud apps on it ask for MFA
  - Readiness sheet rows: ua-own-accounts, ua-mfa-cloud
- *Malware protection* — **Applies**: On {this}, malware protection mostly means installing apps only from the official app store or an approved list.
  - Check: Apps come only from the official store or an approved list
  - Check: Unknown sources are blocked in the settings
  - Readiness sheet rows: mp-apps

**IoT** — Connected sensors and smart devices: check scope with an adviser first. No definitive answer here.

- *Firewalls* — **Check with an adviser**: Scope first: {this} talks to the internet, but whether it is in scope depends on how it is set up. An adviser can tell you.
  - Check: Ask an adviser whether it is in scope
  - Check: Write down what it connects to
  - Readiness sheet rows: scope-ot
- *Secure configuration* — **Check with an adviser**: If {this} is in scope, secure settings are usually one of the main concerns: sensors often ship with default passwords.
  - Check: Ask an adviser whether it is in scope
  - Check: Default passwords on the sensors and their app are changed
  - Readiness sheet rows: scope-ot, sc-defaults
- *Security update management* — **Check with an adviser**: If {this} is in scope, updates are usually the other main concern: check the maker still sends firmware updates.
  - Check: Ask an adviser whether it is in scope
  - Check: Ask the maker how long the firmware will be updated
  - Readiness sheet rows: scope-ot, su-supported
- *User access control* — **Check with an adviser**: Scope first. If {this} is in scope, the account that manages it should be named and protected with MFA where offered.
  - Check: Ask an adviser whether it is in scope
  - Check: The management account isn't shared and uses MFA if it can
  - Readiness sheet rows: scope-ot
- *Malware protection* — **Check with an adviser**: Scope first. Sensors like {this} can't usually run malware protection; an adviser can say what is expected.
  - Check: Ask an adviser whether it is in scope
  - Readiness sheet rows: scope-ot

Adjustments (applied in order when the asset matches):

- `it-offline` (category IT, internet not connected):
  - *Firewalls*: {This} isn't marked as connected to the internet, but if it shares a network with devices that are, the office firewall must still protect it.
  - *Security update management*: {This} isn't marked as connected to the internet, but while it is in scope its software must still be supported and updated within 14 days.
- `remote-supplier` (category IT/Network/Mobile, a supplier with remote access):
  - *Firewalls*: {supplier} can connect to {this} remotely, so that connection must pass through the firewall, be approved, and be on only when needed.
    - Extra check: Supplier remote access is on only when needed, and supervised
  - *User access control*
    - Extra check: {supplier} uses its own named account with MFA
- `remote-supplier-cloud` (category Cloud, a supplier with remote access):
  - *User access control*
    - Extra check: {supplier}'s admin access uses its own named account with MFA
- `remote-supplier-machine` (category OT/IoT, a supplier with remote access):
  - *Firewalls*: Scope first. {supplier} can connect to {this} remotely: if it is in scope, that connection must pass through a firewall and be on only when needed.
    - Check: Ask an adviser whether it is in scope
    - Check: Supplier remote access is on only when needed, and supervised
    - Check: Write down how it is connected and to what
- `saas` (category Cloud, service type SaaS):
  - *Firewalls* → **Partly applies** (who: The provider): {This} is {type}: {provider} is responsible for the firewalls. Make sure that's in your contract; your own devices need their own firewalls.
    - Check: The contract or terms commit the provider to firewall protection
    - Check: Keep the provider's security information on file
  - *Security update management* → **Partly applies** (who: The provider): {This} is {type}: {provider} is responsible for updating it. Make sure that's in your contract; the browsers and apps you use to reach it are updated under their own controls.
    - Check: The contract or terms commit the provider to timely security updates
    - Check: Keep the browsers and apps you use to reach it up to date
  - *Malware protection* → **Partly applies** (who: The provider): {This} is {type}: {provider} is responsible for protecting the service from malware. Make sure that's in your contract; your devices need their own protection.
    - Check: The contract or terms commit the provider to malware protection
    - Check: The devices used to reach it have malware protection on
- `paas` (category Cloud, service type PaaS):
  - *Firewalls* → **Partly applies** (who: The provider, and sometimes your organisation too): {This} is {type}: {provider} is mainly responsible for the firewalls, but you may also have to set which parts of your application are open to the internet.
    - Check: Ask the provider which firewall settings, if any, are yours
    - Check: Only the parts that must be public are open to the internet
    - Check: Admin pages need MFA or are limited to known addresses
  - *Security update management* → **Applies** (who: Both: your organisation and the provider): {This} is {type}: {provider} updates the platform, and you must update your own application and the add-ons it uses within 14 days.
    - Check: Your application and its add-ons are updated within 14 days
    - Check: Whoever built it is contracted to keep it updated
  - *Malware protection* → **Partly applies** (who: The provider, and sometimes your organisation too): {This} is {type}: {provider} is mainly responsible for malware protection, but you may also need to protect your own application, for example by scanning uploaded files.
    - Check: Ask the provider what malware protection the platform has
    - Check: Uploaded files are scanned, if it accepts uploads
- `iaas` (category Cloud, service type IaaS):
  - *Firewalls* → **Applies** (who: Both: your organisation and the provider): {This} is {type}: firewalls are shared with {provider}, and you set the firewall rules for your virtual machines, just as for your own network.
    - Check: Each virtual machine's firewall rules have an approved reason
    - Check: Admin access isn't open to the whole internet
  - *Security update management* → **Applies** (who: Both: your organisation and the provider): {This} is {type}: updates are shared with {provider}, and you must update the operating systems and software on your virtual machines within 14 days.
    - Check: Virtual machines are updated within 14 days
    - Check: Their operating systems are still supported
  - *Malware protection* → **Applies** (who: Both: your organisation and the provider): {This} is {type}: malware protection is shared with {provider}, and your virtual machines need it just like your own computers.
    - Check: Malware protection is on in each virtual machine


### Awareness games — `content/games/*.json`

- ☐ Reviewed. Six games of 1–3 minutes. Our own wording; fictional companies and `.example` domains only (company tokens such as {{company.name}} and {{domain}} are filled in per company; {{domain.swap}}, {{domain.hyphen}} and {{domain.extra}} make lookalikes of the company name, always on .example). No real brands or banks. Items marked *beyond* go beyond the workshop handout.

**G1 · Spot the hazards** (~3 min) — Like a health and safety walk: find the security problems hidden in one of your own areas.

> Walk the area and inspect anything that looks out of place. For each thing you inspect, decide: is it a security problem, or is it fine? Some things are fine. Use the picture, or the list of places to inspect.

- Takeaway: Security problems are often in plain sight. If you see one, sort it if it's safe to, and tell someone.
- Answers: Security problem (This needs sorting or reporting) · Fine (Nothing wrong here)

*Scene: office* — The {{zone:office.name}}, mid-afternoon.

- **Problem** · Monitor by the window: A sticky note on the monitor frame: 'Accounts login – Spring2026!' — A password on a note can be read by anyone walking past, including visitors and cleaners. Use a password manager instead, and change that password. (AW-04a)
- **Problem** · Empty desk with a computer: The screen is on and signed in to the finance system. Nobody has been at the desk for twenty minutes. — An unlocked, unattended computer lets anyone act as that person. Lock the screen (Windows key + L) whenever you step away. (AW-03)
- **Problem** · Meeting table: A USB stick labelled 'Salaries 2026' lying on the table. — Found USB sticks can carry malware, and this one may hold personal data. Don't plug it in: hand it to IT or your manager. (AW-04a)
- **Problem** · By the entrance: Someone you don't recognise, with no visitor badge, walking towards the finance desks on their own. — Visitors should sign in, wear a badge and be escorted. Politely ask if you can help, and take them back to reception. (*beyond the handout*)
- **Problem** · Cupboard in the corner: The network cabinet door is wide open, with the key still in the lock. — The network kit controls everything connected to it. Keep the cabinet locked and the key somewhere safe. (*beyond the handout*)
- **Problem** · Desk near the corridor: A courier is standing right behind someone, watching as they type a password. — Shoulder surfing is an easy way to learn a password. It's fine to ask people to step back while you sign in. (AW-03)
- **Problem** · Printer: A printed list of customer names, addresses and phone numbers left in the printer tray since this morning. — Personal data left in a printer can be picked up by anyone. Collect printing straight away, and shred what you don't need. (AW-03)
- **Problem** · Side door: The side door to the car park is propped open with a fire extinguisher. — A propped door lets anyone walk in unseen (and moves a fire extinguisher). Close it, and report it if it keeps happening. (*beyond the handout*)
- **Problem** · Kitchen worktop: A work phone left unlocked next to the kettle, showing the email app. — An unlocked phone gives access to email and possibly MFA codes. Set a PIN and auto-lock, and keep it with you. (AW-04a)
- Fine · Desk by the printer: The computer shows the lock screen. Its owner is at lunch. — Locked while its owner is away: exactly right. (AW-03)
- Fine · Reception desk: A visitor wearing a badge, being shown round by the office manager. — Signed in, badged and escorted. Fine. (*beyond the handout*)
- Fine · Bin by the door: A locked confidential waste bin for paper to be shredded. — Confidential waste going into a locked shredding bin. Good. (AW-03)

*Scene: production* — The {{zone:production.name}}, during the day shift.

- **Problem** · Machine control panel: A note taped to the control panel: 'Engineer login: admin / 1234'. — Anyone could use that login to change the machine's settings or programs. Remove the note, report it, and get the password changed. (AW-04b)
- **Problem** · Workbench: A USB stick on the bench that nobody owns. Someone says they were going to use it to load a program. — Unknown USB sticks are a common way for malware to reach machines. Only use authorised, checked media for programs. (AW-04a)
- **Problem** · Fire door: The fire exit is wedged open with a pallet to let air in. — An open fire door is a way in for anyone, and a safety problem. Close it and report it. (*beyond the handout*)
- **Problem** · Main aisle: A person in a high-vis vest with no badge, taking photos of the machines. — Photos can show machine models, screens and passwords. Ask who they are and who they're with, and tell a supervisor. (*beyond the handout*)
- **Problem** · Wall cabinet: The network switch cabinet is open. Cables hang out and an unknown device is plugged in. — An unknown device in the network cabinet could be listening or giving someone a way in. Don't unplug it yourself: report it to IT now. (*beyond the handout*)
- **Problem** · Shop-floor computer: The work order computer is signed in as the supervisor, and the supervisor has gone home. — Everyone should use their own account, and sign out at the end of a shift. Otherwise nobody can tell who did what. (AW-03)
- **Problem** · Beside the machine: A supplier's laptop plugged into the machine's network port, left running while the engineer is on a break. — Supplier connections should be supervised the whole time. Ask the engineer to unplug when they leave, and tell your supervisor. (AW-04c)
- **Problem** · Control panel USB port: A personal phone charging from the machine's USB port. — Plugging personal devices into machines can bring in malware. Use a wall charger instead. (AW-04a)
- **Problem** · Operator station: A visiting driver is standing behind the operator, watching the screen as they enter a code to unlock settings. — Codes for machine settings should be entered privately. Ask people to step back; visitors shouldn't be on the floor unescorted. (AW-04b)
- Fine · Second machine panel: The panel is showing the operator screen, with settings locked behind a login. — Settings protected by a login. Fine. (AW-04b)
- Fine · Machine at the far end: A supplier engineer with a visitor badge, working with the maintenance lead beside them. — Badged and supervised: this is how supplier work should look. (AW-04c)
- Fine · Locked drawer: The approved USB sticks for loading programs, kept in a locked drawer with a sign-out sheet. — Authorised media, controlled and signed out. Good. (AW-04a)

*Scene: stores* — The {{zone:stores.name}}, as the afternoon deliveries go out.

- **Problem** · Delivery van in the yard: A dispatch tablet left on the van's dashboard, doors unlocked, nobody around. — A tablet left in an open van can be stolen in seconds, with access to orders and customer details. Keep it with you, and lock the van. (AW-04a)
- **Problem** · Packing bench: A handheld scanner with no screen lock, signed in to the stock system. — Handhelds need a PIN and auto-lock, like any device that reaches business systems. (AW-04a)
- **Problem** · Open bin by the hatch: Old delivery notes with customer names, addresses and phone numbers thrown in an open bin. — Personal data should go in the confidential waste, not an open bin. (AW-03)
- **Problem** · Roller door: The loading door is fully open, and nobody is in the bay. — An open, unwatched loading door lets anyone walk in. Close it when the bay is empty. (*beyond the handout*)
- **Problem** · Between the racks: A driver with no badge wandering between the racks, looking at labels. — Drivers should wait in the agreed area. Ask if you can help, and walk them back. (*beyond the handout*)
- **Problem** · Label printing desk: A USB stick plugged into the label computer. Nobody knows whose it is. — Unknown media in a work computer is a risk. Remove it without opening it, and hand it to IT. (AW-04a)
- **Problem** · Label computer screen: A note on the screen: 'Courier account – user dispatch, password dispatch1'. — A shared password on a note gives anyone access to the courier account. Remove it and get the password changed. (AW-04a)
- **Problem** · Cupboard behind the desk: The network cabinet is unlocked, and boxes are stacked against its open door. — Keep network kit locked away. Report it if the cabinet can't be locked. (*beyond the handout*)
- **Problem** · Goods-in counter: A driver leaning over the counter, watching the clerk type the stock system password. — Turn the screen away or ask people to step back while you sign in. (AW-03)
- Fine · Charging rack: Handhelds locked in their charging rack, with screens locked. — Locked away and locked. Good. (AW-04a)
- Fine · Waiting area: A signed-in driver with a visitor badge, waiting at the hatch. — Signed in and waiting where they should. Fine. (*beyond the handout*)
- Fine · Locked bin by the office: A locked confidential waste bin. — Confidential waste locked away for shredding. Good. (AW-03)

**G2 · Inbox sort** (~3 min) — Ten emails, texts and chat messages: safe, suspicious or report?

> Sort each message. Safe: genuine and expected. Suspicious: something is off, so don't click or reply, and check it through a contact you already trust. Report: clearly an attack, or it asks for money, passwords or codes, so report it straight away. The red flags are shown after you answer.

- Takeaway: Unexpected, urgent, unusual or secret? Stop, check through a contact you already trust, and report it.
- Answers: Safe (Genuine and expected: deal with it normally) · Suspicious (Don't click or reply; check it through a trusted contact) · Report (An attack, or it asks for money, passwords or codes: report it now)

- email from accounts@{{supplier:materialsSupplier.slug}}-billing.example · “Updated bank details – please action today”: Hello, we have changed banks. Please send this week's payment to the new account below today, or deliveries may be paused. Please keep this between us while our auditors finish. · flags: unexpected “we have changed banks”, urgent “today, or deliveries may be paused”, unusual “-billing.example”, secret “keep this between us” → **Report** — A change of bank details by email is a classic payment fraud. The address isn't the supplier's usual one. Never pay a new account without calling the supplier on a number you already have, and report it to your manager. (AW-02)
- sms from Unknown number: Hi it's {{person:board.firstName}}. In a meeting, can't talk. Need you to buy six gift cards for a client today and text me the codes. I'll pay you back. Don't mention it to anyone yet. · flags: unusual “buy six gift cards”, urgent “today”, secret “Don't mention it to anyone”, unexpected “Unknown number” → **Report** — A boss asking for gift card codes by text from an unknown number is a scam. Check with them in person or on their usual number, and report it. (AW-02)
- sms from SWIFTBOX: Swiftbox Parcels (fictional): your parcel could not be delivered. Pay the £1.45 redelivery fee at https://swiftbox-redeliver.example within 12 hours. · flags: unexpected “could not be delivered”, urgent “within 12 hours”, unusual “Pay the £1.45 redelivery fee” → **Suspicious** (also accepted: report) — Small 'redelivery fees' are a common way to collect card details. Don't click. If you are expecting a parcel, check on the courier's own site or app, typed in yourself. Reporting it is fine too. (AW-02)
- email from IT Service Desk <it-support@{{domain.swap}}> · “Your password expires in 2 hours”: Your mailbox password expires in 2 hours. Keep your current password by signing in here: https://{{domain.swap}}/keep-password · flags: urgent “expires in 2 hours”, unusual “{{domain.swap}}”, unexpected “Keep your current password” → **Report** — Look closely at the address: it is a lookalike of your own domain. Fake sign-in pages steal passwords. Don't click; report it so IT can warn everyone. (AW-02)
- email from orders@{{supplier:materialsSupplier.slug}}.example · “Order confirmation PO-4471”: Thanks for your order PO-4471, placed by your buyer on Monday. Delivery is booked for Thursday morning as usual. No action needed. → **Safe** — It comes from the supplier's usual address, matches an order you placed, and asks for nothing. That's what a genuine, expected message looks like. (AW-02)
- chat from Team chat · a colleague on your shift: Can anyone swap my Friday late shift for Monday early? Ask the shift supervisor if it's OK first. → **Safe** — An ordinary request in your own team chat that asks for nothing sensitive and follows the usual process. (AW-02)
- sms from Sign-in code: Your sign-in code is 482 913. If you didn't request this, someone may be trying to sign in to your account. · flags: unexpected “If you didn't request this” → **Report** — A code you didn't ask for can mean someone has your password. Never share the code, change your password, and report it. (AW-05)
- chat from IT Support (new contact): Hi, we're fixing your account. You'll get a 6-digit code by text in a moment, please send it to me here so I can finish. Quick as you can please. · flags: unusual “please send it to me here”, urgent “Quick as you can”, unexpected “new contact” → **Report** — Real IT staff never ask for your sign-in codes. Someone asking for one is trying to get into your account. Report it. (AW-02)
- email from news@{{domain}} · “Staff news: summer barbecue”: The summer barbecue is on the 14th in the yard. Details are on the noticeboard by reception. No reply needed. → **Safe** — Your organisation's own address, expected news, and nothing to click or pay. (AW-02)
- email from j.carter@carter-projects.example · “Drawings for review”: Please review the attached drawings for our new project before Friday. Open them here: https://files-share.example/view?doc=8817 · flags: unexpected “Drawings for review”, unusual “files-share.example” → **Suspicious** (also accepted: report) — An unexpected file link from someone you don't know could be harmless, or a trap. Don't click; check with the customer through contact details you already have. Reporting it is fine too. (AW-02)

**G3 · Link check** (~2 min) — Genuine or lookalike? Read web addresses and senders before you click.

> Each card shows a web address or a sender, and where you saw it. Decide whether it's genuine or a lookalike. Read it from the right: the real site is the part just before the first single slash. Never click a link to 'test' it.

- Takeaway: Read the address before you click, and never click to test. If in doubt, type the address you know yourself.
- Answers: Genuine (The real organisation's address) · Lookalike (Made to look real, but isn't)

- The staff portal link on your organisation's intranet page: `https://portal.{{domain}}/timesheets` (tells: {{domain}}) → **Genuine** — The site is your own domain; 'portal.' in front is just a part of it. Genuine. (AW-02)
- A 'shared document' email: `https://{{domain.swap}}/shared/quote.pdf` (tells: {{domain.swap}}) → **Lookalike** — One letter has been swapped to look like your own name. Easy to miss when you're busy: slow down and read every letter. (AW-02)
- An email asking you to confirm your details: `https://{{domain.hyphen}}/confirm` (tells: {{domain.hyphen}}) → **Lookalike** — A hyphen has been added or removed. It's a different address, owned by someone else. (AW-02)
- A text saying your account is locked: `https://{{domain}}.account-check.example/unlock` (tells: account-check.example) → **Lookalike** — Your name appears at the start, but the real site is the part just before the first single slash: account-check.example. Your name is only a decoy at the front. (AW-02)
- An invoice email: `https://{{domain.extra}}/invoice/2291` (tells: {{domain.extra}}) → **Lookalike** — An extra word like '-payments' or '-secure' makes a new address that anyone could register. Check against the address you already know. (AW-02)
- Your usual ordering link, saved in your bookmarks: `https://orders.{{supplier:materialsSupplier.slug}}.example/account` (tells: {{supplier:materialsSupplier.slug}}.example) → **Genuine** — Your own bookmark to the supplier's usual address. Using a saved bookmark is safer than clicking links in messages. (AW-02)
- The sender of an urgent payment request: `{{person:board.name}} <{{person:board.firstName}}.office@quickmail.example>` (tells: quickmail.example) → **Lookalike** — The display name can say anything. The address behind it is a free mailbox, not your organisation's. Check with the person directly. (AW-02)
- The sender of this week's rota, which you were expecting: `Rota <rota@{{domain}}>` (tells: {{domain}}) → **Genuine** — Your own domain, and a message you were expecting. Genuine. (AW-02)
- A short link in a text from an unknown number: `https://go.example/x7Yq2` (tells: go.example/x7Yq2) → **Lookalike** — A short link hides where it really goes, and the sender is unknown. Treat it as a lookalike: don't click it to find out. (AW-02)
- A message from your IT supplier about tonight's planned maintenance, sent from their usual address: `support@{{supplier:itProvider.slug}}.example` (tells: {{supplier:itProvider.slug}}.example) → **Genuine** — Your IT supplier's usual address, about work that was planned. Still, if they ask for passwords or remote access, check by phone first. (AW-04c)

**G4 · Patch rush** (~3 min) — Schedule this week's updates so the high-risk ones are in within 14 days, without stopping production.

> Updates have arrived. Put each one into a maintenance window. Updates marked high or critical must be installed within 14 days of their release (days since release plus the day of the window). Each window only has room for so many. Avoid stopping the line unless there is no other way.

- Takeaway: High-risk and critical updates go in within 14 days of release. Plan the windows ahead, so security and production both win.

- Window: Tonight, after the late shift (day 1) (day 1, room for 2)
- Window: Saturday maintenance (day 4) (day 4, room for 3)
- Window: Monthly shutdown (day 21) (day 21, room for 6)
- Window: Right now (stops production) (day 0, room for 8, stops production)
- Operating system security update · {{asset:IT.name}} · critical, 12 days since release — Released 12 days ago, so it must be in by day 2: only tonight works without stopping the line. (CE-03-SU)
- Laptop operating system security update · Office laptops · critical, 13 days since release — Released 13 days ago, so day 1 is the last chance: tonight. (CE-03-SU)
- Router firmware fix · {{asset:Network.name}} · high, 3 days since release — Released 3 days ago: anything up to day 11. Saturday is the natural choice; the monthly shutdown (day 21) is too late. (CE-03-SU)
- Web browser security update · All computers · critical, 1 days since release — Released yesterday: in by day 13. Saturday works; browsers often update themselves too. (CE-03-SU)
- Office software security update · Office computers · high, 10 days since release — Released 10 days ago: it must be in by day 4. Saturday just makes it. (CE-03-SU)
- PDF reader update · Office computers · medium, 5 days since release — Medium: not covered by the 14-day rule, so the monthly shutdown is fine. Keep the early windows free for the urgent ones. (CE-03-SU)
- Design software feature update · Design computers · low, 2 days since release — Low: plan it for the monthly shutdown. Turning on automatic updates means fewer to schedule by hand. (CE-03-SU)
- Label printer firmware · Label printers · medium, 2 days since release — Medium: the monthly shutdown is fine. (CE-03-SU)

**G5 · Remote access desk** (~3 min) — Supplier access requests: approve, query or refuse? Before, during and after the work.

> You're on the desk that handles supplier remote access. For each request, ask four questions: is it the right person? Is it expected? Will it be supervised? Will access be closed afterwards? Then approve, query or refuse.

- Takeaway: Right person, expected, supervised, closed afterwards: if any answer is 'no' or 'not sure', query it before access is given.
- Answers: Approve (All four checks are fine) · Query (Something needs checking first) · Refuse (It shouldn't happen at all)

- before · {{supplier:machineVendor.name}}, the engineer you booked last week: Remote session at 10:00 today for the planned software update on the machine controller. (Booked in the maintenance diary; Engineer's name matches the booking; The maintenance lead will watch the session; Access will be switched off at the end) → **Approve** — Booked, the right person, supervised and closed afterwards: all four checks pass. (AW-04c)
- before · A caller who says they're from {{supplier:machineVendor.name}}: Says your machine has reported a fault and needs remote access now to stop it breaking down. (No fault has been seen on site; The caller's name isn't one you know; They want the access code read out over the phone) → **Refuse** — Unexpected, unknown person, urgent pressure, and asking for a code over the phone. Refuse, then call the supplier back on the number you already have to check. (AW-04c)
- before · {{supplier:itProvider.name}}: A planned update tonight, but a different engineer from usual will connect. (The work is in the plan; You don't recognise the engineer's name; Nobody has been named to supervise) → **Query** — The work is expected, but check the new engineer's identity with the supplier, and arrange for someone to supervise before access is given. (AW-04c)
- before · {{supplier:machineVendor.name}}: Asks for their remote access to be left on permanently 'to save time'. (No end date; No supervision; Nobody would know when they connect) → **Refuse** — Always-on access with no supervision is a door anyone could use. Access should be switched on only when needed, and closed afterwards. (AW-04c)
- during · The supplier engineer, in the middle of a supervised session: While connected, asks to 'quickly look at' another machine that wasn't part of the booked job. (The other machine wasn't in the booking; Its owner hasn't been asked) → **Query** — Not part of the agreed work. Pause and check with the machine's owner before letting them reach anything else. (AW-04c)
- during · The supplier engineer, during the session: Wants to copy a large file off the machine 'for analysis'. (The file is the production programs for a customer's parts; Nobody agreed this in advance) → **Query** — Customer designs and production programs are valuable. Ask what the file is for and get your manager's agreement before anything leaves site. (AW-04b)
- during · Your maintenance lead, who is supervising a session: Needs to leave for a meeting and asks if the engineer can carry on alone for an hour. (The session is still open; Nobody else is available to watch) → **Refuse** — An unsupervised session is exactly what the checks are there to stop. Pause the session until someone can watch it. (AW-04c)
- after · The supplier engineer, at the end of the job: Asks you to leave the connection open overnight in case they need to check something tomorrow. (The job is finished; Nothing is booked for tomorrow) → **Refuse** — Close access when the job is done. If they need to come back tomorrow, book it and open it again then. (AW-04c)
- after · Your IT lead: Wants to check yesterday's remote session log and record what was changed on the machine. (The session is closed; The record goes in the maintenance diary) → **Approve** — Checking what was done and writing it down is good practice. It helps spot anything unexpected and recover if a change goes wrong. (AW-05)
- after · A supplier: Asks you to keep the shared login they used, so the next engineer can use the same one. (Several engineers would share one login; Nobody could tell who connected) → **Refuse** — Shared logins mean you can't tell who did what. Each engineer should have their own account, removed when no longer needed. (AW-04c)

**G6 · Three random words** (~2 min) — Strong or weak? Then build a passphrase the NCSC way. Nothing you type is stored.

> First, decide whether each password is strong or weak. Then build your own passphrase from three random words. Nothing you type is saved or sent anywhere, and you should never use the example as a real password.

- Takeaway: Three random words make a password that is long, hard to guess and easy to remember. Use a different one for each important account, and a password manager to keep track.
- Answers: Strong (Long and hard to guess) · Weak (Short, common, or easy to guess)

- `{{company.name}}2026!` → **Weak** — The organisation's name and the year are among the first things anyone would try. The symbol doesn't help much. (*beyond the handout*)
- `Password123` → **Weak** — One of the most common passwords in the world. (*beyond the handout*)
- `kettlelanternorbit` → **Strong** — Three unrelated words: long, hard to guess, and easy to remember. (*beyond the handout*)
- `Biscuit2019` → **Weak** — A pet's name and a year can often be found on social media. (*beyond the handout*)
- `fishandchips` → **Weak** — The words go together in a common phrase, so they're easy to guess. Pick words that have nothing to do with each other. (*beyond the handout*)
- `Pebble Violin Tractor` → **Strong** — Three random words. Capitals and spaces are fine; the length and randomness are what matter. (*beyond the handout*)
- `qwerty12345` → **Weak** — A keyboard pattern: one of the first things tried. (*beyond the handout*)
- `Tg7#` → **Weak** — Random, but far too short. Length matters most. (*beyond the handout*)
- Builder: Pick three words that have nothing to do with each other or with you. Type them below, or think of them and just check the tips. What you type stays on this screen only. Obvious words flagged: password, {{company.slug}}, {{company.name}}, qwerty, letmein, welcome, admin, summer, winter, spring, autumn, monday, friday, football, london, yorkshire, red, green, blue. Minimum 12 letters. Tips: Use words that don't go together and aren't about you, your family, pets or work. Make it different for each important account, starting with your email. Save it in a password manager or your browser rather than writing it on a note. Turn on two-step verification wherever it is offered.

### Official resources — `content/resources.json` (SPEC §19.4)

- ☐ Reviewed (URLs checked by `node scripts/dev/check-resources.mjs`)

**Get started**

- Cyber Action Toolkit (NCSC, checked 2026-11-28) — Free, tailored cyber security actions for small organisations, a few at a time. · <https://cybertoolkit.service.ncsc.gov.uk/> · shown at: report:findings, report:plan, control:secureConfiguration, control:userAccessControl, scenario:A12
- Cyber Essentials overview (NCSC, checked 2026-11-28) — What Cyber Essentials and Cyber Essentials Plus are, and how certification works. · <https://www.ncsc.gov.uk/cyberessentials/overview> · shown at: report:scope
- Small Business Guide (now the Small organisations guide) (NCSC, checked 2026-11-28) — Low-cost steps to protect a small organisation: backups, malware, devices, passwords and phishing. · <https://www.ncsc.gov.uk/collection/small-organisations-guide-to-cyber-security> · shown at: report:awareness, scenario:A3, scenario:A5, control:malwareProtection, scenario:A10, scenario:A11, scenario:A12, scenario:A13, scenario:A14, scenario:A15

**Check yourself**

- Check Your Cyber Security (NCSC, checked 2026-11-28) — Free online checks of your website, email security and internet-facing services. · <https://checkcybersecurity.service.ncsc.gov.uk/> · shown at: report:plan, control:firewalls, plus:CEP-01
- Early Warning (NCSC, checked 2026-11-28) — Free alerts if your organisation's networks show signs of attack or vulnerable services. · <https://www.ncsc.gov.uk/section/active-cyber-defence/early-warning> · shown at: control:securityUpdates

**Train staff**

- Staying Safe Online: Top Tips for Staff (NCSC, checked 2026-11-28) — Free, short e-learning for all staff on phishing, passwords, devices and reporting. · <https://www.ncsc.gov.uk/blog-post/ncsc-cyber-security-training-for-staff-now-available> · shown at: report:awareness, scenario:A2, scenario:A3, scenario:A7, scenario:A8, scenario:A10, scenario:A11, scenario:A15, scenario:A16

**Practise**

- Exercise in a Box (NCSC, checked 2026-11-28) — Free exercises to practise your response to a cyber attack, in your own time. · <https://www.ncsc.gov.uk/section/exercise-in-a-box/overview> · shown at: scenario:A4, scenario:A6

**Certification**

- Danzell question set preview (IASME, checked 2026-11-28) — Download the official Cyber Essentials questions (Danzell, from 27 April 2026) as PDF or Excel. · <https://iasme.co.uk/cyber-essentials/preview-the-self-assessment-questions-for-cyber-essentials/> · shown at: report:danzell
- Cyber Essentials: Requirements for IT Infrastructure v3.3 (NCSC, checked 2026-11-28) — The technical requirements behind every question: scope and the five controls (PDF). · <https://www.ncsc.gov.uk/files/cyber-essentials-requirements-for-it-infrastructure-v3-3.pdf> · shown at: report:scope, report:findings, report:danzell, control:firewalls, control:secureConfiguration, control:securityUpdates, control:userAccessControl, control:malwareProtection, plus:CEP-02, plus:CEP-03, plus:CEP-04, plus:CEP-05
- Cyber Essentials Plus test specification (NCSC, checked 2026-11-28) — How the Plus assessor tests: external scan, patching, malware, MFA and account separation (PDF, the version listed on the NCSC resources page). · <https://www.ncsc.gov.uk/sites/default/files/2026-05/cyber-essentials-plus-test-specification-v3-2%20english.pdf> · shown at: report:plus, plus:CEP-01, plus:CEP-02, plus:CEP-03, plus:CEP-04, plus:CEP-05

**Report it**

- Report a cyber incident to the NCSC (NCSC, checked 2026-11-28) — Report a cyber incident affecting your organisation and get help. · <https://report.ncsc.gov.uk/> · shown at: scenario:A2, scenario:A5, scenario:A6, scenario:A13, scenario:A14
- Forward suspicious emails to report@phishing.gov.uk (NCSC, checked 2026-11-28) — Forward a suspicious email as it is; the NCSC can take down scam sites it links to. · <mailto:report@phishing.gov.uk> · shown at: scenario:A1, scenario:A7, scenario:A9, scenario:A16
- Action Fraud (Action Fraud, checked 2026-11-28) — The UK's national reporting centre for fraud and cyber crime (England, Wales and Northern Ireland). · <https://www.actionfraud.police.uk/> · shown at: scenario:A1, scenario:A8, scenario:A9
- Cyber Incident Signposting Service (GOV.UK, checked 2026-11-28) — Answers a few questions and tells you which organisations to report an incident to. · <https://www.gov.uk/report-cyber> · shown at: scenario:A4, scenario:A6
- Report a personal data breach (UK GDPR) (ICO, checked 2026-12-01) — Personal data breaches that pose a risk to people must be reported to the ICO, where feasible within 72 hours. Includes a self-assessment to help you decide. · <https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/> · shown at: scenario:A13, scenario:A14, scenario:A15
- 72 hours: how to respond to a personal data breach (ICO, checked 2026-12-01) — A step-by-step guide for small businesses on what to do in the first 72 hours after a personal data breach. · <https://ico.org.uk/for-organisations/sme-web-hub/72-hours-how-to-respond-to-a-personal-data-breach> · shown at: scenario:A13, scenario:A14, scenario:A15
<!-- scenarios:end -->
