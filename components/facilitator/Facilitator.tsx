'use client';

import { Pill } from '@/components/ui/Pill';
import { TRACK_LABELS } from '@/components/scenario/labels';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { useCompany, useContent, useScenarios, type AvailableScenario } from '@/components/providers/ContentProvider';
import type { Votes } from '@/components/scenario/useScenarioRun';
import { VERDICT_LABELS } from '@/components/scenario/labels';
import { useProgress } from '@/lib/store/progress';
import type { DecisionRecord } from '@/lib/engine/run';
import { SHORTCUT_HELP } from './shortcuts';
import { PageHeader } from '@/components/ui/PageHeader';
import { FactoryHero } from '@/components/factory/FactoryHero';
import { setMotion, useMotionSettings } from '@/lib/client/motion';
import { usePrefersReducedMotion } from '@/lib/client/env';
import { usePlayableGames } from '@/components/games/usePlayableGames';
import type { Game } from '@/lib/schema/games';

export type LogEntry = { scenarioId: string; title: string; decisions: DecisionRecord[]; votes: Votes; seconds: number };

/** A playlist entry: a Module A scenario, or a Module C step (C1–C3). */
export type PlaylistItem =
  | { kind: 'scenario'; id: string; item: AvailableScenario }
  | { kind: 'plus'; id: 'C1' | 'C2' | 'C3'; title: string; minutes: number }
  | { kind: 'game'; id: string; game: Game };

/** Module C steps that can go in a playlist (only for company models with Plus data). */
export const PLUS_STEPS = [
  { id: 'C1', title: 'Cyber Essentials Plus: before the assessor arrives', minutes: 5 },
  { id: 'C2', title: 'Cyber Essentials Plus: assessment day', minutes: 10 },
  { id: 'C3', title: 'Cyber Essentials Plus: fix and retest', minutes: 5 },
] as const;

// The presenter (and the scenario player inside it) loads only when a session starts.
const Presenter = dynamic(() => import('./Presenter'), { ssr: false, loading: () => <p className="p-6">Starting the session…</p> });

/** Facilitator mode (SPEC §10): pick a playlist, then present it with large type and keyboard shortcuts. */
export function Facilitator() {
  const company = useCompany();
  const { available } = useScenarios();
  const { site } = useContent();
  const savedPlaylist = useProgress((s) => s.playlist);
  const setPlaylist = useProgress((s) => s.setPlaylist);
  const hydrated = useProgress((s) => s.hydrated);
  const [phase, setPhase] = useState<'setup' | 'running' | 'summary'>('setup');
  const [log, setLog] = useState<LogEntry[]>([]);

  const scenarioIds = available.map((a) => a.raw.id);
  const plusSteps = company.plus ? PLUS_STEPS : [];
  const games = usePlayableGames();
  const ids = [...scenarioIds, ...plusSteps.map((p) => p.id as string), ...games.map((g) => g.id)];
  // Preset playlists (content/site.json), each limited to what this company can play.
  const presets = site.playlists.map((p) => ({ ...p, ids: p.scenarioIds === 'all' ? scenarioIds : p.scenarioIds.filter((id) => scenarioIds.includes(id)) }));
  const presetMinutes = (list: string[]) => list.reduce((t, id) => t + (available.find((a) => a.raw.id === id)?.scenario.estimatedMinutes ?? 0), 0);
  const fallback = presets.find((p) => p.id === site.defaultPlaylist)?.ids ?? scenarioIds;
  // Saved playlist, minus anything this company can't play; default: the core session.
  const playlist = (savedPlaylist.length ? savedPlaylist : fallback).filter((id) => ids.includes(id));
  const items: PlaylistItem[] = playlist.map((id) => {
    const game = games.find((g) => g.id === id);
    if (game) return { kind: 'game', id, game };
    const step = plusSteps.find((p) => p.id === id);
    if (step) return { kind: 'plus', id: step.id, title: step.title, minutes: step.minutes };
    return { kind: 'scenario', id, item: available.find((a) => a.raw.id === id) as AvailableScenario };
  });
  const titleOf = (it: PlaylistItem) => (it.kind === 'plus' ? it.title : it.kind === 'game' ? `Game: ${it.game.title}` : it.item.scenario.title);
  const minutesOf = (it: PlaylistItem) => (it.kind === 'plus' ? it.minutes : it.kind === 'game' ? it.game.minutes : it.item.scenario.estimatedMinutes);

  if (phase === 'running' && items.length) {
    return (
      <Presenter
        key={company.id}
        items={items}
        companyId={company.id}
        onExit={(entries) => {
          setLog(entries);
          setPhase(entries.length ? 'summary' : 'setup');
        }}
      />
    );
  }

  if (phase === 'summary') return <Summary log={log} onBack={() => setPhase('setup')} />;

  const move = (i: number, d: -1 | 1) => {
    const next = [...playlist];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j] as string, next[i] as string];
    setPlaylist(next);
  };
  const toggle = (id: string) => setPlaylist(playlist.includes(id) ? playlist.filter((x) => x !== id) : [...playlist, id]);

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader eyebrow="For trainers" title="Facilitator mode">
        <p className="text-fg">
          Pick the incidents for this session and put them in order. On the projector the text is large, and you can run the whole session from the
          keyboard. Results are saved for {company.name} in this browser.
        </p>
      </PageHeader>

      <section aria-labelledby="presets" className="mt-6">
        <h2 id="presets" className="eyebrow">
          Start from a preset
        </h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {presets.map((p) => {
            const on = p.ids.length > 0 && p.ids.length === playlist.length && p.ids.every((id, i) => playlist[i] === id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`choice h-full w-full border p-3 text-left ${on ? 'border-primary-border bg-primary text-primary-fg' : 'border-border-strong bg-surface hover:bg-surface-2'}`}
                  aria-pressed={on}
                  disabled={!p.ids.length}
                  onClick={() => setPlaylist(p.ids)}
                >
                  <span className="block font-semibold">{p.title}</span>
                  <span className="mono block text-xs uppercase">
                    {p.ids.length} {p.ids.length === 1 ? 'incident' : 'incidents'} · ~{presetMinutes(p.ids)} min
                  </span>
                  <span className={`mt-1 block text-sm ${on ? '' : 'text-muted'}`}>{p.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section aria-labelledby="pick" className="border border-border bg-surface">
          <h2 id="pick" className="eyebrow panel-h">
            01 · Incidents
          </h2>
          <ul className="space-y-1 p-2">
            {available.map(({ raw, scenario }) => (
              <li key={raw.id}>
                <label className="choice flex cursor-pointer items-start gap-2 p-1.5 hover:bg-surface-2">
                  <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]" checked={playlist.includes(raw.id)} onChange={() => toggle(raw.id)} />
                  <span>
                    <strong className="mono">{scenario.id}</strong> {scenario.title}
                    <span className="mono block text-xs uppercase text-muted">
                      ~{scenario.estimatedMinutes} min · {TRACK_LABELS[scenario.track].title}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {games.length > 0 && (
            <>
              <h3 className="eyebrow panel-h border-t">Awareness games</h3>
              <ul className="space-y-1 p-2" data-testid="playlist-games">
                {games.map((g) => (
                  <li key={g.id}>
                    <label className="choice flex cursor-pointer items-start gap-2 p-1.5 hover:bg-surface-2">
                      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]" checked={playlist.includes(g.id)} onChange={() => toggle(g.id)} />
                      <span>
                        <strong className="mono">{g.id}</strong> {g.title}
                        <span className="mono block text-xs uppercase text-muted">~{g.minutes} min · game</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
          {plusSteps.length > 0 && (
            <>
              <h3 className="eyebrow panel-h border-t">Module C · Cyber Essentials Plus</h3>
              <ul className="space-y-1 p-2">
                {plusSteps.map((st) => (
                  <li key={st.id}>
                    <label className="choice flex cursor-pointer items-start gap-2 p-1.5 hover:bg-surface-2">
                      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]" checked={playlist.includes(st.id)} onChange={() => toggle(st.id)} />
                      <span>
                        <strong className="mono">{st.id}</strong> {st.title.replace('Cyber Essentials Plus: ', '')}
                        <span className="mono block text-xs uppercase text-muted">~{st.minutes} min · best after Module B</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section aria-labelledby="order" className="border border-border-strong bg-surface">
          <h2 id="order" className="eyebrow panel-h">
            <span>02 · Playlist ({items.length})</span>
          </h2>
          <div className="p-3">
          {items.length === 0 ? (
            <p>Tick at least one incident.</p>
          ) : (
            <ol className="border-t border-border">
              {items.map((it, i) => (
                <li key={it.id} className="flex flex-wrap items-center gap-2 border-b border-border py-2">
                  <span className="min-w-0 flex-1">
                    <span className="mono mr-2 text-muted">{String(i + 1).padStart(2, '0')}</span>
                    <strong className="mono">{it.id}</strong> {titleOf(it)}
                  </span>
                  <button type="button" className="btn btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${it.id} up`}>
                    Up
                  </button>
                  <button type="button" className="btn btn-sm" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${it.id} down`}>
                    Down
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="mono mt-3 text-sm uppercase">
            Estimated time: ~{items.reduce((t, it) => t + minutesOf(it), 0)} min
          </p>
          <button type="button" className="btn btn-primary btn-lg mt-3 w-full" disabled={!items.length || !hydrated} onClick={() => setPhase('running')}>
            Start session
          </button>
          </div>
        </section>
      </div>

      <WaitingScreen />

      <section aria-labelledby="keys" className="mt-8">
        <h2 id="keys" className="h2">
          Keys during a session
        </h2>
        <ShortcutTable />
      </section>
    </main>
  );
}

const NO_STATUSES = new Map();

/** Before a workshop starts: the factory on the projector, optionally circling slowly until someone touches it. */
function WaitingScreen() {
  const company = useCompany();
  const { settings } = useMotionSettings();
  const reduced = usePrefersReducedMotion();
  return (
    <section aria-labelledby="waiting" className="mt-8 border border-border bg-surface">
      <h2 id="waiting" className="eyebrow panel-h">
        03 · Waiting screen
      </h2>
      <div className="grid gap-4 p-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <FactoryHero company={company} statuses={NO_STATUSES} className="relative h-72 border border-border lg:h-96" />
        <div>
          <p>Leave this on the projector while people arrive. With auto-tour on, the camera slowly circles the factory after a few seconds without input, and stops as soon as someone moves the mouse or presses a key.</p>
          <label className={`mt-3 flex items-start gap-2.5 ${reduced ? 'opacity-70' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--primary)]"
              checked={settings.tour && !reduced}
              disabled={reduced}
              onChange={(e) => setMotion({ tour: e.target.checked })}
            />
            <span>
              <span className="font-semibold">Auto-tour when idle</span>
              <span className="block text-sm text-muted">{reduced ? 'Off while reduced motion is on.' : 'Also in the Motion menu at the top of every page.'}</span>
            </span>
          </label>
        </div>
      </div>
    </section>
  );
}

function ShortcutTable() {
  return (
    <table className="table mt-2 max-w-2xl">
      <thead>
        <tr>
          <th scope="col">Key</th>
          <th scope="col">What it does</th>
        </tr>
      </thead>
      <tbody>
        {SHORTCUT_HELP.map((s) => (
          <tr key={s.keys}>
            <td>
              <kbd className="kbd">{s.keys}</kbd>
            </td>
            <td>{s.action}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function formatTime(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function Summary({ log, onBack }: { log: LogEntry[]; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <main id="main" className="presenter mx-auto max-w-5xl px-4 py-8">
      <h1 ref={heading} tabIndex={-1} className="h1">
        Session summary
      </h1>
      <ol className="mt-4 space-y-4">
        {log.map((e) => (
          <li key={e.scenarioId} className="border border-border bg-surface p-4">
            <h2 className="h2">
              {e.scenarioId} {e.title}
            </h2>
            <p className="mono text-sm">Time: {formatTime(e.seconds)}</p>
            <ul className="mt-2 space-y-2">
              {e.decisions.length === 0 && <p className="mt-2 text-sm text-muted">{/^G\d$/.test(e.scenarioId) ? 'Awareness game: the full results are in the debrief.' : 'Module C step: results are in the debrief.'}</p>}
            {e.decisions.map((d) => {
                const votes = e.votes[d.stepId];
                const total = votes ? Object.values(votes).reduce((a, b) => a + b, 0) : 0;
                return (
                  <li key={d.stepId}>
                    <p className="text-sm text-muted">{d.prompt}</p>
                    <p>
                      Group chose: <strong>{d.label}</strong>{' '}
                      <Pill tone={d.verdict === 'best' ? 'ok' : d.verdict === 'acceptable' ? 'warn' : 'bad'}>{VERDICT_LABELS[d.verdict].text}</Pill>
                    </p>
                    {total > 0 && <p className="text-sm">Votes recorded: {total} ({votes?.[d.choiceId] ?? 0} for the chosen option)</p>}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={onBack}>
          Back to session setup
        </button>
        <Link className="btn" href="/debrief/">
          Open the debrief
        </Link>
      </div>
    </main>
  );
}
