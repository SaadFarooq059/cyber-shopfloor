'use client';

import { createContext, useContext, useEffect, useMemo } from 'react';
import type { ClientContent } from '@/lib/content/load';
import type { OwnContent } from '@/lib/schema/own';
import type { DanzellContent } from '@/lib/schema/danzell';
import type { CeApplicability } from '@/lib/schema/ce';
import type { Game } from '@/lib/schema/games';
import type { ReadinessQuestionRef } from '@/lib/ce/status';
import type { Company } from '@/lib/schema/company';
import type { Scenario } from '@/lib/schema/scenario';
import { emptyCompanyProgress } from '@/lib/engine/shapes';
import type { CompanyProgress } from '@/lib/engine/progress';
import { missingForScenario, resolveScenario } from '@/lib/engine/tokens';
import { hydrateProgress, useProgress } from '@/lib/store/progress';
import { loadOwnCompanies, useOwnState } from '@/lib/own/registry';

export type CoreContent = Omit<ClientContent, 'scenarios'>;

const ContentContext = createContext<CoreContent | null>(null);
const ScenarioContext = createContext<Scenario[]>([]);
const OwnContentContext = createContext<{ own: OwnContent; danzell: DanzellContent } | null>(null);

/**
 * Makes the build-time content available to client components, loads saved progress, and adds the user's own
 * companies saved on this device (SPEC §19) to the list of company models.
 */
export function ContentProvider({ content, children }: { content: CoreContent; children: React.ReactNode }) {
  useEffect(() => {
    hydrateProgress();
    loadOwnCompanies();
  }, []);
  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>;
}

/**
 * Scenario content is provided per route (see WithScenarios), not by the layout, so pages that don't
 * need scenarios don't carry them, and a scenario page carries only its own scenario.
 */
export function ScenarioProvider({ scenarios, children }: { scenarios: Scenario[]; children: React.ReactNode }) {
  return <ScenarioContext.Provider value={scenarios}>{children}</ScenarioContext.Provider>;
}

/** "Your own company" and Danzell wording (SPEC §19), provided by the routes that use it (WithOwnContent). */
export function OwnContentProvider({ own, danzell, children }: { own: OwnContent; danzell: DanzellContent; children: React.ReactNode }) {
  const value = useMemo(() => ({ own, danzell }), [own, danzell]);
  return <OwnContentContext.Provider value={value}>{children}</OwnContentContext.Provider>;
}

export type CeRules = { rules: CeApplicability; questions: ReadinessQuestionRef[] };
const CeContext = createContext<CeRules | null>(null);

/** "Which Cyber Essentials controls apply?" rules, provided by the routes that use them (WithCeRules). */
export function CeRulesProvider({ rules, questions, children }: CeRules & { children: React.ReactNode }) {
  const value = useMemo(() => ({ rules, questions }), [rules, questions]);
  return <CeContext.Provider value={value}>{children}</CeContext.Provider>;
}
/** Null on routes without the rules: the controls section and layer are simply not shown. */
export const useCeRules = (): CeRules | null => useContext(CeContext);

const GamesContext = createContext<Game[]>([]);
/** Awareness games, provided by the routes that use them (WithGames). Empty elsewhere. */
export function GamesProvider({ games, children }: { games: Game[]; children: React.ReactNode }) {
  return <GamesContext.Provider value={games}>{children}</GamesContext.Provider>;
}
export const useGames = (): Game[] => useContext(GamesContext);

function useExtras() {
  const c = useContext(OwnContentContext);
  if (!c) throw new Error('useOwnContent/useDanzellContent must be used inside WithOwnContent');
  return c;
}
export const useOwnContent = (): OwnContent => useExtras().own;
export const useDanzellContent = (): DanzellContent => useExtras().danzell;

export function useContent(): ClientContent {
  const c = useContext(ContentContext);
  const scenarios = useContext(ScenarioContext);
  const own = useOwnState().records;
  if (!c) throw new Error('useContent must be used inside ContentProvider');
  return useMemo(() => ({ ...c, scenarios, companies: own.length ? [...c.companies, ...own.map((r) => r.company)] : c.companies }), [c, scenarios, own]);
}

/** True for a model of the user's own business (SPEC §19), stored on this device only. */
export const isOwnCompany = (c: Pick<Company, 'id'>) => c.id.startsWith('my-');

/** The selected company model (falls back to the first model). */
export function useCompany(): Company {
  const { companies, site } = useContent();
  const id = useProgress((s) => s.companyId);
  return companies.find((c) => c.id === id) ?? companies.find((c) => c.id === site.defaultCompanyId) ?? (companies[0] as Company);
}

/**
 * False while the selected company is one of the user's own (SPEC §19) and it hasn't been read from the device
 * yet, or saved progress hasn't loaded. Pages that report on the selected company wait for this, so they never
 * show the fallback model for a moment.
 */
export function useCompanyReady(): boolean {
  const hydrated = useProgress((s) => s.hydrated);
  const id = useProgress((s) => s.companyId);
  const { status } = useOwnState();
  return hydrated && (!id?.startsWith('my-') || status === 'ready' || status === 'unavailable');
}

const EMPTY = emptyCompanyProgress();

export function useCompanyProgress(): CompanyProgress {
  const company = useCompany();
  return useProgress((s) => s.byCompany[company.id]) ?? EMPTY;
}

export type AvailableScenario = { raw: Scenario; scenario: Scenario };

/** Scenarios this company can play, with tokens filled in (SPEC §6.4). */
export function useScenarios(): { available: AvailableScenario[]; hidden: { scenario: Scenario; missing: string[] }[] } {
  const { scenarios } = useContent();
  const company = useCompany();
  return useMemo(() => {
    const available: AvailableScenario[] = [];
    const hidden: { scenario: Scenario; missing: string[] }[] = [];
    for (const raw of scenarios) {
      const missing = missingForScenario(raw, company);
      if (missing.length) hidden.push({ scenario: raw, missing });
      else available.push({ raw, scenario: resolveScenario(raw, company) });
    }
    return { available, hidden };
  }, [scenarios, company]);
}
