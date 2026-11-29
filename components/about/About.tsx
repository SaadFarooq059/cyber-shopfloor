'use client';

import { useContent } from '@/components/providers/ContentProvider';
import { Disclaimer, OfficialResources } from '@/components/ui/Disclaimer';
import { BRAND } from '@/lib/config/brand';
import { PageHeader } from '@/components/ui/PageHeader';

function Sec({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-6 gap-y-2 border-b border-border py-6 md:grid-cols-[minmax(5rem,9rem)_1fr]">
      <span className="secnum" aria-hidden="true">
        {n}
      </span>
      <div className="min-w-0 max-w-[70ch]">
        <h2 className="h2">{title}</h2>
        {children}
      </div>
    </section>
  );
}

export function About() {
  const { companies, learningAidRefs, stats } = useContent();
  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      <PageHeader eyebrow="About" title="About this simulator">
      <p className="text-fg">
        The Cyber Shopfloor Simulator is a free, open-source training tool for small and medium manufacturers. It lets people practise
        everyday cyber security decisions in a fictional factory, run in a workshop or on their own, then take away an action sheet for
        their own site.
      </p>
      </PageHeader>

      <Disclaimer className="mt-6" />

      <Sec n="01" title="Not an official assessment">
      <p className="mt-2">
        Module B is practice for getting ready. It is not the Cyber Essentials questionnaire, it does not reproduce the official question
        set, and it is not certification advice. Where scope is unclear, especially for production machines and controllers, the right
        answer is to check the current scheme rules or ask an assessor.
      </p>
      <p className="mt-2">
        Module C shows what a Cyber Essentials Plus assessment looks like from the business’s side. It is not the official test specification, it
        doesn’t describe how the tests are carried out technically, and its results are not an assessment result.
      </p>
      </Sec>

      <Sec n="02" title="Official sources">
      <OfficialResources className="mt-2" />
      </Sec>

      <Sec n="03" title="Fictional company models">
      <p className="mt-2">Every company, person and supplier in the simulator is invented. Any resemblance to real organisations is unintended.</p>
      <ul className="mt-2 list-disc pl-6">
        {companies.map((c) => (
          <li key={c.id}>
            {c.name}: {c.tagline}
          </li>
        ))}
      </ul>
      </Sec>

      <Sec n="04" title="Learning notes">
      <p className="mt-2">
        Feedback links to short learning notes: Awareness (AW), Cyber Essentials (CE) and Cyber Essentials Plus (CEP). They summarise
        widely published good practice; for the official requirements, use the NCSC and IASME sources above.
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {learningAidRefs.map((r) => (
          <div key={r.id} className="contents">
            <dt className="mono font-semibold">{r.id}</dt>
            <dd>{r.title}</dd>
          </div>
        ))}
      </dl>
      </Sec>

      <Sec n="05" title="Privacy">
      <p className="mt-2">
        No accounts, no cookies, no analytics and no personal data are collected. Your progress and optional name are kept in this
        browser only (if it allows storage) and can be cleared with “Reset progress” on the home page. The site works without storage.
      </p>
      </Sec>

      <Sec n="06" title="Statistics">
      <p className="mt-2">
        {stats.length
          ? `The simulator shows ${stats.length} statistic(s), each with a named, dated source.`
          : 'The simulator shows no statistics. Any added in future will always carry a named, dated source.'}
      </p>
      </Sec>

      <Sec n="07" title="Credits">
      <p className="mt-2">
        Open source under the MIT licence. Fonts: Archivo and JetBrains Mono (SIL Open Font License). Official guidance links point to the NCSC
        and IASME.
      </p>
      {BRAND.showLogos && BRAND.logos.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-6">
          {BRAND.logos.map((l) => (
            <li key={l.src}>
              {/* eslint-disable-next-line @next/next/no-img-element -- static export, approved logos only */}
              <img src={l.src} alt={l.alt} className="h-12 w-auto" />
            </li>
          ))}
        </ul>
      )}
      </Sec>
    </main>
  );
}
