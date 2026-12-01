import { loadValidContent } from '@/lib/content/load';
import { CeRulesProvider } from './ContentProvider';

/**
 * Server component: gives a route the "Which Cyber Essentials controls apply?" rules, and the "Your own company"
 * readiness questions (id, control, categories) so its answers can count as a control's status. Runs at build time.
 */
export function WithCeRules({ children }: { children: React.ReactNode }) {
  const { ce, own } = loadValidContent();
  const questions = own.questions.map((q) => ({ id: q.id, control: q.control, appliesTo: [...q.appliesTo], short: q.short }));
  return (
    <CeRulesProvider rules={ce} questions={questions}>
      {children}
    </CeRulesProvider>
  );
}
