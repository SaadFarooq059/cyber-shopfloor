'use client';

/**
 * A view of the factory that plays effects (Modules A, B and C). The 3D view and the effects layer load lazily
 * together; before that, or without WebGL, the SVG still is shown. Whatever the view, every effect is also
 * written in the log under the picture and announced to screen readers as it happens.
 */
import dynamic from 'next/dynamic';
import { Component, memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Company } from '@/lib/schema/company';
import type { AssetStatus } from '@/lib/engine/progress';
import type { FactoryLayout } from '@/lib/factory/layout';
import { focusAt, machineAt, sceneAt, type Cue } from '@/lib/fx/engine';
import { useFxTimeline } from '@/lib/fx/useFxTimeline';
import { usePrefersReducedMotion, useResolvedTheme, useWebGL } from '@/lib/client/env';
import { IsoFactory } from '@/components/factory/IsoFactory';
import { setFxBusy } from '@/lib/client/fxBusy';
import { useFullScreenControl } from '@/components/ui/FullScreen';
import type { Selection } from '@/components/factory/types';

// Memoised: the log under the picture changes often, and the 3D scene must not re-render with it.
const FxCanvas = memo(dynamic(() => import('./FxCanvas'), { ssr: false }));
const NOOP = () => undefined;

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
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

const NO_STATUS = new Map<string, AssetStatus>();

export function FxStage({
  company,
  layout,
  cues,
  statuses = NO_STATUS,
  highlight,
  assessorAt,
  focusZoneId = null,
  presenter = false,
  onBusy,
  className = 'relative h-64',
  label,
  logTitle = 'What just happened',
  children,
  followCamera = true,
  logLines = 3,
  onLatest,
  id,
  interactiveInFullScreen = false,
  selectedAsset = null,
  onSelectAsset,
}: {
  company: Company;
  layout: FactoryLayout;
  cues: Cue[];
  statuses?: Map<string, AssetStatus>;
  highlight?: Map<string, string>;
  assessorAt?: string | null;
  focusZoneId?: string | null;
  /** Trainer mode: effects slower and bigger, and `onBusy` reports while one is playing. */
  presenter?: boolean;
  onBusy?: (busy: boolean) => void;
  /** Size and position of the picture box. */
  className?: string;
  /** Accessible name of the picture. */
  label: string;
  logTitle?: string;
  /** Extra 3D content (e.g. the scope boundary). */
  children?: ReactNode;
  /** Frame the camera on whatever the latest effect involves. */
  followCamera?: boolean;
  /** How many log lines to show under the picture. */
  logLines?: number;
  /** Reports the latest effect text (e.g. to repeat it next to the choices on phones). */
  onLatest?: (text: string) => void;
  id?: string;
  /**
   * In full screen the picture becomes a 3D view you can use, as on the factory page: drag to turn, wheel or pinch to
   * zoom, arrow keys, and click a device to select it. (On the page it stays a still picture, so the wheel scrolls
   * the page.)
   */
  interactiveInFullScreen?: boolean;
  selectedAsset?: string | null;
  onSelectAsset?: (assetId: string | null) => void;
}) {
  const fs = useFullScreenControl();
  const interactive = interactiveInFullScreen && !!fs?.mode;
  const selection = useMemo<Selection | null>(() => (interactive && selectedAsset ? { kind: 'asset', id: selectedAsset } : null), [interactive, selectedAsset]);
  const onSelect = useCallback((s: Selection | null) => onSelectAsset?.(s?.kind === 'asset' ? s.id : null), [onSelectAsset]);
  const webgl = useWebGL();
  const theme = useResolvedTheme() ?? 'light';
  const reducedMotion = usePrefersReducedMotion();
  const timeline = useFxTimeline(cues, { speed: presenter ? 1.35 : 1, instant: reducedMotion });
  const { scheduled, log, live, busy } = timeline;
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onBusy?.(busy);
    // Trainer mode: the presenter's → waits while an effect plays (Module A and Module C alike).
    if (presenter) setFxBusy(busy);
  }, [busy, onBusy, presenter]);
  useEffect(() => () => onBusy?.(false), [onBusy]);
  useEffect(() => () => setFxBusy(false), []);
  const latestText = log[log.length - 1]?.text ?? '';
  useEffect(() => {
    onLatest?.(latestText);
  }, [latestText, onLatest]);

  // Load three.js once the page is idle, so the text of the page comes first.
  useEffect(() => {
    if (!webgl) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const go = () => setReady(true);
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(go, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(go, 400);
    return () => window.clearTimeout(t);
  }, [webgl]);

  // Recomputed whenever something is announced: the camera follows the effect, isolated devices drop off the network.
  const lastLog = log[log.length - 1]?.id ?? 0;
  const [view, setView] = useState<{ focus: ReturnType<typeof focusAt>; isolated: Set<string> }>({ focus: null, isolated: new Set() });
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const t = performance.now() / 1000 + 0.05;
      const sc = sceneAt(scheduled, t);
      const focus = followCamera ? focusAt(scheduled, t) : null;
      const isolated = new Set([...sc.isolated].filter(([, p]) => p >= 0.5).map(([k]) => k));
      // Keep the same objects when nothing changed, so the scene doesn't re-render.
      setView((v) => {
        const sameFocus = JSON.stringify(v.focus) === JSON.stringify(focus);
        const sameIso = v.isolated.size === isolated.size && [...isolated].every((k) => v.isolated.has(k));
        return sameFocus && sameIso ? v : { focus: sameFocus ? v.focus : focus, isolated: sameIso ? v.isolated : isolated };
      });
    });
    return () => cancelAnimationFrame(id);
  }, [scheduled, lastLog, followCamera]);
  const machines = useMemo(() => (id: string, t: number) => machineAt(scheduled, id, t), [scheduled]);

  const live3d = webgl && ready && !failed;
  return (
    <figure className="m-0 scroll-mt-16" id={id}>
      <div role={interactive ? 'group' : 'img'} aria-label={label} className={`overflow-hidden bg-[var(--bg)] ${className}`} data-testid="fx-stage" data-busy={busy ? '1' : '0'} data-interactive={interactive ? '1' : undefined}>
        {!live3d && (
          <div aria-hidden="true" className="absolute inset-0">
            <IsoFactory company={company} statuses={statuses} theme={theme} className="h-full w-full p-3" />
          </div>
        )}
        {live3d && (
          <Boundary onError={() => setFailed(true)}>
            <FxCanvas
              company={company}
              layout={layout}
              statuses={statuses}
              selection={selection}
              onSelect={interactive ? onSelect : NOOP}
              focusZoneId={focusZoneId}
              focusBox={view.focus}
              cameraToken={0}
              reducedMotion={reducedMotion}
              theme={theme}
              highlight={highlight}
              assessorAt={assessorAt}
              interactive={interactive}
              life={false}
              machineAt={machines}
              isolated={view.isolated}
              scheduled={scheduled}
              scale={presenter ? 1.4 : 1}
            >
              {children}
            </FxCanvas>
          </Boundary>
        )}
      </div>
      <figcaption className="border border-t-0 border-border bg-surface px-3 py-2">
        <span className="eyebrow">{logTitle}</span>
        {log.length ? (
          <ol className={`mt-1 space-y-0.5 ${presenter ? 'text-lg' : 'text-sm'}`} data-testid="fx-log">
            {log.slice(-logLines).map((e, i, all) => (
              <li key={e.id} className={i === all.length - 1 ? 'font-semibold' : 'text-muted'}>
                {e.text}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-sm text-muted">Nothing yet.</p>
        )}
      </figcaption>
      <p className="sr-only" aria-live="polite" data-testid="fx-live">
        {live}
      </p>
    </figure>
  );
}
