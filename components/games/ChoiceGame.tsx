'use client';

/**
 * Inbox sort, Link check, Remote access desk and Three random words: one card at a time, answered with a button or
 * keys 1–4. Solo: the answer and why appear straight away. Trainer mode: the trainer clicks the room's answer, then
 * reveals it (R). Three random words ends with a passphrase builder (nothing typed is stored).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Mail, MessageSquare, Smartphone } from 'lucide-react';
import type { ChoiceGameT } from '@/lib/schema/games';
import { checkPassphrase, isCorrect } from '@/lib/games/engine';
import { RefChip } from '@/components/ui/RefChip';
import { highlight, useGameKeys, type KindProps } from './shared';

const FLAG_LABEL = { unexpected: 'Unexpected', urgent: 'Urgent', unusual: 'Unusual', secret: 'Secret' } as const;
const PHASE_LABEL = { before: 'Before', during: 'During', after: 'After' } as const;
const CHECK_LABEL = { person: 'Right person?', expected: 'Expected?', supervised: 'Supervised?', closed: 'Closed afterwards?' } as const;
const CHANNEL = { email: { label: 'Email', Icon: Mail }, sms: { label: 'Text message', Icon: Smartphone }, chat: { label: 'Chat message', Icon: MessageSquare } } as const;

function Marked({ text, quotes, on }: { text: string; quotes: string[]; on: boolean }) {
  if (!on) return <>{text}</>;
  return (
    <>
      {highlight(text, quotes).map((p, i) =>
        p.hit ? (
          <mark key={i} className="flag-hit">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

export default function ChoiceGame({ game: g, answers, answer, trainer, onDone }: KindProps) {
  const game = g as ChoiceGameT;
  const items = game.items;
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [building, setBuilding] = useState(false);
  const [said, setSaid] = useState('');
  const card = useRef<HTMLHeadingElement>(null);
  const item = items[index]!;
  const chosen = answers[item.id];
  const shown = chosen !== undefined && (!trainer || revealed);
  const right = isCorrect(game, item.id, chosen);
  const uid = useId();

  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, [index, building]);

  const choose = (id: string) => {
    if (chosen !== undefined || building) return;
    answer(item.id, id);
    const label = game.options.find((o) => o.id === id)?.label;
    if (!trainer) {
      const ok = isCorrect(game, item.id, id);
      setSaid(`${label}. ${ok ? 'Right.' : `Not quite: ${game.options.find((o) => o.id === item.answer)?.label}.`}`);
    } else setSaid(`Room's answer: ${label}. Press R to reveal.`);
  };
  const reveal = () => {
    if (chosen === undefined || revealed) return;
    setRevealed(true);
    setSaid(right ? 'Right.' : `Not quite: the answer is ${game.options.find((o) => o.id === item.answer)?.label}.`);
  };
  const next = () => {
    if (building) return;
    if (chosen === undefined || (trainer && !revealed)) return;
    if (index + 1 < items.length) {
      setIndex(index + 1);
      setRevealed(false);
      setSaid('');
    } else if (game.kind === 'words') setBuilding(true);
    else onDone();
  };
  useGameKeys({ choose: (n) => game.options.find((o) => o.key === String(n)) && choose(game.options.find((o) => o.key === String(n))!.id), reveal: trainer ? reveal : undefined, next });

  if (building && game.kind === 'words') return <Builder game={game} onDone={onDone} />;

  const flagQuotes = game.kind === 'inbox' && 'flags' in item ? (item as Extract<ChoiceGameT, { kind: 'inbox' }>['items'][number]).flags.map((f) => f.quote) : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <article className="border-2 border-fg bg-surface" aria-labelledby={`${uid}-h`} data-testid="game-card">
        <div className="flex items-center justify-between gap-2 border-b-2 border-fg bg-surface-2 px-4 py-2">
          <h2 id={`${uid}-h`} ref={card} tabIndex={-1} className="mono font-bold uppercase outline-none">
            {index + 1} of {items.length}
          </h2>
          {game.kind === 'remote' && <span className="chip">{PHASE_LABEL[(item as Extract<ChoiceGameT, { kind: 'remote' }>['items'][number]).phase]}</span>}
        </div>
        <div className="p-4">
          {game.kind === 'inbox' &&
            (() => {
              const it = item as Extract<ChoiceGameT, { kind: 'inbox' }>['items'][number];
              const C = CHANNEL[it.channel];
              return (
                <div>
                  <p className="mono flex items-center gap-2 text-xs uppercase text-muted">
                    <C.Icon size={16} aria-hidden="true" />
                    {C.label}
                  </p>
                  <p className="mt-2">
                    <span className="font-semibold">From: </span>
                    <span className="mono break-all">
                      <Marked text={it.from} quotes={flagQuotes} on={shown} />
                    </span>
                  </p>
                  {it.subject && (
                    <p className="mt-1">
                      <span className="font-semibold">Subject: </span>
                      <Marked text={it.subject} quotes={flagQuotes} on={shown} />
                    </p>
                  )}
                  <p className="mt-3 whitespace-pre-line border-l-4 border-border-strong pl-3 text-lg">
                    <Marked text={it.body} quotes={flagQuotes} on={shown} />
                  </p>
                  {shown && it.flags.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Red flags" data-testid="game-flags">
                      {it.flags.map((f) => (
                        <li key={f.type + f.quote} className="badge badge-warn h-auto whitespace-normal py-0.5">
                          <span aria-hidden="true">◆</span>
                          {FLAG_LABEL[f.type]}: “{f.quote}”
                        </li>
                      ))}
                    </ul>
                  )}
                  {shown && it.flags.length === 0 && <p className="mt-3 text-sm text-muted">No red flags.</p>}
                </div>
              );
            })()}
          {game.kind === 'links' &&
            (() => {
              const it = item as Extract<ChoiceGameT, { kind: 'links' }>['items'][number];
              return (
                <div>
                  <p className="text-muted">{it.context}</p>
                  <p className="mono mt-3 break-all border-2 border-border-strong bg-bg p-3 text-xl font-semibold" data-testid="game-link">
                    <Marked text={it.shown} quotes={[it.highlight]} on={shown} />
                  </p>
                  {shown && (
                    <p className="mt-2 text-sm">
                      The real site or sender: <strong className="mono">{it.highlight}</strong>
                    </p>
                  )}
                </div>
              );
            })()}
          {game.kind === 'remote' &&
            (() => {
              const it = item as Extract<ChoiceGameT, { kind: 'remote' }>['items'][number];
              return (
                <div>
                  <p className="font-semibold">{it.who}</p>
                  <p className="mt-2 text-lg">{it.request}</p>
                  <ul className="mt-3 list-disc pl-6">
                    {it.facts.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  {shown && (
                    <p className="mt-3 text-sm">
                      Decided by: <strong>{it.checks.map((c) => CHECK_LABEL[c]).join(' · ')}</strong>
                    </p>
                  )}
                </div>
              );
            })()}
          {game.kind === 'words' && (
            <p className="mono break-all border-2 border-border-strong bg-bg p-4 text-center text-2xl font-semibold" data-testid="game-candidate">
              {(item as Extract<ChoiceGameT, { kind: 'words' }>['items'][number]).candidate}
            </p>
          )}
        </div>
      </article>

      <div>
        <div role="group" aria-label={trainer ? "The room's answer" : 'Your answer'} className="grid gap-2">
          {game.options.map((o) => {
            const isChosen = chosen === o.id;
            const isRight = shown && (o.id === item.answer || !!item.accept?.includes(o.id));
            return (
              <button
                key={o.id}
                type="button"
                className={`choice flex min-h-14 items-start gap-3 border-2 p-3 text-left ${isChosen ? 'border-fg bg-brand text-brand-fg' : 'border-border-strong bg-surface hover:border-fg'} ${chosen !== undefined && !isChosen ? 'opacity-80' : ''}`}
                aria-pressed={isChosen}
                aria-disabled={chosen !== undefined && !isChosen}
                onClick={() => choose(o.id)}
                aria-keyshortcuts={o.key}
              >
                <kbd className="kbd shrink-0">{o.key}</kbd>
                <span>
                  <span className="block text-lg font-bold">
                    {o.label}
                    {isRight && <span className="ml-2">✓ right answer</span>}
                  </span>
                  <span className="block text-sm">{o.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {said}
        </p>
        {trainer && chosen !== undefined && !revealed && (
          <button type="button" className="btn btn-primary mt-3 w-full" onClick={reveal} aria-keyshortcuts="R">
            Reveal the answer (R)
          </button>
        )}
        {shown && (
          <div className={`mt-3 border-l-8 p-3 ${right ? 'border-ok bg-surface' : 'border-fg bg-surface'}`} data-testid="game-feedback" data-verdict={right ? 'right' : 'wrong'}>
            <p className="text-lg font-bold">
              <span aria-hidden="true">{right ? '✓ ' : '✗ '}</span>
              {right ? 'Right' : `Not quite: ${game.options.find((o) => o.id === item.answer)?.label}`}
            </p>
            <p className="mt-1">{item.explanation}</p>
            <p className="mt-1">{item.ref === 'beyond' ? <span className="chip">Beyond the handout</span> : <RefChip id={item.ref} />}</p>
          </div>
        )}
        {shown && (
          <button type="button" className="btn btn-primary mt-3 w-full" onClick={next}>
            {index + 1 < items.length ? 'Next (→)' : game.kind === 'words' ? 'Build your own passphrase (→)' : 'See results (→)'}
          </button>
        )}
      </div>
    </div>
  );
}

function Builder({ game, onDone }: { game: Extract<ChoiceGameT, { kind: 'words' }>; onDone: () => void }) {
  // Kept in this component only: never saved, never sent, cleared when the game moves on.
  const [words, setWords] = useState(['', '', '']);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), []);
  const check = checkPassphrase(words, game.builder.obvious, game.builder.minLength);
  const started = words.some((w) => w.trim());
  return (
    <section aria-labelledby="builder-h" className="max-w-3xl" data-testid="game-builder">
      <h2 id="builder-h" ref={head} tabIndex={-1} className="h2 outline-none">
        Build your own passphrase
      </h2>
      <p className="mt-2">{game.builder.intro}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {words.map((w, i) => (
          <label key={i} className="block">
            <span className="font-semibold">Word {i + 1}</span>
            <input
              className="field mono mt-1"
              type="text"
              value={w}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore=""
              onChange={(e) => setWords((ws) => ws.map((x, j) => (j === i ? e.target.value : x)))}
            />
          </label>
        ))}
      </div>
      <div className="mt-3" role="status" aria-live="polite" data-testid="builder-feedback">
        {started &&
          (check.ok ? (
            <p className="border-l-8 border-ok bg-surface p-3 font-semibold">
              <span aria-hidden="true">✓ </span>Strong: three random words, {check.length} letters. Don&apos;t use this example for a real account: make up your own.
            </p>
          ) : (
            <ul className="list-disc border-l-8 border-fg bg-surface p-3 pl-8">
              {check.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          ))}
      </div>
      <ul className="mt-4 list-disc pl-6 text-sm">
        {game.builder.tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <button
        type="button"
        className="btn btn-primary mt-4"
        onClick={() => {
          setWords(['', '', '']);
          onDone();
        }}
      >
        See results
      </button>
    </section>
  );
}
