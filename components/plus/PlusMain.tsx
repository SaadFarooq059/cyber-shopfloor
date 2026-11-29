/** Page wrapper for Module C screens: a <main> on its own route, a plain block inside the facilitator presenter (which has its own <main>). */
export function PlusMain({ presenter = false, children }: { presenter?: boolean; children: React.ReactNode }) {
  if (presenter) return <div className="presenter">{children}</div>;
  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-8">
      {children}
    </main>
  );
}
