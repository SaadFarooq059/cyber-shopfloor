'use client';

import dynamic from 'next/dynamic';
import { Component, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Company } from '@/lib/schema/company';
import type { AssetStatus } from '@/lib/engine/progress';
import { buildLayout } from '@/lib/factory/layout';
import { usePrefersReducedMotion, useResolvedTheme, useWebGL } from '@/lib/client/env';
import { IsoFactory } from './IsoFactory';

// three.js loads after the page is idle, so the first paint is the light SVG still.
const Factory3D = dynamic(() => import('./Factory3D'), { ssr: false });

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

/**
 * The factory as a picture: the SVG still first (no three.js), then the live 3D view once the browser is idle.
 * Non-interactive: the landing page links to /company for exploring. Falls back to the still without WebGL.
 */
export function FactoryHero({
  company,
  statuses,
  highlight,
  assessorAt,
  autoTour,
  /** Must position the box (e.g. 'absolute inset-0' or 'relative h-96'). */
  className = 'relative h-96',
}: {
  company: Company;
  statuses: Map<string, AssetStatus>;
  highlight?: Map<string, string>;
  assessorAt?: string | null;
  /** Circle the camera when idle (undefined = the Motion setting). */
  autoTour?: boolean;
  className?: string;
}) {
  const webgl = useWebGL();
  const theme = useResolvedTheme() ?? 'light';
  const reducedMotion = usePrefersReducedMotion();
  const layout = useMemo(() => buildLayout(company, 'scene'), [company]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!webgl) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const go = () => setReady(true);
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(go, { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(go, 600);
    return () => window.clearTimeout(t);
  }, [webgl]);

  const live = webgl && ready && !failed;
  return (
    <div
      role="img"
      aria-label={`The ${company.name} site: ${company.zones.map((z) => z.name).join(', ')}.`}
      className={`overflow-hidden bg-[var(--bg)] ${className}`}
      data-testid="factory-hero"
      data-live={live ? '1' : '0'}
    >
      {!live && (
        <div aria-hidden="true" className="absolute inset-0">
          <IsoFactory company={company} statuses={statuses} theme={theme} className="h-full w-full p-4" />
        </div>
      )}
      {live && (
        <Boundary onError={() => setFailed(true)}>
          <Factory3D
            company={company}
            layout={layout}
            statuses={statuses}
            selection={null}
            onSelect={() => undefined}
            focusZoneId={null}
            cameraToken={0}
            reducedMotion={reducedMotion}
            theme={theme}
            highlight={highlight}
            assessorAt={assessorAt}
            autoTour={autoTour}
            interactive={false}
          />
        </Boundary>
      )}
    </div>
  );
}
