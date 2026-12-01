'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useCompany, useCompanyProgress, useContent, useScenarios } from '@/components/providers/ContentProvider';
import { ImpactMeter } from '@/components/ui/Meter';
import { RefChip } from '@/components/ui/RefChip';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { ReadinessBars } from '@/components/essentials/ReadinessBars';
import { IMPACT_LABELS, VERDICT_LABELS } from '@/components/scenario/labels';
import { IMPACT_KEYS } from '@/lib/schema/keys';
import { awarenessSummaries, sessionMeters } from '@/lib/engine/progress';
import { worstVerdict } from '@/lib/engine/run';
import { budgetFor, budgetUsed, controlReadiness } from '@/lib/engine/essentials';
import { PLUS_TESTS } from '@/lib/engine/plus';
import { plusResults } from '@/lib/plus/report';
import { usePlus } from '@/components/plus/usePlus';
import { usePlayableGames } from '@/components/games/usePlayableGames';
import { resultItems, scoreGame } from '@/lib/games/engine';

const VERDICT_PILL = { best: 'ok', acceptable: 'warn', risky: 'bad' } as const;

function Section({ mark, id, title, children }: { mark: string; id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-6 gap-y-3 border-b border-border py-8 md:grid-cols-[minmax(5rem,9rem)_1fr]">
      <span className="secnum" aria-hidden="true">
        {mark}
      </span>
      <div className="min-w-0">
        <h2 id={id} className="h2">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

/** Results (SPEC §9): impact meters, decisions grouped by learning aid section, and control readiness. */
export function Debrief() {
  const company = useCompany();
  const progress = useCompanyProgress();
  const { scenarios, learningAidRefs, essentials } = useContent();
  const summaries = useMemo(() => awarenessSummaries(company, scenarios, progress), [company, scenarios, progress]);
  const meters = sessionMeters(summaries);
  const anyB = Object.keys(progress.fixes).length > 0 || Object.keys(progress.scope).length > 0;
  const { available } = useScenarios();
  const decisions = summaries.flatMap((s) => s.run.decisions);
  const bestCount = decisions.filter((d) => d.verdict === 'best').length;
  const flagsFound = summaries.reduce((n, s) => n + s.flags.found, 0);
  const flagsTotal = summaries.reduce((n, s) => n + s.flags.total, 0);
  const readiness = controlReadiness(company, progress.fixes).filter((r) => r.percent !== null);
  const games = usePlayableGames();
  const gameRows = games.filter((g) => progress.games?.[g.id]).map((g) => ({ game: g, result: progress.games![g.id]!, score: scoreGame(g, progress.games![g.id]!.answers, progress.games![g.id]!.scene) }));
  const gameGroups = learningAidRefs
    .map((ref) => ({ ref, items: gameRows.flatMap((r) => resultItems(r.game, r.result).filter((i) => i.ref === ref.id).map((i) => ({ key: `${r.game.id}-${i.id}`, gameId: r.game.id, ...i }))) }))
    .filter((g) => g.items.length);
  const beyond = gameRows.flatMap((r) => resultItems(r.game, r.result).filter((i) => i.ref === 'beyond').map((i) => ({ key: `${r.game.id}-${i.id}`, gameId: r.game.id, ...i })));
  const avgReadiness = readiness.length ? Math.round(readiness.reduce((n, r) => n + (r.percent ?? 0), 0) / readiness.length) : null;
  const figures = [
    { label: 'Incidents played', value: `${summaries.length} / ${available.length}` },
    { label: 'Best choices', value: decisions.length ? `${bestCount} / ${decisions.length}` : '—' },
    { label: 'Red flags spotted', value: flagsTotal ? `${flagsFound} / ${flagsTotal}` : '—' },
    { label: 'Games played', value: games.length ? `${gameRows.length} / ${games.length}` : '—' },
    { label: 'Control readiness (avg)', value: anyB && avgReadiness !== null ? `${avgReadiness}%` : '—' },
  ];

  // Decisions and sequence results grouped by learning aid section, in section order.
  const groups = learningAidRefs
    .map((ref) => ({
      ref,
      items: summaries.flatMap((s) => [
        ...s.run.decisions.filter((d) => d.learningAidRef === ref.id).map((d) => ({ key: `${s.scenario.id}-${d.stepId}`, scenarioId: s.scenario.id, label: d.label, verdict: d.verdict, feedback: d.feedback })),
        ...s.run.sequences
          .filter((q) => q.learningAidRef === ref.id)
          .map((q) => ({
            key: `${s.scenario.id}-${q.stepId}`,
            scenarioId: s.scenario.id,
            label: q.prompt,
            verdict: q.correct ? ('best' as const) : ('acceptable' as const),
            feedback: q.correct ? 'All steps in the right order.' : `${q.correctCount} of ${q.correctOrder.length} steps in the right place.`,
          })),
      ]),
    }))
    .filter((g) => g.items.length);

  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader eyebrow={`Your results · ${company.name}`} title="Debrief">
        <p>What your choices did, grouped by learning note section. Saved in this browser only.</p>
      </PageHeader>

      <dl className="grid grid-cols-2 border-b border-l border-border lg:grid-cols-5" aria-label="Summary">
        {figures.map(({ label, value }) => (
          <div key={label} className="border-r border-t border-border bg-surface px-4 py-3">
            <dt className="eyebrow">{label}</dt>
            <dd className="mono mt-1 text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <Section mark="A" id="mod-a" title="Module A: Cyber Security Awareness">
        {summaries.length === 0 ? (
          <p className="mt-2">
            No incidents played yet.{' '}
            <Link className="link" href="/awareness/">
              Play one now
            </Link>
            .
          </p>
        ) : (
          <>
            <div className="mt-3 grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
              <div className="h-fit border border-border bg-surface">
                <p className="eyebrow panel-h">Combined impact on the business</p>
                <div className="space-y-3 p-3">
                  {IMPACT_KEYS.map((k) => (
                    <ImpactMeter key={k} label={IMPACT_LABELS[k]} value={meters[k]} />
                  ))}
                </div>
                <p className="border-t border-border px-3 py-2 text-sm text-muted">
                  All played incidents added together, capped at 100. <RefChip id="AW-01" compact />
                </p>
              </div>
              <table className="table h-fit">
                <caption className="sr-only">Incidents played</caption>
                <thead>
                  <tr>
                    <th scope="col">Incident</th>
                    <th scope="col">Result</th>
                    <th scope="col">Red flags</th>
                    <th scope="col">
                      <span className="sr-only">Replay</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summaries.map((s) => {
                    const v = worstVerdict(s.run);
                    return (
                      <tr key={s.scenario.id}>
                        <td>
                          <span className="mono mr-2 font-semibold">{s.scenario.id}</span>
                          {s.scenario.title}
                        </td>
                        <td>{v && <Pill tone={VERDICT_PILL[v]}>{v === 'best' ? 'All best choices' : v === 'acceptable' ? 'Some acceptable choices' : 'A risky choice made'}</Pill>}</td>
                        <td className="mono">{s.flags.total > 0 ? `${s.flags.found} / ${s.flags.total}` : '—'}</td>
                        <td className="text-right">
                          <Link className="btn btn-sm" href={`/awareness/${s.scenario.id}/`}>
                            Play again<span className="sr-only">: {s.scenario.title}</span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h3 className="eyebrow mt-8">Your decisions by learning note section</h3>
            {groups.map((g) => (
              <section key={g.ref.id} aria-labelledby={`g-${g.ref.id}`} className="mt-4 border-t border-border-strong pt-3">
                <h4 id={`g-${g.ref.id}`} className="flex flex-wrap items-center gap-2 text-lg font-bold">
                  <span className="mono text-sm text-muted">{g.ref.section}</span>
                  {g.ref.title} <RefChip id={g.ref.id} />
                </h4>
                <ul className="mt-2">
                  {g.items.map((d) => (
                    <li key={d.key} className="grid gap-x-4 gap-y-1 border-b border-border py-2 md:grid-cols-[3rem_minmax(0,1fr)_10rem]">
                      <span className="mono font-semibold">{d.scenarioId}</span>
                      <div>
                        <p>{d.label}</p>
                        <p className="text-sm text-muted">{d.feedback}</p>
                      </div>
                      <span>
                        <Pill tone={VERDICT_PILL[d.verdict]}>{VERDICT_LABELS[d.verdict].text}</Pill>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
        <GamesDebrief rows={gameRows} groups={gameGroups} beyond={beyond} total={games.length} />
      </Section>

      <Section mark="B" id="mod-b" title="Module B: Cyber Essentials readiness">
        {!anyB ? (
          <p className="mt-2">
            Not started yet.{' '}
            <Link className="link" href="/essentials/">
              Open Module B
            </Link>
            .
          </p>
        ) : (
          <div className="mt-3 max-w-2xl border border-border bg-surface">
            <p className="mono panel-h text-sm">
              Budget used: {budgetUsed(company, progress.fixes)} of {budgetFor(company, essentials)} points
            </p>
            <ReadinessBars className="p-3" />
          </div>
        )}
      </Section>

      <PlusDebrief />

      <div className="mt-8 flex flex-wrap gap-2">
        <Link className="btn btn-primary" href="/action-sheet/">
          Open the Awareness action sheet
        </Link>
        <Link className="btn" href="/action-sheet/?v=essentials">
          Open the readiness sheet
        </Link>
        <Link className="btn" href="/action-sheet/?v=plus">
          Open the Plus action sheet
        </Link>
        <Link className="btn" href="/report/">
          Readiness report
        </Link>
      </div>
    </main>
  );
}

/** Module C results: C1 choices, C2 judgements and results per test, and the retest outcome. */
function PlusDebrief() {
  const { company, text, p, fixes, available, started, allChecked, items, results, retest: report } = usePlus();
  const summary = useMemo(() => (started && allChecked ? plusResults({ company, fixes, p, text }) : null), [started, allChecked, company, fixes, p, text]);
  const c1 = text.prepare.questions.map((q) => ({ q, c: q.choices.find((c) => c.id === p.c1[q.id]) })).filter((x) => x.c);
  const judged = PLUS_TESTS.flatMap((t) => (p.checked[t] ? items[t] : []));
  const right = judged.filter((i) => p.judgements[i.key] === i.result).length;
  return (
    <Section mark="C" id="mod-c" title="Module C: Cyber Essentials Plus">
      {!available ? (
        <p className="mt-2">Module C isn’t available for this company model.</p>
      ) : !c1.length && !started ? (
        <p className="mt-2">
          Not started yet.{' '}
          <Link className="link" href="/plus/">
            Open Module C
          </Link>
          .
        </p>
      ) : (
        <div className="mt-3 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="eyebrow">C2 · assessment day</h3>
            {started ? (
              <>
                <table className="table mt-2">
                  <caption className="sr-only">Test results</caption>
                  <thead>
                    <tr>
                      <th scope="col">Test</th>
                      <th scope="col">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PLUS_TESTS.map((t) => (
                      <tr key={t}>
                        <td>
                          <span className="mono mr-2 font-semibold">{t}</span>
                          {text.tests[t].title}
                        </td>
                        <td>{p.checked[t] ? <Pill tone={results[t] === 'fail' ? 'bad' : 'ok'}>{results[t] === 'fail' ? 'Fail' : 'Pass'}</Pill> : <span className="mono text-xs uppercase text-muted">Not checked</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {judged.length > 0 && (
                  <p className="mono mt-2 text-sm">
                    You judged {right} of {judged.length} findings correctly.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-2 text-muted">Not started.</p>
            )}
            {report && (
              <p className="mt-3 flex flex-wrap items-center gap-2">
                <span className="font-semibold">C3 · retest:</span>
                <Pill tone={report.awarded ? 'ok' : 'bad'}>{report.awarded ? 'CE Plus awarded' : 'Second failure'}</Pill>
                {report.certificateLost && <span className="text-sm font-semibold">Cyber Essentials certificate also lost</span>}
              </p>
            )}
            {summary && (
              <div className="mt-3 border-l-4 border-fg pl-3" data-testid="debrief-plus-results">
                <p className="flex flex-wrap items-center gap-2">
                  <Pill tone={summary.verdict === 'pass' ? 'ok' : 'bad'}>{summary.verdict === 'pass' ? 'Likely pass' : 'Likely fail'}</Pill>
                  <span className="text-sm">{summary.reason}</span>
                </p>
                <p className="mt-1 text-sm">
                  {summary.weaknesses.length} weakness{summary.weaknesses.length === 1 ? '' : 'es'} found · {summary.hidden.length} device{summary.hidden.length === 1 ? '' : 's'} not tested but still at risk · sample code{' '}
                  <span className="mono">{summary.code}</span>.{' '}
                  <Link className="link" href="/plus/report/">
                    Open the results report
                  </Link>
                </p>
              </div>
            )}
          </div>
          <div>
            <h3 className="eyebrow">C1 · before the assessor arrives</h3>
            <ul className="mt-2">
              {c1.map(({ q, c }) => (
                <li key={q.id} className="border-b border-border py-2">
                  <p className="text-sm text-muted">{q.prompt}</p>
                  <p className="flex flex-wrap items-center gap-2">
                    {c!.label} <Pill tone={c!.verdict === 'best' ? 'ok' : c!.verdict === 'acceptable' ? 'warn' : 'bad'}>{c!.verdict === 'best' ? 'Best choice' : c!.verdict === 'acceptable' ? 'Acceptable' : 'Risky'}</Pill>
                  </p>
                </li>
              ))}
              {!c1.length && <li className="text-muted">No answers yet.</li>}
            </ul>
          </div>
        </div>
      )}
    </Section>
  );
}

type GameItem = { key: string; gameId: string; label: string; correct: boolean; explanation: string };

/** Awareness games in the debrief: score and accuracy per game, and every answer by learning note section. */
function GamesDebrief({
  rows,
  groups,
  beyond,
  total,
}: {
  rows: { game: { id: string; title: string }; result: { score: number; total: number }; score: { accuracy: number | null } }[];
  groups: { ref: { id: string; section: string; title: string }; items: GameItem[] }[];
  beyond: GameItem[];
  total: number;
}) {
  const list = (items: GameItem[]) => (
    <ul className="mt-2">
      {items.map((d) => (
        <li key={d.key} className="grid gap-x-4 gap-y-1 border-b border-border py-2 md:grid-cols-[3rem_minmax(0,1fr)_10rem]">
          <span className="mono font-semibold">{d.gameId}</span>
          <div>
            <p>{d.label}</p>
            <p className="text-sm text-muted">{d.explanation}</p>
          </div>
          <span>
            <Pill tone={d.correct ? 'ok' : 'bad'}>{d.correct ? 'Right' : 'Missed'}</Pill>
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-labelledby="games-debrief" className="mt-8" data-testid="games-debrief">
      <h3 id="games-debrief" className="eyebrow">
        Awareness games
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2">
          {total ? 'No games played yet. ' : ''}
          <Link className="link" href="/games/">
            Play the awareness games
          </Link>
          .
        </p>
      ) : (
        <>
          <table className="table mt-2 max-w-3xl">
            <caption className="sr-only">Games played</caption>
            <thead>
              <tr>
                <th scope="col">Game</th>
                <th scope="col">Score</th>
                <th scope="col">Accuracy</th>
                <th scope="col">
                  <span className="sr-only">Play again</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.game.id}>
                  <td>
                    <span className="mono mr-2 font-semibold">{r.game.id}</span> {r.game.title}
                  </td>
                  <td className="mono">
                    {r.result.score} / {r.result.total}
                  </td>
                  <td className="mono">{r.score.accuracy === null ? '—' : `${Math.round(r.score.accuracy * 100)}%`}</td>
                  <td className="text-right">
                    <Link className="btn btn-sm" href={`/games/${r.game.id}/`}>
                      Play again<span className="sr-only">: {r.game.title}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {groups.map((g) => (
            <section key={g.ref.id} aria-labelledby={`gg-${g.ref.id}`} className="mt-4 border-t border-border-strong pt-3">
              <h4 id={`gg-${g.ref.id}`} className="flex flex-wrap items-center gap-2 text-lg font-bold">
                <span className="mono text-sm text-muted">{g.ref.section}</span>
                {g.ref.title} <RefChip id={g.ref.id} />
              </h4>
              {list(g.items)}
            </section>
          ))}
          {beyond.length > 0 && (
            <section aria-labelledby="gg-beyond" className="mt-4 border-t border-border-strong pt-3">
              <h4 id="gg-beyond" className="text-lg font-bold">
                Beyond the handout
              </h4>
              {list(beyond)}
            </section>
          )}
        </>
      )}
    </section>
  );
}
