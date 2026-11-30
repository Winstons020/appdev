import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fontSizes, fonts } from '@/theme';

type Variant = 'title' | 'heading' | 'body' | 'bodyStrong' | 'label' | 'caption' | 'overline';

type Props = TextProps & {
  variant?: Variant;
  color?: string;
};

// The only text component in the app, so every screen uses the same type scale.
export function AppText({ variant = 'body', color, style, ...rest }: Props) {
  return <Text {...rest} style={[styles[variant], color ? { color } : null, style]} />;
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.bold, fontSize: fontSizes.xl, lineHeight: 28, color: colors.text },
  heading: { fontFamily: fonts.bold, fontSize: fontSizes.lg, lineHeight: 23, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: fontSizes.md, lineHeight: 21, color: colors.text },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: fontSizes.md, lineHeight: 21, color: colors.text },
  label: { fontFamily: fonts.semibold, fontSize: fontSizes.sm, lineHeight: 18, color: colors.text },
  caption: { fontFamily: fonts.regular, fontSize: fontSizes.xs, lineHeight: 17, color: colors.textSecondary },
  overline: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.xs,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.accent,
  },
});
