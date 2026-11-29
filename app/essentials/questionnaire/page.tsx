import type { Metadata } from 'next';
import { QuestionnairePrep } from '@/components/essentials/QuestionnairePrep';

export const metadata: Metadata = { title: 'B3 Questionnaire preparation' };

export default function Page() {
  return <QuestionnairePrep />;
}
