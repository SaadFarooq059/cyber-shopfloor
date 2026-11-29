/** The workshop modules, in teaching order. Used by the landing page, debrief and navigation. */
export type ModuleKey = 'awareness' | 'essentials' | 'plus';

export const MODULES: { key: ModuleKey; letter: string; title: string; href: string; blurb: string; note?: string }[] = [
  {
    key: 'awareness',
    letter: 'A',
    title: 'Cyber Security Awareness',
    href: '/awareness/',
    blurb: 'Spot the warning signs, then decide what to do.',
  },
  {
    key: 'essentials',
    letter: 'B',
    title: 'Cyber Essentials Readiness',
    href: '/essentials/',
    blurb: 'For your Cyber Security Champion: decide what is in scope, fix findings against the five controls on a budget, and prepare a readiness sheet.',
    note: 'Practice only: not the official questionnaire',
  },
  {
    key: 'plus',
    letter: 'C',
    title: 'Cyber Essentials Plus',
    href: '/plus/',
    blurb: 'An independent assessor tests a sample of your devices and cloud accounts. Judge the five tests, then fix what failed before the retest.',
    note: 'Practice only: not the official test',
  },
];
