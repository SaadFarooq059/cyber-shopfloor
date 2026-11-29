'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { FlagCategory, Scenario, Step } from '@/lib/schema/scenario';
import { replay, stepById, undo, type Action, type FlagTags, type RunState } from '@/lib/engine/run';
import type { ScenarioResult } from '@/lib/engine/progress';

export type Votes = Record<string, Record<string, number>>; // stepId → choiceId → count

export type ScenarioController = {
  scenario: Scenario;
  run: RunState;
  step: Step;
  /** The latest message/event/outcome on the path: what the character is looking at. */
  screen: Step | undefined;
  stepNumber: number;
  flagTags: FlagTags;
  pendingChoiceId: string | null;
  feedbackShown: boolean;
  flagsRevealed: boolean;
  sequenceOrder: string[];
  sequenceChecked: boolean;
  votes: Votes;
  /** An effect is still playing in trainer mode: moving on waits for it. */
  fxBusy: boolean;
  setFxBusy: (busy: boolean) => void;
  /** Moves forward: next step, commit a chosen option, or check/commit a sequence. Returns false if nothing happened. */
  next: () => boolean;
  back: () => void;
  selectChoice: (choiceId: string, showFeedback?: boolean) => void;
  showFeedback: () => void;
  revealFlags: () => void;
  tag: (stepId: string, key: string, category: FlagCategory | null) => void;
  moveSequenceItem: (index: number, delta: -1 | 1) => void;
  checkSequence: () => void;
  setVote: (stepId: string, choiceId: string, count: number) => void;
  restart: () => void;
};

/**
 * Drives one play-through of a (token-resolved) scenario. The run itself is the engine's replay of the
 * action list; this hook only adds UI state such as the option the learner or room has picked.
 */
export function useScenarioRun(scenario: Scenario, onComplete?: (result: ScenarioResult) => void): ScenarioController {
  const [actions, setActions] = useState<Action[]>([]);
  const [flagTags, setFlagTags] = useState<FlagTags>({});
  const [pendingChoiceId, setPending] = useState<string | null>(null);
  const [feedbackShown, setFeedbackShown] = useState(false);
  const [flagsRevealed, setFlagsRevealed] = useState(false);
  const [sequenceDraft, setSequenceDraft] = useState<Record<string, string[]>>({});
  const [sequenceChecked, setSequenceChecked] = useState(false);
  const [votes, setVotes] = useState<Votes>({});
  const [fxBusy, setFxBusy] = useState(false);
  const completed = useRef(false);

  const run = useMemo(() => replay(scenario, actions), [scenario, actions]);
  const step = stepById(scenario, run.stepId) as Step;
  const screen = useMemo(() => {
    for (let i = run.path.length - 1; i >= 0; i--) {
      const s = stepById(scenario, run.path[i] as string);
      if (s && (s.type === 'message' || s.type === 'event' || s.type === 'outcome')) return s;
    }
    return undefined;
  }, [scenario, run.path]);

  const sequenceOrder =
    step.type === 'sequence' ? (sequenceDraft[step.id] ?? step.items.map((i) => i.id)) : [];

  const clearUi = () => {
    setPending(null);
    setFeedbackShown(false);
    setSequenceChecked(false);
    setFlagsRevealed(false);
  };

  const dispatch = useCallback(
    (action: Action) => {
      const nextActions = [...actions, action];
      const nextRun = replay(scenario, nextActions);
      if (nextRun.path.length === run.path.length && nextRun.finished === run.finished) return false; // action ignored
      setActions(nextActions);
      clearUi();
      if (nextRun.finished && !completed.current) {
        completed.current = true;
        onComplete?.({ actions: nextActions, flagTags, completedAt: new Date().toISOString() });
      }
      return true;
    },
    [actions, scenario, run, flagTags, onComplete],
  );

  const next = () => {
    if (run.finished || fxBusy) return false;
    if (step.type === 'message' || step.type === 'event') return dispatch({ type: 'next' });
    if (step.type === 'decision') {
      if (!pendingChoiceId) return false;
      return dispatch({ type: 'choose', choiceId: pendingChoiceId });
    }
    if (step.type === 'sequence') {
      if (!sequenceChecked) {
        setSequenceChecked(true);
        return true;
      }
      return dispatch({ type: 'sequence', order: sequenceOrder });
    }
    return false;
  };

  const back = () => {
    if (pendingChoiceId || feedbackShown || sequenceChecked) {
      clearUi();
      return;
    }
    const prev = undo(scenario, actions);
    if (prev.length === actions.length && actions.length === 0) return;
    setActions(prev);
    completed.current = false;
    clearUi();
  };

  const tag = (stepId: string, key: string, category: FlagCategory | null) =>
    setFlagTags((t) => {
      const forStep = { ...(t[stepId] ?? {}) };
      if (category) forStep[key] = category;
      else delete forStep[key];
      return { ...t, [stepId]: forStep };
    });

  return {
    scenario,
    run,
    step,
    screen,
    stepNumber: run.path.length,
    flagTags,
    pendingChoiceId,
    feedbackShown,
    flagsRevealed,
    sequenceOrder,
    sequenceChecked,
    votes,
    fxBusy,
    setFxBusy,
    next,
    back,
    selectChoice: (id, show = false) => {
      if (feedbackShown && !show) return; // locked once feedback is visible
      setPending(id);
      if (show) setFeedbackShown(true);
    },
    showFeedback: () => pendingChoiceId && setFeedbackShown(true),
    revealFlags: () => setFlagsRevealed(true),
    tag,
    moveSequenceItem: (index, delta) => {
      if (step.type !== 'sequence' || sequenceChecked) return;
      const order = [...sequenceOrder];
      const j = index + delta;
      if (j < 0 || j >= order.length) return;
      [order[index], order[j]] = [order[j] as string, order[index] as string];
      setSequenceDraft((d) => ({ ...d, [step.id]: order }));
    },
    checkSequence: () => setSequenceChecked(true),
    setVote: (stepId, choiceId, count) =>
      setVotes((v) => ({ ...v, [stepId]: { ...(v[stepId] ?? {}), [choiceId]: Math.max(0, count) } })),
    restart: () => {
      setActions([]);
      setFlagTags({});
      setSequenceDraft({});
      setVotes({});
      completed.current = false;
      clearUi();
    },
  };
}
