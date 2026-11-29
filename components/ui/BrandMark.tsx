/** Product mark: a sawtooth factory roofline in a square plate. Decorative (the product name is always beside it). */
export function BrandMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" fill="var(--brand)" />
      <path d="M5 25V14l5 3.5V14l5 3.5V14l5 3.5V7h4v18z" fill="var(--brand-fg)" />
    </svg>
  );
}
