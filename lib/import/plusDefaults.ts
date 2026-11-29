/**
 * Generates Cyber Essentials Plus test state (Module C, SPEC §17) for ANY company model from what it already has:
 * assets, categories, scope hints and Module B findings. Every generated item is listed so it can go into
 * CONTENT_REVIEW.md. A company's own `plus` block (supplied or via overrides) always wins.
 *
 * Links: each check points at the Module B finding that causes it to fail, so fixing that finding in B2 makes the
 * matching Plus test pass (and leaving it unfixed or fixed ineffectively makes it fail).
 */
import type { Asset, Company, Finding, Plus, PlusDevice, PlusService, PlusCloud, PlusUpdate } from '@/lib/schema/company';

const MFA_RE = /mfa|multi-factor|2fa|two-factor/i;
const ADMIN_RE = /admin|shared account|everyone logs in|log(s)? in as/i;
const UNSUPPORTED_RE = /unsupported|no longer supported|end of life|out of support/i;

const key = (a: Asset, f: Finding) => `${a.id}/${f.id}`;
const first = (a: Asset, pred: (f: Finding) => boolean) => a.findings.find(pred);
const plain = (name: string) => name.replace(/\s*\(x\d+\)\s*$/i, '').trim();

/** "Finance PCs (x3)" → 3 units; anything else → 1. */
export function unitsFromName(name: string): number {
  const m = /\(x(\d+)\)/i.exec(name);
  return m ? Math.min(50, Math.max(1, Number(m[1]))) : 1;
}

/** Days since release, if the finding mentions one ("outstanding for 30 days"); else 30. */
function daysFrom(f: Finding | undefined): number {
  const m = f && /(\d+)\s*days?/i.exec(`${f.title} ${f.detail}`);
  return m ? Number(m[1]) : 30;
}

function updatesFor(a: Asset, patch: Finding | undefined): PlusUpdate[] {
  const mobile = a.category === 'Mobile';
  const list: PlusUpdate[] = [];
  if (patch && UNSUPPORTED_RE.test(`${patch.title} ${patch.detail}`)) {
    list.push({ id: 'u-unsupported', title: `${patch.title}: the vendor no longer releases security updates`, cvss: 9.1, vendorRating: 'critical', daysAvailable: 120, unsupported: true });
  } else if (patch) {
    list.push({ id: 'u-os', title: mobile ? 'Device operating system security update' : 'Operating system security update', cvss: 8.8, vendorRating: 'critical', daysAvailable: Math.max(15, daysFrom(patch)) });
  }
  // Always present, never a fail on their own: one serious but recent, one old but lower-rated.
  list.push({ id: 'u-recent', title: mobile ? 'Browser security update' : 'Office suite security update', cvss: 7.8, vendorRating: 'high', daysAvailable: 6 });
  list.push({ id: 'u-minor', title: mobile ? 'Keyboard app update' : 'PDF reader update', cvss: 5.3, vendorRating: 'medium', daysAvailable: 41 });
  return list;
}

export function generatePlus(company: Company): { plus: Plus; generated: string[] } {
  const generated: string[] = [];
  const inScope = company.assets.filter((a) => a.scopeHint === 'likelyInScope');

  // CEP-01: management interfaces of internet-connected network kit, plus everything else on the public address.
  const services: PlusService[] = [];
  for (const a of inScope.filter((x) => x.category === 'Network' && x.internetConnected)) {
    const fw = first(a, (f) => f.control === 'firewalls');
    const remote = /remote|vendor|support/i.test(`${a.name} ${a.description}`);
    const name = remote ? plain(a.name) : `${plain(a.name)}: admin login page`;
    services.push({
      id: `svc-${a.id}`,
      name,
      assetId: a.id,
      seenPass: remote ? 'Not reachable from the internet. It is only switched on, by you, when support is needed.' : 'Not reachable from the internet. The admin page only answers from inside the office.',
      ...(fw
        ? {
            seenFail: remote
              ? 'Answers from anywhere on the internet, all day, with a login prompt.'
              : 'A web login page answers from anywhere on the internet, using the maker’s standard admin page.',
            finding: key(a, fw),
          }
        : {}),
    });
    generated.push(`Plus CEP-01: service "${name}"${fw ? ` fails while "${fw.title}" is unfixed` : ' passes'}.`);
  }
  services.push({
    id: 'svc-other',
    name: 'Everything else on your internet address',
    seenPass: 'Nothing else answers. Only replies to connections your own staff started come back in.',
  });
  generated.push('Plus CEP-01: service "Everything else on your internet address" (always passes).');

  // CEP-02, -03, -05: in-scope end-user devices.
  const devices: PlusDevice[] = inScope
    .filter((a) => a.category === 'IT' || a.category === 'Mobile')
    .map((a) => {
      const patch = first(a, (f) => f.control === 'securityUpdates');
      const mal = first(a, (f) => f.control === 'malwareProtection');
      const adm = first(a, (f) => f.control === 'userAccessControl' && ADMIN_RE.test(`${f.title} ${f.detail}`) && !MFA_RE.test(f.title));
      const units = unitsFromName(a.name);
      const mobile = a.category === 'Mobile';
      generated.push(
        `Plus device "${a.name}" (${units} unit${units === 1 ? '' : 's'}): patching ${patch ? `fails while "${patch.title}" is unfixed` : 'passes'}; malware ${mal ? `fails while "${mal.title}" is unfixed` : 'passes'}; account separation ${adm ? `fails while "${adm.title}" is unfixed` : 'passes'}.`,
      );
      return {
        id: `dev-${a.id}`,
        assetId: a.id,
        units,
        patching: { ...(patch ? { finding: key(a, patch) } : {}), updates: updatesFor(a, patch) },
        malware: { ...(mal ? { finding: key(a, mal) } : {}), emailOnFail: 'opened', browserOnFail: 'delivered' },
        separation: {
          ...(adm ? { finding: key(a, adm) } : {}),
          task: mobile ? 'Install an app from outside the approved list' : 'Install a new program',
          seenPass: mobile
            ? 'The device refused: installing apps needs the administrator’s account, which the user doesn’t have.'
            : 'A prompt asked for a separate administrator account and password before anything changed.',
          seenFail: mobile
            ? 'The app installed straight away using the everyday account.'
            : 'The program installed straight away: the everyday account is already an administrator.',
        },
      } satisfies PlusDevice;
    });

  // CEP-04: every in-scope cloud service.
  const cloud: PlusCloud[] = inScope
    .filter((a) => a.category === 'Cloud')
    .map((a) => {
      const mfa = first(a, (f) => f.control === 'userAccessControl' && MFA_RE.test(`${f.title} ${f.detail}`));
      generated.push(`Plus CEP-04: cloud service "${a.name}" ${mfa ? `fails while "${mfa.title}" is unfixed` : 'passes'}.`);
      return { id: `cloud-${a.id}`, assetId: a.id, normalPromptedOnFail: false, adminPromptedOnFail: true, ...(mfa ? { finding: key(a, mfa) } : {}) };
    });

  return { plus: { services, devices, cloud }, generated };
}

/** Adds generated Plus state to a company that has none. Returns the generated notes (empty if it already had one). */
export function withPlus(company: Company): { company: Company; generated: string[] } {
  if (company.plus) return { company, generated: [] };
  if (!company.assets.some((a) => a.scopeHint === 'likelyInScope' && (a.category === 'IT' || a.category === 'Mobile'))) {
    return { company, generated: ['Plus: no in-scope end-user devices, so Module C is not available for this model.'] };
  }
  const { plus, generated } = generatePlus(company);
  return { company: { ...company, plus }, generated };
}
