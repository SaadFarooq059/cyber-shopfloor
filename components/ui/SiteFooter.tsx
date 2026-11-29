import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="no-print mt-16 border-t border-border bg-surface">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-2 px-4 py-5 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>Training simulation with fictional company models (or your own, stored on your device). Not an official Cyber Essentials or Cyber Essentials Plus assessment.</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link className="link" href="/resources/">
            Official resources
          </Link>
          <Link className="link" href="/about/">
            About and disclaimer
          </Link>
          <Link className="link" href="/facilitator/">
            Facilitator mode
          </Link>
        </p>
      </div>
    </footer>
  );
}
