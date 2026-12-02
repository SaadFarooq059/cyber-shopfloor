import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { loadValidContent } from '@/lib/content/load';
import { ContentProvider } from '@/components/providers/ContentProvider';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { SiteFooter } from '@/components/ui/SiteFooter';

// Two self-hosted families from @fontsource-variable (SIL OFL), latin subset only, preloaded by next/font.
// Archivo has a width axis: condensed for page titles and section numbers, normal width for body text.
// No requests to font services.
const archivo = localFont({
  src: '../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2',
  variable: '--font-archivo',
  display: 'swap',
  weight: '100 900',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
});
const mono = localFont({
  src: '../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
  variable: '--font-jbmono',
  display: 'swap',
  weight: '100 800',
});

export const metadata: Metadata = {
  title: { default: 'Cyber Shopfloor Simulator', template: '%s · Cyber Shopfloor Simulator' },
  description: 'Cyber security training simulation for manufacturers, using fictional company models.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#111111' },
  ],
};

// Applies the saved theme before first paint. Wrapped in try/catch: storage may be unavailable.
// Same for the "Reduce motion" setting (lib/client/motion.ts).
const themeScript = `try{var t=localStorage.getItem('css-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;var m=JSON.parse(localStorage.getItem('css-motion')||'{}');if(m&&m.reduce===true)document.documentElement.dataset.motion='reduce'}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Everything except route-specific content (scenarios, own-company wording, Danzell, CE rules, games), added only where used.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { scenarios, own, danzell, ce, games, ...content } = loadValidContent();
  return (
    <html lang="en-GB" className={`${archivo.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-fg focus:bg-surface focus:px-3 focus:py-2"
        >
          Skip to main content
        </a>
        <ContentProvider content={content}>
          <SiteHeader />
          <div className="flex-1">{children}</div>
          <SiteFooter />
        </ContentProvider>
      </body>
    </html>
  );
}
