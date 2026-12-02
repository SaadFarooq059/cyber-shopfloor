'use client';

/**
 * Plays one awareness game: intro and settings (timer, trainer mode, teams, scene), the game itself, then the score,
 * accuracy and "what you missed". The result is saved in this browser for the debrief and the action sheet.
 * Trainer mode: big type, the trainer clicks the room's answer, answers revealed step by step (R), optional teams.
 */
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useProgress } from '@/lib/store/progress';
import { isCorrect, scoreGame, type GameResult } from '@/lib/games/engine';
import type { Game } from '@/lib/schema/games';
import { FullScreenRoot } from '@/components/ui/FullScreen';
import { RefChip } from '@/components/ui/RefChip';
import { useCompany } from '@/components/providers/ContentProvider';
import { GAME_ICONS } from './icons';
import { isGameKey, type KindProps } from './shared';

const ChoiceGame = dynamic(() => import('./ChoiceGame'), { ssr: false, loading: () => <p>Loading…</p> });
const PatchRush = dynamic(() => import('./PatchRush'), { ssr: false, loading: () => <p>Loading…</p> });
const SpotHazards = dynamic(() => import('./SpotHazards'), { ssr: false, loading: () => <p>Loading the scene…</p> });

const TIMERS = [0, 60, 90, 120, 180, 300];
const read = (k: string) => {
  try {
    return sessionStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    sessionStorage.setItem(k, v);
  } catch {
    /* storage unavailable: settings reset next visit */
  }
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

type Teams = { on: boolean; a: number; b: number; turn: 'A' | 'B' };

export default function GamePlayer({
  game,
  companyId,
  presenter = false,
  onNext,
  nextLabel = 'Next in the playlist',
}: {
  game: Game;
  companyId: string;
  /** Inside a facilitator session: trainer mode always on, and a "next" button at the end. */
  presenter?: boolean;
  onNext?: (result: GameResult | null) => void;
  nextLabel?: string;
}) {
  const company = useCompany();
  const save = useProgress((s) => s.saveGame);
  const [phase, setPhase] = useState<'intro' | 'playing' | 'done'>('intro');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [trainer, setTrainer] = useState(() => presenter || read('css-game-trainer') === '1');
  const [timer, setTimer] = useState(() => Number(read('css-game-timer') ?? 0) || 0);
  const [left, setLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const [teams, setTeams] = useState<Teams>({ on: false, a: 0, b: 0, turn: 'A' });
  const [scene, setScene] = useState(game.kind === 'spot' ? (game.scenes.find((s) => s.zoneType === 'production') ?? game.scenes[0])!.zoneType : undefined);
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const Icon = GAME_ICONS[game.kind];
  const big = trainer || presenter;

  const finish = () => {
    if (phase !== 'playing') return;
    const s = scoreGame(game, answers, scene);
    const r: GameResult = { answers, ...(scene ? { scene } : {}), score: s.score, total: s.total, completedAt: new Date().toISOString() };
    save(companyId, game.id, r);
    setResult(r);
    setPhase('done');
  };
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });

  // Countdown (optional). No flashing: the time is shown as text, with a word when it's nearly up.
  useEffect(() => {
    if (phase !== 'playing' || !timer || paused) return;
    const t = window.setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => window.clearInterval(t);
  }, [phase, timer, paused]);
  useEffect(() => {
    if (phase === 'playing' && timer && left === 0) finishRef.current();
  }, [left, phase, timer]);

  useEffect(() => {
    heading.current?.focus();
  }, [phase]);

  // At the end, → moves on in a facilitator session.
  useEffect(() => {
    if (phase !== 'done' || !onNext) return;
    const onKey = (e: KeyboardEvent) => {
      if (isGameKey(e) && e.key === 'ArrowRight') {
        e.preventDefault();
        onNext(result);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onNext, result]);

  const start = () => {
    setAnswers({});
    setTeams((t) => ({ ...t, a: 0, b: 0, turn: 'A' }));
    setLeft(timer);
    setPaused(false);
    setResult(null);
    setRound((r) => r + 1);
    setPhase('playing');
  };

  const answer = (id: string, value: string) => {
    // Teams: the first answer to an item scores for the team whose turn it is, then the turn passes.
    if (answers[id] === undefined && teams.on) {
      const right = isCorrect(game, id, value);
      setTeams((t) => ({ ...t, a: t.a + (right && t.turn === 'A' ? 1 : 0), b: t.b + (right && t.turn === 'B' ? 1 : 0), turn: t.turn === 'A' ? 'B' : 'A' }));
    }
    setAnswers((prev) => ({ ...prev, [id]: value }));
  };

  const live = useMemo(() => scoreGame(game, answers, scene), [game, answers, scene]);
  const props: KindProps = { game, answers, answer, trainer: big, onDone: finish, scene };

  return (
    <FullScreenRoot label={game.title} shortcut={presenter ? 'shift+f' : 'f'}>
      <div className={`${big ? 'presenter' : ''}`} data-testid="game" data-game={game.id} data-phase={phase}>
        <header className="flex flex-wrap items-center gap-3 border-b-4 border-fg pb-3">
          <span className="inline-flex h-12 w-12 items-center justify-center border-2 border-fg bg-brand text-brand-fg" aria-hidden="true">
            <Icon size={26} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">
              Awareness game {game.id} · ~{game.minutes} min · {company.name}
            </p>
            <h1 ref={heading} tabIndex={-1} className="h1 outline-none">
              {game.title}
              {phase === 'done' ? ': results' : ''}
            </h1>
          </div>
        </header>

        {phase === 'intro' && (
          <section className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" aria-label="Before you start">
            <div>
              <p className="max-w-[70ch] text-lg">{game.intro}</p>
              {game.kind === 'spot' && (
                <fieldset className="mt-4">
                  <legend className="font-semibold">Which area?</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {game.scenes.map((s) => (
                      <button key={s.zoneType} type="button" className={`btn ${scene === s.zoneType ? 'btn-primary' : ''}`} aria-pressed={scene === s.zoneType} onClick={() => setScene(s.zoneType)}>
                        {company.zones.find((z) => z.type === s.zoneType)?.name ?? s.zoneType}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <button type="button" className="btn btn-primary btn-lg mt-5" onClick={start}>
                Start
              </button>
            </div>
            <div className="h-fit border-2 border-fg bg-surface p-4">
              <h2 className="eyebrow text-fg">Settings</h2>
              <label className="mt-3 block font-semibold" htmlFor={`timer-${game.id}`}>
                Timer
              </label>
              <select
                id={`timer-${game.id}`}
                className="field mt-1"
                value={timer}
                onChange={(e) => {
                  setTimer(Number(e.target.value));
                  write('css-game-timer', e.target.value);
                }}
              >
                {TIMERS.map((t) => (
                  <option key={t} value={t}>
                    {t ? `${fmt(t)} minutes` : 'Off (no time limit)'}
                  </option>
                ))}
              </select>
              {!presenter && (
                <label className="mt-4 flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--primary)]"
                    checked={trainer}
                    onChange={(e) => {
                      setTrainer(e.target.checked);
                      write('css-game-trainer', e.target.checked ? '1' : '0');
                    }}
                  />
                  <span>
                    <span className="font-semibold">Trainer mode</span>
                    <span className="block text-sm text-muted">Big type. The room votes, you click their answer, and reveal each answer with R.</span>
                  </span>
                </label>
              )}
              {big && (
                <label className="mt-4 flex cursor-pointer items-start gap-2.5">
                  <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--primary)]" checked={teams.on} onChange={(e) => setTeams((t) => ({ ...t, on: e.target.checked }))} />
                  <span>
                    <span className="font-semibold">Team A and Team B</span>
                    <span className="block text-sm text-muted">Teams take turns; a right answer scores for the team whose turn it is.</span>
                  </span>
                </label>
              )}
              <p className="mt-4 text-sm text-muted">Keys: 1–4 answer · R reveal (trainer mode) · → next · F full screen{presenter ? ' (Shift+F here)' : ''}.</p>
            </div>
          </section>
        )}

        {phase === 'playing' && (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-3 border-b border-border pb-3" role="group" aria-label="Score and time">
              <p className="mono text-lg font-bold" data-testid="game-progress">
                {game.kind === 'spot' ? `Problems found: ${live.score} of ${live.total}` : `Answered: ${live.answered} of ${live.total}`}
              </p>
              {teams.on && (
                <p className="mono flex items-center gap-2 text-lg font-bold" data-testid="game-teams">
                  <span className={`border-2 px-2 ${teams.turn === 'A' ? 'border-fg bg-brand text-brand-fg' : 'border-border'}`}>Team A: {teams.a}</span>
                  <span className={`border-2 px-2 ${teams.turn === 'B' ? 'border-fg bg-brand text-brand-fg' : 'border-border'}`}>Team B: {teams.b}</span>
                  <span className="font-sans text-sm font-semibold">Turn: Team {teams.turn}</span>
                </p>
              )}
              {timer > 0 && (
                <p role="timer" aria-live="off" className={`mono ml-auto flex items-center gap-2 border-2 px-3 py-1 text-xl font-bold ${left <= 15 ? 'border-fg bg-brand text-brand-fg' : 'border-border'}`} data-testid="game-timer">
                  {fmt(left)}
                  {left <= 15 && <span className="font-sans text-sm">nearly up</span>}
                </p>
              )}
              {timer > 0 && (
                <button type="button" className="btn btn-sm" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
                  {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
                  {paused ? 'Resume timer' : 'Pause timer'}
                </button>
              )}
              <button type="button" className={`btn btn-sm ${timer > 0 ? '' : 'ml-auto'}`} onClick={finish}>
                Finish now
              </button>
            </div>
            <div className="mt-4">
              {game.kind === 'patch' ? <PatchRush key={round} {...props} /> : game.kind === 'spot' ? <SpotHazards key={round} {...props} /> : <ChoiceGame key={round} {...props} />}
            </div>
          </>
        )}

        {phase === 'done' && result && <Results game={game} result={result} teams={teams} onAgain={start} onNext={onNext ? () => onNext(result) : undefined} nextLabel={nextLabel} />}
      </div>
    </FullScreenRoot>
  );
}

function Results({ game, result, teams, onAgain, onNext, nextLabel }: { game: Game; result: GameResult; teams: Teams; onAgain: () => void; onNext?: () => void; nextLabel: string }) {
  const s = scoreGame(game, result.answers, result.scene);
  const pct = s.accuracy === null ? '—' : `${Math.round(s.accuracy * 100)}%`;
  return (
    <section className="mt-4" aria-label="Results">
      <dl className="grid grid-cols-2 border-b border-l border-border sm:grid-cols-4" data-testid="game-results">
        <div className="border-r border-t border-border bg-surface px-4 py-3">
          <dt className="eyebrow">{game.kind === 'spot' ? 'Problems found' : 'Score'}</dt>
          <dd className="mono mt-1 text-3xl font-bold" data-testid="game-score">
            {s.score} / {s.total}
          </dd>
        </div>
        <div className="border-r border-t border-border bg-surface px-4 py-3">
          <dt className="eyebrow">Accuracy</dt>
          <dd className="mono mt-1 text-3xl font-bold">{pct}</dd>
        </div>
        <div className="border-r border-t border-border bg-surface px-4 py-3">
          <dt className="eyebrow">Answered</dt>
          <dd className="mono mt-1 text-3xl font-bold">{s.answered}</dd>
        </div>
        {teams.on ? (
          <div className="border-r border-t border-border bg-surface px-4 py-3">
            <dt className="eyebrow">Teams</dt>
            <dd className="mono mt-1 text-xl font-bold">
              A {teams.a} · B {teams.b}
              <span className="block font-sans text-sm">{teams.a === teams.b ? 'A draw' : `Team ${teams.a > teams.b ? 'A' : 'B'} wins`}</span>
            </dd>
          </div>
        ) : (
          <div className="border-r border-t border-border bg-surface px-4 py-3">
            <dt className="eyebrow">{game.kind === 'spot' ? 'False alarms' : 'Missed'}</dt>
            <dd className="mono mt-1 text-3xl font-bold">{game.kind === 'spot' ? s.falseAlarms.length : s.missed.length}</dd>
          </div>
        )}
      </dl>

      <p className="mt-4 border-l-8 border-brand bg-surface p-3 text-lg font-semibold">{game.takeaway}</p>

      <h2 className="h2 mt-6">What you missed</h2>
      {s.missed.length === 0 && s.falseAlarms.length === 0 ? (
        <p className="mt-2">Nothing: every answer was right.</p>
      ) : (
        <ul className="mt-2 space-y-3" data-testid="game-missed">
          {[...s.missed, ...s.falseAlarms].map((m) => (
            <li key={m.id} className="border border-border bg-surface p-3">
              <p className="font-semibold">{m.label}</p>
              <p className="mt-1 text-sm">
                <span aria-hidden="true">✗ </span>
                {m.your ? `You said: ${m.your}.` : 'Not answered.'} <span aria-hidden="true">✓ </span>
                Right answer: <strong>{m.right}</strong>.
              </p>
              <p className="mt-1">{m.explanation}</p>
              <p className="mt-1">{m.ref === 'beyond' ? <span className="chip">Beyond the handout</span> : <RefChip id={m.ref} />}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        {onNext && (
          <button type="button" className="btn btn-primary" onClick={onNext}>
            {nextLabel} (→)
          </button>
        )}
        <button type="button" className={`btn ${onNext ? '' : 'btn-primary'}`} onClick={onAgain}>
          Play again
        </button>
        {!onNext && (
          <>
            <Link className="btn" href="/games/">
              All games
            </Link>
            <Link className="btn" href="/debrief/">
              Debrief
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
