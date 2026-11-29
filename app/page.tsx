import { WithScenarios } from '@/components/providers/WithScenarios';
import { Landing } from '@/components/Landing';

export default function Home() {
  return (
    <WithScenarios>
      <Landing />
    </WithScenarios>
  );
}
