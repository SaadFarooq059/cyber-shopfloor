import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createSafeStorage } from './safeStorage';
import { emptyCompanyProgress, emptyPlusProgress } from '@/lib/engine/shapes';
import type {
  AwarenessSheet,
  CompanyProgress,
  DanzellProgress,
  EssentialsSheet,
  ReportEdits,
  ScenarioResult,
} from '@/lib/engine/progress';
import type { QuestionnaireAnswer, ScopeAnswer } from '@/lib/engine/essentials';
import type { PlusProgress } from '@/lib/engine/plus';
import type { GameResult } from '@/lib/games/engine';

export type ViewPreference = '3d' | '2d';

export type ProgressState = {
  /** True once saved progress has been read (or found unavailable). */
  hydrated: boolean;
  companyId: string | null;
  /** Optional, stored only in this browser for the action sheet. */
  learnerName: string;
  /** Factory view the learner picked; null = automatic (3D when WebGL works). */
  view: ViewPreference | null;
  /** Facilitator playlist: scenario ids and Module C steps (C1–C3) in order. */
  playlist: string[];
  byCompany: Record<string, CompanyProgress>;

  setCompany: (id: string) => void;
  setLearnerName: (name: string) => void;
  setView: (view: ViewPreference | null) => void;
  setPlaylist: (ids: string[]) => void;
  saveScenario: (companyId: string, scenarioId: string, result: ScenarioResult) => void;
  setScope: (companyId: string, assetId: string, answer: ScopeAnswer | null) => void;
  setFix: (companyId: string, findingKey: string, optionId: string | null) => void;
  setQuestionnaire: (companyId: string, sectionId: string, answer: QuestionnaireAnswer) => void;
  setAwarenessSheet: (companyId: string, sheet: AwarenessSheet) => void;
  setEssentialsSheet: (companyId: string, sheet: EssentialsSheet) => void;
  /** Module C: update this company's Cyber Essentials Plus progress. */
  updatePlus: (companyId: string, fn: (p: PlusProgress) => PlusProgress) => void;
  updateReport: (companyId: string, fn: (r: ReportEdits) => ReportEdits) => void;
  updateDanzell: (companyId: string, fn: (d: DanzellProgress) => DanzellProgress) => void;
  /** Awareness games: save the latest result for a game. */
  saveGame: (companyId: string, gameId: string, result: GameResult) => void;
  resetCompany: (companyId: string) => void;
  /** "Delete all my data" (SPEC §19): drops progress for every own company ("my-…") and deselects one. */
  forgetOwnCompanies: () => void;
  /** "Reset progress": clears everything, including the learner's name. */
  reset: () => void;
};

const initial = { companyId: null, learnerName: '', view: null, playlist: [], byCompany: {} };

export const useProgress = create<ProgressState>()(
  persist(
    (set) => {
      const update = (companyId: string, fn: (p: CompanyProgress) => CompanyProgress) =>
        set((s) => ({ byCompany: { ...s.byCompany, [companyId]: fn(s.byCompany[companyId] ?? emptyCompanyProgress()) } }));
      const without = <T,>(rec: Record<string, T>, key: string) => Object.fromEntries(Object.entries(rec).filter(([k]) => k !== key));

      return {
        ...initial,
        hydrated: false,
        setCompany: (companyId) => set({ companyId }),
        setLearnerName: (learnerName) => set({ learnerName }),
        setView: (view) => set({ view }),
        setPlaylist: (playlist) => set({ playlist }),
        saveScenario: (cid, sid, result) => update(cid, (p) => ({ ...p, awareness: { ...p.awareness, [sid]: result } })),
        setScope: (cid, assetId, answer) =>
          update(cid, (p) => ({ ...p, scope: answer ? { ...p.scope, [assetId]: answer } : without(p.scope, assetId) })),
        setFix: (cid, key, optionId) =>
          update(cid, (p) => ({ ...p, fixes: optionId ? { ...p.fixes, [key]: optionId } : without(p.fixes, key) })),
        setQuestionnaire: (cid, sectionId, answer) =>
          update(cid, (p) => ({ ...p, questionnaire: { ...p.questionnaire, [sectionId]: answer } })),
        setAwarenessSheet: (cid, sheet) => update(cid, (p) => ({ ...p, sheets: { ...p.sheets, awareness: sheet } })),
        setEssentialsSheet: (cid, sheet) => update(cid, (p) => ({ ...p, sheets: { ...p.sheets, essentials: sheet } })),
        updatePlus: (cid, fn) => update(cid, (p) => ({ ...p, plus: fn(p.plus ?? emptyPlusProgress()) })),
        updateReport: (cid, fn) => update(cid, (p) => ({ ...p, report: fn(p.report ?? { plan: {} }) })),
        saveGame: (cid, gid, result) => update(cid, (p) => ({ ...p, games: { ...p.games, [gid]: result } })),
        updateDanzell: (cid, fn) => update(cid, (p) => ({ ...p, danzell: fn(p.danzell ?? { notes: {}, status: {} }) })),
        resetCompany: (cid) => set((s) => ({ byCompany: without(s.byCompany, cid) })),
        forgetOwnCompanies: () =>
          set((s) => ({
            byCompany: Object.fromEntries(Object.entries(s.byCompany).filter(([k]) => !k.startsWith('my-'))),
            companyId: s.companyId?.startsWith('my-') ? null : s.companyId,
          })),
        reset: () => set({ ...initial }),
      };
    },
    {
      name: 'css-progress-v1',
      version: 2,
      storage: createJSONStorage(() => createSafeStorage()),
      // Read storage after the first render so static HTML and the client agree (no hydration mismatch).
      skipHydration: true,
      partialize: ({ companyId, learnerName, view, playlist, byCompany }) => ({ companyId, learnerName, view, playlist, byCompany }),
      // v1 only stored companyId and learnerName; keep those, start the rest fresh.
      migrate: (persisted) => ({ ...initial, ...(persisted as object) }),
      onRehydrateStorage: () => () => useProgress.setState({ hydrated: true }),
    },
  ),
);

/** Reads saved progress once on the client. Safe to call more than once. */
export function hydrateProgress(): void {
  if (useProgress.getState().hydrated) return;
  Promise.resolve(useProgress.persist.rehydrate()).finally(() => useProgress.setState({ hydrated: true }));
}
