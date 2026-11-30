import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';

// Temporary page for screens that are built in a later phase.
export function PlaceholderScreen({ title, phase }: { title: string; phase: number }) {
  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="body">This screen is built in phase {phase}.</AppText>
    </Screen>
  );
}
