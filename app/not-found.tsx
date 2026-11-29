import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-[90rem] px-4 py-10">
      <p className="eyebrow">Error 404</p>
      <h1 className="h1 mt-1">Page not found</h1>
      <p className="mt-2 max-w-[60ch]">That page doesn&apos;t exist. It may have moved, or the link may be mistyped.</p>
      <Link className="btn btn-primary mt-4" href="/">
        Back to the start page
      </Link>
    </main>
  );
}
