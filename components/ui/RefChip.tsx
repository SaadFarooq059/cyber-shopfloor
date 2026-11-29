'use client';

import { useContent } from '@/components/providers/ContentProvider';

/** Learning note reference: "AW-02 · Awareness notes section 02" (SPEC §9, acceptance criterion 2). */
export function RefChip({ id, compact = false }: { id: string; compact?: boolean }) {
  const { learningAidRefs } = useContent();
  const ref = learningAidRefs.find((r) => r.id === id);
  const notes = ref?.module === 'essentials' ? 'Cyber Essentials notes' : ref?.module === 'plus' ? 'Cyber Essentials Plus notes' : 'Awareness notes';
  return (
    <span className="chip" title={ref ? `${ref.title}: ${ref.summary}` : undefined}>
      <span className="mono font-semibold text-fg">{id}</span>
      {!compact && ref && (
        <span>
          · {notes} section {ref.section}
          <span className="sr-only">: {ref.title}</span>
        </span>
      )}
    </span>
  );
}
