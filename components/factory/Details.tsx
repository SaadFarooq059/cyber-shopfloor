'use client';

import Link from 'next/link';
import type { Company } from '@/lib/schema/company';
import type { AssetStatus } from '@/lib/engine/progress';
import type { AvailableScenario } from '@/components/providers/ContentProvider';
import { StateBadge } from '@/components/ui/StateBadge';
import { useContent } from '@/components/providers/ContentProvider';
import { ROLE_LABELS } from '@/components/scenario/labels';
import { ACCESS_LABELS, CATEGORY_LABELS, SCOPE_HINT_LABELS, SUPPLIER_KIND_LABELS, ZONE_TYPE_LABELS } from './labels';
import type { Selection } from './types';
import type { CompanyProgress } from '@/lib/engine/progress';
import type { FactoryLayout } from '@/lib/factory/layout';
import type { RoutingResult } from '@/lib/factory/routing';
import { SCOPE_TEXT, type AssetOverlay } from '@/lib/factory/overlays';
import type { AssetCeView } from '@/lib/ce/status';
import type { CeApplicability } from '@/lib/schema/ce';
import { CeControls } from './CeControls';

const KIND_LABEL: Record<Selection['kind'], string> = { zone: 'Area', asset: 'Device or system', person: 'Person', supplier: 'Supplier' };

/** Side panel with the details of whatever is selected in the factory. */
export function Details({
  company,
  selection,
  statuses,
  scenarios,
  onSelect,
  onPlay,
  routing,
  overlays,
  progress,
  ce,
}: {
  company: Company;
  selection: Selection | null;
  statuses: Map<string, AssetStatus>;
  scenarios: AvailableScenario[];
  onSelect: (s: Selection) => void;
  onPlay: (s: AvailableScenario) => void;
  layout?: FactoryLayout;
  routing?: RoutingResult;
  overlays?: Map<string, AssetOverlay>;
  progress?: CompanyProgress;
  /** "Which Cyber Essentials controls apply?" for every asset, with the rules' wording (factory page only). */
  ce?: { view: Map<string, AssetCeView>; rules: CeApplicability };
}) {
  const { essentials } = useContent();
  const zoneName = (id: string) => company.zones.find((z) => z.id === id)?.name ?? id;
  const assetName = (id: string) => company.assets.find((a) => a.id === id)?.name ?? id;
  const linkBtn = 'link text-left';

  let body: React.ReactNode;
  let title = 'Details';

  if (!selection) {
    body = (
      <div>
        <p>Pick an area, a device, a person or a supplier, in the picture or in the list below.</p>
        <p className="mt-2 text-sm text-muted">
          {company.zones.length} areas · {company.assets.length} devices and systems · {company.people.length} people · {company.suppliers.length} suppliers
        </p>
      </div>
    );
  } else if (selection.kind === 'zone') {
    const z = company.zones.find((x) => x.id === selection.id);
    const firstOfType = company.zones.find((x) => x.type === z?.type)?.id === z?.id;
    const here = z && firstOfType ? scenarios.filter((s) => s.scenario.zoneType === z.type) : [];
    if (z) {
      title = z.name;
      body = (
        <div className="space-y-2">
          <p className="text-sm text-muted">{ZONE_TYPE_LABELS[z.type]}</p>
          <p>{z.description}</p>
          {here.length > 0 ? (
            <div>
              <h3 className="eyebrow">Incidents set in this area</h3>
              <ul className="mt-1 space-y-2">
                {here.map((s) => (
                  <li key={s.raw.id}>
                    <button type="button" className="btn btn-primary w-full justify-start text-left" onClick={() => onPlay(s)}>
                      Play {s.scenario.id}: {s.scenario.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted">No Module A incidents happen in this area.</p>
          )}
        </div>
      );
    }
  } else if (selection.kind === 'asset') {
    const a = company.assets.find((x) => x.id === selection.id);
    if (a) {
      title = a.name;
      const st = statuses.get(a.id);
      const owner = company.people.find((p) => p.id === a.ownerPersonId);
      const suppliers = company.suppliers.filter((s) => a.supplierIds?.includes(s.id) || s.assetIds.includes(a.id));
      const ov = overlays?.get(a.id);
      const decision = progress?.scope[a.id] as keyof typeof SCOPE_TEXT | undefined;
      // Connections from the cable routes (the same ones the views draw): router, cloud, internet, field links.
      const links = (routing?.routes ?? []).filter((r) => r.kind !== 'supplier' && r.ids.includes(a.id));
      const linkName = (id: string) => (id === 'internet' ? 'the internet' : id === routing?.routerId ? `${assetName(id)} (the router)` : assetName(id));
      const connections = links.map((r) => (r.from === a.id ? r.to : r.from));
      const data = company.dataAssets.filter((d) => d.storedOnAssetIds.includes(a.id));
      body = (
        <div className="space-y-2">
          {st && (
            <div>
              <StateBadge state={st.state} label={st.label} />
              <ul className="mt-1 list-disc pl-5 text-sm">
                {st.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          <p>{a.description}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="font-semibold">Type</dt>
            <dd>{CATEGORY_LABELS[a.category]}</dd>
            <dt className="font-semibold">Area</dt>
            <dd>
              <button type="button" className={linkBtn} onClick={() => onSelect({ kind: 'zone', id: a.zoneId })}>
                {zoneName(a.zoneId)}
              </button>
            </dd>
            <dt className="font-semibold">Internet</dt>
            <dd>{a.internetConnected ? 'Connected' : 'Not connected'}</dd>
            {owner && (
              <>
                <dt className="font-semibold">Owner</dt>
                <dd>
                  <button type="button" className={linkBtn} onClick={() => onSelect({ kind: 'person', id: owner.id })}>
                    {owner.name}
                  </button>{' '}
                  ({owner.jobTitle})
                </dd>
              </>
            )}
            {suppliers.length > 0 && (
              <>
                <dt className="font-semibold">Suppliers</dt>
                <dd>
                  {suppliers.map((s, i) => (
                    <span key={s.id}>
                      {i > 0 && ', '}
                      <button type="button" className={linkBtn} onClick={() => onSelect({ kind: 'supplier', id: s.id })}>
                        {s.name}
                      </button>
                    </span>
                  ))}
                </dd>
              </>
            )}
            {data.length > 0 && (
              <>
                <dt className="font-semibold">Data held</dt>
                <dd>{data.map((d) => d.name).join('; ')}</dd>
              </>
            )}
            {connections.length > 0 && (
              <>
                <dt className="font-semibold">Connects to</dt>
                <dd>
                  {connections.map((id, i) => (
                    <span key={id}>
                      {i > 0 && ', '}
                      {id === 'internet' ? (
                        linkName(id)
                      ) : (
                        <button type="button" className={linkBtn} onClick={() => onSelect({ kind: 'asset', id })}>
                          {linkName(id)}
                        </button>
                      )}
                    </span>
                  ))}
                </dd>
              </>
            )}
            <dt className="font-semibold">Scope</dt>
            <dd>
              {decision ? (
                <>
                  <span aria-hidden="true">{SCOPE_TEXT[decision].mark} </span>
                  {SCOPE_TEXT[decision].text} (your Module B decision) ·{' '}
                </>
              ) : null}
              <span className="text-muted">Hint: {SCOPE_HINT_LABELS[a.scopeHint]}</span>
            </dd>
          </dl>
          {a.findings.length > 0 && ov && (
            <div>
              <h3 className="eyebrow">Findings</h3>
              <ul className="mt-1 space-y-1 text-sm">
                {a.findings.map((f) => {
                  const open = ov.openFindings.some((o) => o.id === f.id);
                  return (
                    <li key={f.id} className="flex items-start gap-2">
                      <span aria-hidden="true" className={`mono font-bold ${open ? 'text-warn-strong' : 'text-ok-strong'}`}>
                        {open ? '◆' : '✓'}
                      </span>
                      <span>
                        {f.title} <span className="text-muted">· {essentials.controls.labels[f.control]} · {open ? 'open' : 'fixed'}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {a.findings.length > 0 && (
            <p className="text-sm">
              Cyber Essentials findings: {a.findings.map((f) => essentials.controls.labels[f.control]).join(', ')}. Work on them in{' '}
              <Link className="link" href="/essentials/controls/">
                Module B
              </Link>
              .
            </p>
          )}
          {ce?.view.get(a.id) && <CeControls key={a.id} view={ce.view.get(a.id)!} rules={ce.rules} />}
        </div>
      );
    }
  } else if (selection.kind === 'person') {
    const p = company.people.find((x) => x.id === selection.id);
    if (p) {
      title = p.name;
      const owns = company.assets.filter((a) => a.ownerPersonId === p.id);
      body = (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="font-semibold">Job</dt>
          <dd>{p.jobTitle}</dd>
          <dt className="font-semibold">Role</dt>
          <dd>{ROLE_LABELS[p.role]}</dd>
          <dt className="font-semibold">Area</dt>
          <dd>
            <button type="button" className={linkBtn} onClick={() => onSelect({ kind: 'zone', id: p.zoneId })}>
              {zoneName(p.zoneId)}
            </button>
          </dd>
          {p.isBoardLevel && (
            <>
              <dt className="font-semibold">Board level</dt>
              <dd>Yes</dd>
            </>
          )}
          {owns.length > 0 && (
            <>
              <dt className="font-semibold">Owns</dt>
              <dd>{owns.map((a) => a.name).join(', ')}</dd>
            </>
          )}
        </dl>
      );
    }
  } else {
    const s = company.suppliers.find((x) => x.id === selection.id);
    if (s) {
      title = s.name;
      body = (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="font-semibold">Type</dt>
          <dd>{SUPPLIER_KIND_LABELS[s.kind]}</dd>
          <dt className="font-semibold">Service</dt>
          <dd>{s.service}</dd>
          <dt className="font-semibold">Access</dt>
          <dd>{ACCESS_LABELS[s.access]}</dd>
          <dt className="font-semibold">Systems</dt>
          <dd>
            {s.assetIds.length === 0
              ? 'None'
              : s.assetIds.map((id, i) => (
                  <span key={id}>
                    {i > 0 && ', '}
                    <button type="button" className={linkBtn} onClick={() => onSelect({ kind: 'asset', id })}>
                      {assetName(id)}
                    </button>
                  </span>
                ))}
          </dd>
        </dl>
      );
    }
  }

  return (
    <section aria-labelledby="details-title" aria-live="polite" className="border border-border bg-surface" data-testid="factory-details">
      <p className="eyebrow panel-h">{selection ? `Selected · ${KIND_LABEL[selection.kind]}` : 'Selected · nothing yet'}</p>
      <div className="p-3">
        <h2 id="details-title" className="h2">
          {title}
        </h2>
        <div className="mt-2">{body}</div>
      </div>
    </section>
  );
}
