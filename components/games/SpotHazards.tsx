'use client';

/**
 * Spot the hazards: one of the company's own areas in 3D with security problems to find, like a health and safety
 * hazard walk. Click or tap something in the picture, or pick it from the list of places to inspect (keyboard and
 * screen readers), then decide: a security problem, or fine? Some things are fine.
 */
import dynamic from 'next/dynamic';
import { Component, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useCompany } from '@/components/providers/ContentProvider';
import { buildLayout } from '@/lib/factory/layout';
import { placeSpots, sceneBox } from '@/lib/games/spot';
import { isCorrect, spotScene } from '@/lib/games/engine';
import type { SpotGame } from '@/lib/schema/games';
import { usePrefersReducedMotion, useResolvedTheme, useWebGL } from '@/lib/client/env';
import { RefChip } from '@/components/ui/RefChip';
import { useGameKeys, type KindProps } from './shared';

const HazardScene = dynamic(() => import('./HazardScene'), { ssr: false, loading: () => <p className="p-4">Loading the 3D picture…</p> });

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

export default function SpotHazards({ game: g, answers, answer, trainer, onDone, scene: zoneType }: KindProps) {
  const game = g as SpotGame;
  const company = useCompany();
  const scene = spotScene(game, zoneType);
  const layout = useMemo(() => buildLayout(company, 'scene'), [company]);
  const placed = useMemo(() => placeSpots(scene, company, layout), [scene, company, layout]);
  const box = useMemo(() => (placed.rect ? sceneBox(placed.rect, placed.spots) : null), [placed]);
  const webgl = useWebGL();
  const theme = useResolvedTheme();
  const reduced = usePrefersReducedMotion();
  const [gl, setGl] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [said, setSaid] = useState('');
  const panel = useRef<HTMLHeadingElement>(null);
  const uid = useId();
  const zoneName = company.zones.find((z) => z.type === scene.zoneType)?.name ?? scene.zoneType;

  const spot = scene.spots.find((s) => s.id === selected);
  const chosen = spot ? answers[spot.id] : undefined;
  const shown = (id: string) => answers[id] !== undefined && (!trainer || revealed.has(id));
  const hazards = scene.spots.filter((s) => s.hazard).length;
  const judgedCount = scene.spots.filter((s) => answers[s.id] !== undefined).length;

  // Markers in the picture once an answer is shown: ✓ problem found, or "fine".
  const judged = useMemo(() => {
    const m = new Map<string, string>();
    scene.spots.forEach((s) => {
      if (!shown(s.id)) return;
      const ok = isCorrect(game, s.id, answers[s.id]);
      m.set(s.id, `${ok ? '✓' : '✗'} ${answers[s.id] === 'problem' ? 'Problem' : 'Fine'}`);
    });
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, revealed, scene, trainer]);

  const pick = (id: string) => {
    setSelected(id);
    const s = scene.spots.find((x) => x.id === id);
    setSaid(s ? `Inspecting: ${s.label}. ${s.seen}` : '');
    requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
  };
  const choose = (value: string) => {
    if (!spot || chosen !== undefined) return;
    answer(spot.id, value);
    const ok = isCorrect(game, spot.id, value);
    setSaid(trainer ? 'Answer recorded. Press R to reveal.' : ok ? (spot.hazard ? 'Right: a security problem.' : 'Right: this is fine.') : spot.hazard ? 'Not quite: this is a security problem.' : 'Not quite: this one is fine.');
  };
  const reveal = () => {
    if (!spot || chosen === undefined || revealed.has(spot.id)) return;
    setRevealed((r) => new Set(r).add(spot.id));
    setSaid(isCorrect(game, spot.id, chosen) ? 'Right.' : spot.hazard ? 'Not quite: this is a security problem.' : 'Not quite: this one is fine.');
  };
  useGameKeys({ choose: (n) => game.options.find((o) => o.key === String(n)) && choose(game.options.find((o) => o.key === String(n))!.id), reveal: trainer ? reveal : undefined });

  useEffect(() => () => void (document.body.style.cursor = ''), []);
  const canvas = webgl === true && gl;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" data-testid="spot-game">
      <div className="min-w-0">
        <p className="text-lg">
          {scene.intro} <span className="font-semibold">{hazards} security problems to find</span>, and some things that are fine.
        </p>
        <div className="relative mt-2 h-[52vh] min-h-[320px] overflow-hidden border-2 border-fg bg-surface" data-fs-scene="" data-testid="spot-canvas">
          {canvas ? (
            <Boundary onError={() => setGl(false)}>
              <HazardScene
                company={company}
                layout={layout}
                zoneId={placed.zoneId}
                box={box}
                spots={placed.spots}
                selected={selected}
                judged={judged}
                onPick={pick}
                theme={theme ?? 'light'}
                reducedMotion={reduced}
                onGlFailed={() => setGl(false)}
              />
            </Boundary>
          ) : (
            <p className="p-4">
              {webgl === null ? 'Loading…' : `The 3D picture isn't available on this device. Inspect each place in ${zoneName} from the list instead.`}
            </p>
          )}
        </div>
        <p className="mt-1 text-sm text-muted">Click or tap anything to inspect it. Drag to turn the view; scroll or pinch to zoom. Or use the list.</p>
      </div>

      <div className="min-w-0 space-y-4">
        <section aria-labelledby={`${uid}-insp`} className="border-2 border-fg bg-surface p-3" data-testid="spot-inspect">
          <h2 id={`${uid}-insp`} ref={panel} tabIndex={-1} className="h3 outline-none">
            {spot ? spot.label : 'Pick something to inspect'}
          </h2>
          {spot ? (
            <>
              <p className="mt-1 text-lg">{spot.seen}</p>
              <div role="group" aria-label={trainer ? "The room's answer" : 'Your answer'} className="mt-3 grid gap-2 sm:grid-cols-2">
                {game.options.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`choice flex min-h-12 items-center gap-2 border-2 p-2 text-left font-bold ${chosen === o.id ? 'border-fg bg-brand text-brand-fg' : 'border-border-strong hover:border-fg'}`}
                    aria-pressed={chosen === o.id}
                    aria-disabled={chosen !== undefined && chosen !== o.id}
                    onClick={() => choose(o.id)}
                    aria-keyshortcuts={o.key}
                  >
                    <kbd className="kbd">{o.key}</kbd>
                    {o.label}
                  </button>
                ))}
              </div>
              {trainer && chosen !== undefined && !revealed.has(spot.id) && (
                <button type="button" className="btn btn-primary mt-3 w-full" onClick={reveal}>
                  Reveal the answer (R)
                </button>
              )}
              {shown(spot.id) && (
                <div className="mt-3 border-l-8 border-fg p-2" data-testid="game-feedback" data-verdict={isCorrect(game, spot.id, chosen) ? 'right' : 'wrong'}>
                  <p className="font-bold">
                    <span aria-hidden="true">{isCorrect(game, spot.id, chosen) ? '✓ ' : '✗ '}</span>
                    {isCorrect(game, spot.id, chosen) ? 'Right' : 'Not quite'}: {spot.hazard ? 'a security problem' : 'this is fine'}.
                  </p>
                  <p className="mt-1">{spot.explanation}</p>
                  <p className="mt-1">{spot.ref === 'beyond' ? <span className="chip">Beyond the handout</span> : <RefChip id={spot.ref} compact />}</p>
                </div>
              )}
            </>
          ) : (
            <p className="mt-1 text-muted">Choose a place in the picture or the list below.</p>
          )}
          <p className="sr-only" role="status" aria-live="polite">
            {said}
          </p>
        </section>

        <section aria-labelledby={`${uid}-list`}>
          <h2 id={`${uid}-list`} className="eyebrow">
            Places to inspect in {zoneName} ({judgedCount} of {scene.spots.length} done)
          </h2>
          <ul className="mt-2 grid gap-1" data-testid="spot-list">
            {scene.spots.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`choice flex min-h-11 w-full items-center justify-between gap-2 border px-2 py-1.5 text-left ${selected === s.id ? 'border-fg bg-surface-2 font-semibold' : 'border-border hover:border-fg'}`}
                  aria-current={selected === s.id ? 'true' : undefined}
                  onClick={() => pick(s.id)}
                >
                  <span>{s.label}</span>
                  <span className="mono text-xs uppercase">{answers[s.id] === undefined ? '' : shown(s.id) ? judged.get(s.id) : 'answered'}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <button type="button" className="btn btn-primary w-full" onClick={onDone}>
          {judgedCount === scene.spots.length ? 'See results (→)' : 'Finish the walk'}
        </button>
      </div>
    </div>
  );
}
