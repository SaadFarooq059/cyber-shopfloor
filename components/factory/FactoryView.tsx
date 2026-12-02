'use client';

import dynamic from 'next/dynamic';
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useCeRules, useCompany, useCompanyProgress, useContent, useScenarios, type AvailableScenario } from '@/components/providers/ContentProvider';
import { ceBadges, ceView } from '@/lib/ce/status';
import { buildLayout } from '@/lib/factory/layout';
import { assetStatuses } from '@/lib/engine/progress';
import { usePrefersReducedMotion, useResolvedTheme, useWebGL } from '@/lib/client/env';
import { useProgress } from '@/lib/store/progress';
import { computeRoutes } from '@/lib/factory/routing';
import { DEFAULT_LAYERS, loadLayers, saveLayers, type Layers } from '@/lib/factory/layers';
import { assetOverlays, zoneRisks } from '@/lib/factory/overlays';
import { siteExtras } from '@/lib/factory/site';
import { activeIdsAt, buildReplay, type Replay } from '@/lib/fx/replay';
import { snapshotFactory } from '@/lib/client/snapshot';
import { createCameraStore } from '@/lib/client/cameraStore';
import { logView } from '@/lib/client/viewLog';
import { SideList } from './SideList';
import { SearchBox } from './SearchBox';
import { MiniMap } from './MiniMap';
import { GuidedTour, tourSeen } from './GuidedTour';
import { ReplayBar } from './ReplayBar';
import { PALETTE } from './palette';
import type { FactoryCamera } from './Factory3D';
import { LayersPanel } from './LayersPanel';
import { Legend } from './Legend';
import { Details } from './Details';
import { FullScreenButton, FullScreenRoot } from '@/components/ui/FullScreen';
import type { Selection } from './types';

// three.js only loads in the browser and only on this page (SPEC §16).
// Loaded only when needed, to keep the page's first load small.
const ScenarioOverlay = dynamic(() => import('./ScenarioOverlay'), { ssr: false });
const FloorPlan2D = dynamic(() => import('./FloorPlan2D').then((m) => m.FloorPlan2D), { ssr: false, loading: () => <p className="p-4">Loading the floor plan…</p> });
const Factory3D = dynamic(() => import('./Factory3D'), {
  ssr: false,
  loading: () => <p className="p-4">Loading the 3D factory…</p>,
});
// The 3D factory with the effects layer, for incident replay (loaded only when a replay starts).
const FxCanvas = dynamic(() => import('@/components/fx/FxCanvas'), { ssr: false, loading: () => <p className="p-4">Loading the replay…</p> });

class CanvasBoundary extends Component<{ onError: (reason: string) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onError(error instanceof Error ? error.message : String(error));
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
  // 3D stopped working (a lost WebGL context that couldn't be recovered, or the 3D view failed to start). This never
  // changes the person's saved choice of view: "Try 3D again" brings it back.
  const [crashed, setCrashed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const startRetries = useRef(0);
  const fail3d = (reason: string) => {
    setCrashed((was) => {
      if (!was) logView({ kind: 'view', from: '3d', to: '2d', reason: `3D stopped working: ${reason}` });
      return true;
    });
  };
  /** The 3D view threw while starting or drawing (often a context lost mid-start): start it again, twice, before giving up. */
  const boundaryError = (reason: string) => {
    if (startRetries.current < 2) {
      startRetries.current += 1;
      logView({ kind: 'gl', to: 'restart 3D view', reason: `${reason} (retry ${startRetries.current} of 2)` });
      setAttempt((a) => a + 1);
      return;
    }
    fail3d(reason);
  };
  const retry3d = () => {
    logView({ kind: 'view', from: '2d', to: '3d', reason: 'Try 3D again' });
    startRetries.current = 0;
    setCrashed(false);
    setAttempt((a) => a + 1);
  };
  const chooseView = (v: '3d' | '2d') => {
    if (v !== viewPref) logView({ kind: 'view', from: viewPref ?? 'default', to: v, reason: 'chosen by the user' });
    setView(v);
  };
  const [selection, setSelection] = useState<Selection | null>(null);
  const [cameraToken, setCameraToken] = useState(0);
  const [playing, setPlaying] = useState<AvailableScenario | null>(null);
  const [layers, setLayersState] = useState<Layers>(DEFAULT_LAYERS);
  const [riskOn, setRiskOn] = useState(false);
  const [flyBox, setFlyBox] = useState<{ x: number; z: number; w: number; d: number; y: number } | null>(null);
  const [camStore] = useState(createCameraStore);
  const [tour, setTour] = useState(false);
  const [notice, setNotice] = useState('');
  const cameraRef = useRef<FactoryCamera | null>(null);
  const canvasBox = useRef<HTMLDivElement>(null);
  // Incident replay: which scenario, the timeline, where we are on it, and whether it's playing.
  const [replayId, setReplayId] = useState<string | null>(null);
  const [replayT, setReplayT] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const replayClock = useRef(0);
  // First visit: offer the guided tour (after mount, so the server render matches).
  useEffect(() => {
    const id = requestAnimationFrame(() => setTour(!tourSeen()));
    return () => cancelAnimationFrame(id);
  }, []);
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

  // The 3D scene and the 2D plan agree everywhere except the cloud: floating above the building, or in its own area.
  const layout = useMemo(() => buildLayout(company, 'scene'), [company]);
  const plan = useMemo(() => buildLayout(company), [company]);
  const statuses = useMemo(() => assetStatuses(company, scenarios, progress), [company, scenarios, progress]);
  const routing = useMemo(() => computeRoutes(company, plan), [company, plan]);
  const overlays = useMemo(() => assetOverlays(company, progress), [company, progress]);
  // Which Cyber Essentials controls apply to each device, and their status (inspector, 3D badges, CE controls layer).
  const ceRules = useCeRules();
  const ce = useMemo(() => (ceRules ? { view: ceView(company, ceRules.rules, progress, ceRules.questions), rules: ceRules.rules } : undefined), [ceRules, company, progress]);
  const badges = useMemo(() => (ce ? new Map([...ce.view].map(([id, v]) => [id, ceBadges(v)])) : undefined), [ce]);
  const risk = useMemo(() => (riskOn ? zoneRisks(company, statuses, overlays) : undefined), [riskOn, company, statuses, overlays]);
  const extent = useMemo(() => siteExtras(layout).extent, [layout]);
  const finished = useMemo(() => available.filter((a) => progress.awareness[a.raw.id]?.completedAt), [available, progress]);
  const replayItem = finished.find((a) => a.raw.id === replayId) ?? null;
  const replay = useMemo<Replay | null>(
    () => (replayItem ? buildReplay(replayItem.scenario, progress.awareness[replayItem.raw.id]!.actions, { company, layout }) : null),
    [replayItem, progress, company, layout],
  );
  const activeIds = useMemo(() => (replay ? activeIdsAt(replay.scheduled, replayT) : undefined), [replay, replayT]);

  // Replay clock: advances while playing; the slider shows it a few times a second.
  useEffect(() => {
    if (!replay || !replayPlaying) return;
    let last = performance.now();
    let shown = 0;
    let id = 0;
    const tick = (now: number) => {
      replayClock.current = Math.min(replay.total, replayClock.current + (now - last) / 1000);
      last = now;
      if (now - shown > 100 || replayClock.current >= replay.total) {
        shown = now;
        setReplayT(replayClock.current);
      }
      if (replayClock.current >= replay.total) setReplayPlaying(false);
      else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [replay, replayPlaying]);
  const seek = (t: number) => {
    replayClock.current = t;
    setReplayT(t);
  };
  const startReplay = (id: string) => {
    setReplayId(id || null);
    seek(0);
    setReplayPlaying(false);
    const item = finished.find((a) => a.raw.id === id);
    const zone = item && company.zones.find((z) => z.type === item.scenario.zoneType);
    if (zone) select({ kind: 'zone', id: zone.id });
  };
  const layerAvailable = useMemo(
    () => ({
      scope: Object.keys(progress.scope).length > 0,
      findings: company.assets.some((a) => a.findings.length > 0),
      sample: (progress.plus?.sample?.length ?? 0) > 0,
      suppliers: company.suppliers.length > 0,
      ce: !!ceRules,
    }),
    [company, progress, ceRules],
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

  /** Any selection from the picture, the list or the tour: drop the search fly-to so the camera frames the area. */
  const select = (s: Selection | null) => {
    setFlyBox(null);
    setSelection(s);
  };
  /** Search: select it and fly the camera to it (3D), or scroll it into view (2D). */
  const flyTo = (s: Selection) => {
    setSelection(s);
    const spot = (): [number, number, number] | null => {
      if (s.kind === 'asset') return layout.assets.find((a) => a.assetId === s.id)?.position ?? null;
      if (s.kind === 'person') return layout.people.find((p) => p.personId === s.id)?.position ?? null;
      if (s.kind === 'supplier') return layout.suppliers.find((x) => x.supplierId === s.id)?.position ?? null;
      return null;
    };
    const p = spot();
    setFlyBox(p ? { x: p[0] - 3, z: p[2] - 3, w: 6, d: 6, y: p[1] } : null);
    if (view === '2d') {
      const attr = s.kind === 'asset' ? `[data-asset="${s.id}"]` : s.kind === 'zone' ? `[data-zone="${s.id}"]` : null;
      requestAnimationFrame(() => (attr ? canvasBox.current?.querySelector(attr) : null)?.scrollIntoView({ block: 'center', inline: 'center', behavior: reducedMotion ? 'auto' : 'smooth' }));
    }
  };
  const snapshot = async () => {
    const box = canvasBox.current;
    if (!box) return;
    const ok = await snapshotFactory(box, { company: company.name, sky: PALETTE[theme].sky, fileBase: company.id });
    setNotice(ok ? 'Snapshot saved as a PNG in your downloads.' : 'The snapshot couldn’t be made in this browser.');
  };

  const detailsRef = useRef<HTMLDivElement>(null);
  // On narrow screens the details panel sits above the list: bring it into view after a list selection.
  const selectFromList = (s: Selection) => {
    select(s);
    if (window.matchMedia?.('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }));
    }
  };

  const play = (item: AvailableScenario) => {
    const zone = company.zones.find((z) => z.type === item.scenario.zoneType);
    if (zone) select({ kind: 'zone', id: zone.id });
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
              onClick={() => chooseView('3d')}
            >
              3D view
            </button>
            <button
              type="button"
              className={`min-h-10 border-l border-border-strong px-3 text-sm font-semibold ${view === '2d' ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2'}`}
              aria-pressed={view === '2d'}
              onClick={() => chooseView('2d')}
            >
              Floor plan (2D)
            </button>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              select(null);
              setCameraToken((t) => t + 1);
            }}
          >
            Show whole site
          </button>
        </div>
      </div>

      {/* Full screen: the picture fills the screen; tools, layers, inspector and list stay in a panel over it. */}
      <FullScreenRoot label={`${company.name} factory`} bar={false}>
      {/* Tools: search and fly, risk overlay, incident replay, snapshot, tour */}
      <div className="mt-3 flex flex-wrap items-center gap-2" role="toolbar" aria-label="Factory tools">
        <FullScreenButton />
        <SearchBox company={company} onPick={flyTo} />
        <button type="button" className={`btn btn-sm ${riskOn ? 'btn-primary' : ''}`} aria-pressed={riskOn} onClick={() => setRiskOn((r) => !r)}>
          Risk overlay
        </button>
        {finished.length > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="font-semibold">Replay</span>
            <select className="field min-h-10 w-auto py-1" value={replayId ?? ''} onChange={(e) => startReplay(e.target.value)} aria-label="Replay a finished incident">
              <option value="">Choose an incident…</option>
              {finished.map((a) => (
                <option key={a.raw.id} value={a.raw.id}>
                  {a.raw.id}: {a.scenario.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" className="btn btn-sm" onClick={() => void snapshot()}>
          Save snapshot (PNG)
        </button>
        {!tour && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTour(true)}>
            Take the tour
          </button>
        )}
      </div>
      <p className={notice ? 'mt-1 text-sm text-muted' : 'sr-only'} role="status">
        {notice}
      </p>
      <p className="mt-2 text-sm text-muted" role="status">
        {webgl === false
          ? '3D isn’t available in this browser, so the floor plan is shown.'
          : crashed
            ? ''
            : view === '3d'
              ? 'Drag to turn the view, scroll or pinch to zoom (or focus the picture and use the arrow keys, + and −, and W A S D), and select anything for details.'
              : ''}
      </p>

      {crashed && webgl !== false && (
        <div className="mt-2 flex flex-wrap items-center gap-3 border border-border-strong bg-surface-2 px-3 py-2 text-sm" role="alert" data-testid="gl-failed">
          <span>3D stopped working on this device. Showing the floor plan.</span>
          <button type="button" className="btn btn-sm" onClick={retry3d}>
            Try 3D again
          </button>
        </div>
      )}

      <div className="mt-3">
        <LayersPanel layers={layers} onChange={setLayers} available={layerAvailable} />
      </div>

      <div className="mt-3 grid gap-4 lg:h-[calc(100vh-7rem)] lg:min-h-[480px] lg:grid-cols-[minmax(0,1fr)_24rem]" data-fs-stack="">
        <div className="flex min-w-0 flex-col">
          <div ref={canvasBox} className="relative h-[52vh] min-h-[320px] overflow-hidden border border-border-strong bg-surface lg:h-auto lg:flex-1" data-testid="factory-canvas" data-fs-scene="">
            {view === '3d' && (
              <CanvasBoundary key={attempt} onError={boundaryError}>
                {replay ? (
                  <FxCanvas
                    company={company}
                    layout={layout}
                    statuses={statuses}
                    selection={selection}
                    onSelect={select}
                    focusZoneId={focusZoneId}
                    cameraToken={cameraToken}
                    reducedMotion={reducedMotion}
                    theme={theme}
                    layers={layers}
                    routing={routing}
                    overlays={overlays}
                    ceBadges={badges}
                    risk={risk}
                    cameraRef={cameraRef}
                    onCamera={camStore.set}
                    onGlFailed={fail3d}
                    life={false}
                    scheduled={replay.scheduled}
                    scale={1}
                    clock={() => replayClock.current}
                    clockTick={replayT}
                  />
                ) : (
                  <Factory3D
                    company={company}
                    layout={layout}
                    statuses={statuses}
                    selection={selection}
                    onSelect={select}
                    focusZoneId={focusZoneId}
                    focusBox={flyBox}
                    cameraToken={cameraToken}
                    reducedMotion={reducedMotion}
                    theme={theme}
                    layers={layers}
                    routing={routing}
                    overlays={overlays}
                    ceBadges={badges}
                    risk={risk}
                    cameraRef={cameraRef}
                    onCamera={camStore.set}
                    onGlFailed={fail3d}
                    intro
                  />
                )}
              </CanvasBoundary>
            )}
            {view === '3d' && <MiniMap layout={layout} extent={extent} store={camStore} onMove={(x, z) => cameraRef.current?.moveTarget(x, z)} />}
            {tour && (
              <GuidedTour
                company={company}
                onStep={(sel) => {
                  select(sel);
                  if (!sel) setCameraToken((t) => t + 1);
                }}
                onClose={() => setTour(false)}
              />
            )}
            {view === '2d' && (
              <FloorPlan2D
                company={company}
                layout={plan}
                routing={routing}
                statuses={statuses}
                selection={selection}
                onSelect={select}
                theme={theme}
                layers={layers}
                overlays={overlays}
                ceBadges={badges}
                risk={risk}
                activeIds={activeIds}
              />
            )}
          </div>
          {replay && replayItem && (
            <ReplayBar
              title={`${replayItem.raw.id}: ${replayItem.scenario.title}`}
              t={replayT}
              total={replay.total}
              playing={replayPlaying}
              events={replay.events}
              onPlay={(p) => {
                if (p && replayClock.current >= replay.total - 0.05) seek(0);
                setReplayPlaying(p);
              }}
              onSeek={(t) => {
                setReplayPlaying(false);
                seek(t);
              }}
              onClose={() => {
                setReplayId(null);
                setReplayPlaying(false);
              }}
            />
          )}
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
            onSelect={select}
            onPlay={play}
            layout={layout}
            routing={routing}
            overlays={overlays}
            progress={progress}
            ce={ce}
          />
          </div>
          <SideList company={company} statuses={statuses} selection={selection} onSelect={selectFromList} scenarios={available} />
        </div>
      </div>

      </FullScreenRoot>

      {playing && <ScenarioOverlay key={`${company.id}-${playing.raw.id}`} item={playing} companyId={company.id} onClose={() => setPlaying(null)} reducedMotion={reducedMotion} />}
    </main>
  );
}
