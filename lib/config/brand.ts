/**
 * Optional partner logos on the About page. Off by default. If you deploy this for an organisation, put its logos in
 * /public/brand/ and list them here, only with that organisation's permission.
 */
export const BRAND = {
  showLogos: false,
  /** Logos you have permission to show. */
  logos: [] as { src: string; alt: string }[],
} as const;
