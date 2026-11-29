/** Page header: a condensed sign mark (A, B1, 03…) on the left, then a mono label, the title and an intro. Left-aligned. */
export function PageHeader({
  mark,
  eyebrow,
  title,
  children,
  as: H = 'h1',
}: {
  mark?: string;
  eyebrow: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  as?: 'h1' | 'h2';
}) {
  return (
    <header className="grid gap-x-6 gap-y-2 border-b-4 border-fg pb-6 md:grid-cols-[minmax(5rem,9rem)_1fr]">
      {mark ? (
        <span className="secnum" aria-hidden="true">
          {mark}
        </span>
      ) : (
        <span aria-hidden="true" />
      )}
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <H className="h1 mt-1">{title}</H>
        {children && <div className="mt-2 max-w-[68ch] text-muted">{children}</div>}
      </div>
    </header>
  );
}
