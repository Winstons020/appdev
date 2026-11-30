import { useCallback, useRef, type ComponentRef } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

export type ScrollViewRef = ComponentRef<typeof ScrollView>;

// Remembers where each form field sits on the page, so after a failed submit
// the page can scroll up to the first field that needs fixing.
export function useFieldJump<Field extends string>() {
  const scrollRef = useRef<ScrollViewRef>(null);
  const positions = useRef<Partial<Record<Field, number>>>({});

  const track = useCallback(
    (field: Field) => ({
      onLayout: (event: LayoutChangeEvent) => {
        positions.current[field] = event.nativeEvent.layout.y;
      },
    }),
    [],
  );

  const jumpTo = useCallback((field: Field) => {
    const y = positions.current[field];
    if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
  }, []);

  return { scrollRef, track, jumpTo };
}

// "Issue category" / "Issue category and Short title" / "A, B and C"
export function listInWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
