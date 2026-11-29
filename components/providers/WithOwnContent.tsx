import { loadValidContent } from '@/lib/content/load';
import { OwnContentProvider } from './ContentProvider';

/** Server component: gives a route the "Your own company" and Danzell wording. Runs at build time. */
export function WithOwnContent({ children }: { children: React.ReactNode }) {
  const { own, danzell } = loadValidContent();
  return (
    <OwnContentProvider own={own} danzell={danzell}>
      {children}
    </OwnContentProvider>
  );
}
