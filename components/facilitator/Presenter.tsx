'use client';

import { useEffect, useRef, useState } from 'react';
import type { AvailableScenario } from '@/components/providers/ContentProvider';
import { ScenarioPlayer } from '@/components/scenario/ScenarioPlayer';
import { useScenarioRun } from '@/components/scenario/useScenarioRun';
import { useProgress } from '@/lib/store/progress';
import { shortcutFor } from './shortcuts';
import type { LogEntry, PlaylistItem } from './Facilitator';
import { PlusPrepare } from '@/components/plus/PlusPrepare';
import { PlusAssessment } from '@/components/plus/PlusAssessment';
import { PlusRetest } from '@/components/plus/PlusRetest';
import { fxBusyNow, useFxBusy } from '@/lib/client/fxBusy';
import dynamic from 'next/dynamic';
import type { Game } from '@/lib/schema/games';

const GamePlayer = dynamic(() => import('@/components/games/GamePlayer'), { ssr: false, loading: () => <p>Loading the game…</p> });

function formatTime(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function Presenter({ items, companyId, onExit }: { items: PlaylistItem[]; companyId: string; onExit: (log: LogEntry[]) => void }) {
  const [index, setIndex] = useState(0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  const heading = useRef<HTMLParagraphElement>(null);
  const item = items[index] as PlaylistItem;

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [running]);

  useEffect(() => heading.current?.focus(), [index]);

  const finishScenario = (entry: Omit<LogEntry, 'seconds'>) => {
    const nextLog = [...log, { ...entry, seconds }];
    setLog(nextLog);
    if (index + 1 < items.length) {
      setIndex(index + 1);
      setSeconds(0);
      setRunning(true);
    } else onExit(nextLog);
  };

  return (
    <main id="main" className="presenter sticky-offset mx-auto max-w-7xl px-4 py-4">
      <div className="no-print sticky top-0 z-20 -mx-4 mb-5 flex flex-wrap items-center gap-3 border-b border-border-strong bg-surface px-4 py-2" role="toolbar" aria-label="Presenter controls">
        <p ref={heading} tabIndex={-1} className="mono mr-auto flex items-center gap-3 font-bold uppercase">
          {item.kind === 'plus' ? 'Step' : item.kind === 'game' ? 'Game' : 'Scenario'} {index + 1} of {items.length}
          <span className="flex gap-1" aria-hidden="true">
            {items.map((_, i) => (
              <span key={i} className={`h-2 w-6 border border-fg ${i <= index ? 'bg-brand' : ''}`} />
            ))}
          </span>
        </p>
        <p role="timer" aria-live="off" className={`mono flex items-center gap-2 border px-3 py-1 text-2xl font-bold ${seconds >= 300 ? 'border-bad-bar bg-bad-soft text-bad' : 'border-border bg-surface-2'}`}>
          {seconds >= 300 && <span aria-hidden="true">▲</span>}
          {formatTime(seconds)}
          {seconds >= 300 && <span className="font-sans text-base font-semibold">over 5 min</span>}
        </p>
        <button type="button" className="btn btn-sm" onClick={() => setRunning((r) => !r)} aria-pressed={!running}>
          {running ? 'Pause timer (T)' : 'Start timer (T)'}
        </button>
        <button type="button" className="btn btn-sm" onClick={() => onExit(log)}>
          Exit (Esc)
        </button>
      </div>
      {item.kind === 'scenario' ? (
        <PresenterScenario
          key={item.id}
          item={item.item}
          companyId={companyId}
          isLast={index + 1 === items.length}
          onToggleTimer={() => setRunning((r) => !r)}
          onExit={() => onExit(log)}
          onDone={finishScenario}
        />
      ) : item.kind === 'game' ? (
        <PresenterGame
          key={item.id}
          game={item.game}
          companyId={companyId}
          isLast={index + 1 === items.length}
          onToggleTimer={() => setRunning((r) => !r)}
          onExit={() => onExit(log)}
          onDone={(score) => finishScenario({ scenarioId: item.id, title: `Game: ${item.game.title}${score ? ` (score ${score})` : ''}`, decisions: [], votes: {} })}
        />
      ) : (
        <PresenterPlus
          key={item.id}
          step={item.id}
          isLast={index + 1 === items.length}
          onToggleTimer={() => setRunning((r) => !r)}
          onExit={() => onExit(log)}
          onDone={() => finishScenario({ scenarioId: item.id, title: item.title, decisions: [], votes: {} })}
        />
      )}
    </main>
  );
}

function PresenterScenario({
  item,
  companyId,
  isLast,
  onToggleTimer,
  onExit,
  onDone,
}: {
  item: AvailableScenario;
  companyId: string;
  isLast: boolean;
  onToggleTimer: () => void;
  onExit: () => void;
  onDone: (entry: Omit<LogEntry, 'seconds'>) => void;
}) {
  const save = useProgress((s) => s.saveScenario);
  const ctl = useScenarioRun(item.scenario, (result) => save(companyId, item.raw.id, result));
  const done = () => onDone({ scenarioId: item.scenario.id, title: item.scenario.title, decisions: ctl.run.decisions, votes: ctl.votes });

  // Keep the latest controller in a ref so the single key listener always sees current state.
  const latest = useRef({ ctl, done, onToggleTimer, onExit });
  useEffect(() => {
    latest.current = { ctl, done, onToggleTimer, onExit };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor(e, e.target);
      if (!action) return;
      const { ctl: c, done: d, onToggleTimer: toggle, onExit: exit } = latest.current;
      // Don't hijack Enter/Space on buttons; arrows and letters are ours.
      e.preventDefault();
      switch (action.type) {
        case 'next':
          // Trainer mode: wait for the effect on screen to finish before moving on.
          if (c.fxBusy) break;
          if (c.run.finished) d();
          else c.next();
          break;
        case 'back':
          c.back();
          break;
        case 'revealFlags':
          c.revealFlags();
          break;
        case 'showFeedback':
          c.showFeedback();
          break;
        case 'choose':
          if (c.step.type === 'decision') {
            const choice = c.step.choices[action.index];
            if (choice) c.selectChoice(choice.id);
          }
          break;
        case 'timer':
          toggle();
          break;
        case 'exit':
          exit();
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <ScenarioPlayer
      ctl={ctl}
      mode="facilitator"
      endActions={
        <button type="button" className="btn btn-primary" onClick={done}>
          {isLast ? 'Finish session (→)' : 'Next scenario (→)'}
        </button>
      }
    />
  );
}


/** A Module C step on the projector: the same screen in large type. → moves on, T toggles the timer, Esc exits. */
function PresenterPlus({ step, isLast, onToggleTimer, onExit, onDone }: { step: 'C1' | 'C2' | 'C3'; isLast: boolean; onToggleTimer: () => void; onExit: () => void; onDone: () => void }) {
  const latest = useRef({ onDone, onToggleTimer, onExit });
  useEffect(() => {
    latest.current = { onDone, onToggleTimer, onExit };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor(e, e.target);
      if (!action || !['next', 'timer', 'exit'].includes(action.type)) return;
      e.preventDefault();
      if (action.type === 'next') {
        // Wait for the effect on screen to finish before moving on.
        if (!fxBusyNow()) latest.current.onDone();
      }
      else if (action.type === 'timer') latest.current.onToggleTimer();
      else latest.current.onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const busy = useFxBusy();
  return (
    <div>
      {step === 'C1' ? <PlusPrepare presenter /> : step === 'C2' ? <PlusAssessment presenter /> : <PlusRetest presenter />}
      <div className="no-print mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <button type="button" className="btn btn-primary" onClick={onDone} disabled={busy}>
          {isLast ? 'Finish session (→)' : 'Next in the playlist (→)'}
        </button>
        {busy && <span className="mono text-sm uppercase text-muted">Effect playing…</span>}
      </div>
    </div>
  );
}

/**
 * An awareness game on the projector: trainer mode (big type, the trainer clicks the room's answer, R reveals), with
 * optional teams. T toggles the session timer, Esc exits; at the end → moves on.
 */
function PresenterGame({
  game,
  companyId,
  isLast,
  onToggleTimer,
  onExit,
  onDone,
}: {
  game: Game;
  companyId: string;
  isLast: boolean;
  onToggleTimer: () => void;
  onExit: () => void;
  onDone: (score: string | null) => void;
}) {
  const latest = useRef({ onToggleTimer, onExit });
  useEffect(() => {
    latest.current = { onToggleTimer, onExit };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor(e, e.target);
      if (!action || (action.type !== 'timer' && action.type !== 'exit')) return;
      e.preventDefault();
      if (action.type === 'timer') latest.current.onToggleTimer();
      else latest.current.onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return <GamePlayer game={game} companyId={companyId} presenter nextLabel={isLast ? 'Finish session' : 'Next in the playlist'} onNext={(r) => onDone(r ? `${r.score}/${r.total}` : null)} />;
}
