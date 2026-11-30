'use client';

import dynamic from 'next/dynamic';
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useCompany, useCompanyProgress, useContent, useScenarios, type AvailableScenario } from '@/components/providers/ContentProvider';
import { buildLayout } from '@/lib/factory/layout';
import { assetStatuses } from '@/lib/engine/progress';
import { usePrefersReducedMotion, useResolvedTheme, useWebGL } from '@/lib/client/env';
import { useProgress } from '@/lib/store/progress';
import { computeRoutes } from '@/lib/factory/routing';
import { DEFAULT_LAYERS, loadLayers, saveLayers, type Layers } from '@/lib/factory/layers';
import { assetOverlays } from '@/lib/factory/overlays';
import { SideList } from './SideList';
import { LayersPanel } from './LayersPanel';
import { Legend } from './Legend';
import { Details } from './Details';
import type { Selection } from './types';

// three.js only loads in the browser and only on this page (SPEC §16).
// Loaded only when needed, to keep the page's first load small.
const ScenarioOverlay = dynamic(() => import('./ScenarioOverlay'), { ssr: false });
const FloorPlan2D = dynamic(() => import('./FloorPlan2D').then((m) => m.FloorPlan2D), { ssr: false, loading: () => <p className="p-4">Loading the floor plan…</p> });
const Factory3D = dynamic(() => import('./Factory3D'), {
  ssr: false,
  loading: () => <p className="p-4">Loading the 3D factory…</p>,
});

class CanvasBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function FactoryView() {
  const company = useCompany();
  const { scenarios } = useContent();
  const progress = useCompanyProgress();
  const { available } = useScenarios();
  const webgl = useWebGL();
  const reducedMotion = usePrefersReducedMotion();
  const theme = useResolvedTheme() ?? 'light';
  const viewPref = useProgress((s) => s.view);
  const setView = useProgress((s) => s.setView);
  const [crashed, setCrashed] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [cameraToken, setCameraToken] = useState(0);
  const [playing, setPlaying] = useState<AvailableScenario | null>(null);
  const [layers, setLayersState] = useState<Layers>(DEFAULT_LAYERS);
  // Layer choices last for the visit (session storage); read after mount so the server render matches.
  useEffect(() => {
    const id = requestAnimationFrame(() => setLayersState(loadLayers()));
    return () => cancelAnimationFrame(id);
  }, []);
  const setLayers = (next: Layers) => {
    setLayersState(next);
    saveLayers(next);
  };

  // Warm up the lazily loaded pieces once the page is idle, so opening them later is instant.
  useEffect(() => {
    const warm = () => {
      void import('./ScenarioOverlay');
      void import('./FloorPlan2D');
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warm, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(warm, 1200);
    return () => window.clearTimeout(t);
  }, []);

  // Selecting an area shows its Play buttons: make sure the player is loaded before it's needed.
  useEffect(() => {
    if (selection?.kind === 'zone') void import('./ScenarioOverlay');
  }, [selection]);

  const layout = useMemo(() => buildLayout(company), [company]);
  const statuses = useMemo(() => assetStatuses(company, scenarios, progress), [company, scenarios, progress]);
  const routing = useMemo(() => computeRoutes(company, layout), [company, layout]);
  const overlays = useMemo(() => assetOverlays(company, progress), [company, progress]);
  const layerAvailable = useMemo(
    () => ({
      scope: Object.keys(progress.scope).length > 0,
      findings: company.assets.some((a) => a.findings.length > 0),
      sample: (progress.plus?.sample?.length ?? 0) > 0,
      suppliers: company.suppliers.length > 0,
    }),
    [company, progress],
  );

  const can3d = webgl === true && !crashed;
  const view: '3d' | '2d' | null = webgl === null ? null : viewPref === '2d' || !can3d ? '2d' : '3d';

  const focusZoneId =
    selection?.kind === 'zone'
      ? selection.id
      : selection?.kind === 'asset'
        ? (company.assets.find((a) => a.id === selection.id)?.zoneId ?? null)
        : selection?.kind === 'person'
          ? (company.people.find((p) => p.id === selection.id)?.zoneId ?? null)
          : null;

  const detailsRef = useRef<HTMLDivElement>(null);
  // On narrow screens the details panel sits above the list: bring it into view after a list selection.
  const selectFromList = (s: Selection) => {
    setSelection(s);
    if (window.matchMedia?.('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }));
    }
  };

  const play = (item: AvailableScenario) => {
    const zone = company.zones.find((z) => z.type === item.scenario.zoneType);
    if (zone) setSelection({ kind: 'zone', id: zone.id });
    setPlaying(item);
  };

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="eyebrow">Factory · {company.location}</p>
          <h1 className="h1 mt-1">{company.name}</h1>
          <p className="mt-2 max-w-3xl text-muted">
            Walk round the site. Pick an area, a device, a person or a supplier to see what it is and who looks after it. Where an incident is set in an
            area, you can play it there.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="inline-flex border border-border-strong bg-surface">
            <button
              type="button"
              className={`min-h-10 px-3 text-sm font-semibold ${view === '3d' ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2'} disabled:opacity-50`}
              aria-pressed={view === '3d'}
              disabled={!can3d}
              onClick={() => setView('3d')}
            >
              3D view
            </button>
            <button
              type="button"
              className={`min-h-10 border-l border-border-strong px-3 text-sm font-semibold ${view === '2d' ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2'}`}
              aria-pressed={view === '2d'}
              onClick={() => setView('2d')}
            >
              Floor plan (2D)
            </button>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setSelection(null);
              setCameraToken((t) => t + 1);
            }}
          >
            Show whole site
          </button>
        </div>
      </div>
      <p className="mt-2 text-sm text-muted" role="status">
        {webgl === false
          ? '3D isn’t available in this browser, so the floor plan is shown.'
          : crashed
            ? 'The 3D view couldn’t start, so the floor plan is shown.'
            : view === '3d'
              ? 'Drag to turn the view, scroll or pinch to zoom, and select anything for details.'
              : ''}
      </p>

      <div className="mt-3">
        <LayersPanel layers={layers} onChange={setLayers} available={layerAvailable} />
      </div>

      <div className="mt-3 grid gap-4 lg:h-[calc(100vh-7rem)] lg:min-h-[480px] lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col">
          <div className="relative h-[52vh] min-h-[320px] overflow-hidden border border-border-strong bg-surface lg:h-auto lg:flex-1" data-testid="factory-canvas">
            {view === '3d' && (
              <CanvasBoundary onError={() => setCrashed(true)}>
                <Factory3D
                  company={company}
                  layout={layout}
                  statuses={statuses}
                  selection={selection}
                  onSelect={setSelection}
                  focusZoneId={focusZoneId}
                  cameraToken={cameraToken}
                  reducedMotion={reducedMotion}
                  theme={theme}
                  layers={layers}
                  routing={routing}
                  overlays={overlays}
                  intro
                />
              </CanvasBoundary>
            )}
            {view === '2d' && (
              <FloorPlan2D
                company={company}
                layout={layout}
                routing={routing}
                statuses={statuses}
                selection={selection}
                onSelect={setSelection}
                theme={theme}
                layers={layers}
                overlays={overlays}
              />
            )}
          </div>
          <Legend view={view ?? '3d'} layers={layers} />
        </div>

        {/* On wide screens this column scrolls on its own, so details and the picture stay in view. */}
        <div className="min-w-0 space-y-4 lg:overflow-y-auto lg:pr-1">
          <div ref={detailsRef} className="scroll-mt-4">
          <Details
            company={company}
            selection={selection}
            statuses={statuses}
            scenarios={available}
            onSelect={setSelection}
            onPlay={play}
          />
          </div>
          <SideList company={company} statuses={statuses} selection={selection} onSelect={selectFromList} scenarios={available} />
        </div>
      </div>

      {playing && <ScenarioOverlay key={`${company.id}-${playing.raw.id}`} item={playing} companyId={company.id} onClose={() => setPlaying(null)} reducedMotion={reducedMotion} />}
    </main>
  );
}
