// All colours, sizes and spacing for the app live here.
// Screens and components read from this file instead of using raw values.

export const colors = {
  accent: '#A3195B',
  accentPressed: '#8A1450',
  accentSoft: '#F8E8EF',
  onAccent: '#FFFFFF',

  background: '#F5F5F7',
  // Area around the phone-width column on large web screens.
  backdrop: '#E9E9ED',
  surface: '#FFFFFF',
  border: '#E4E4E8',
  borderStrong: '#C9C9CF',

  text: '#1A1A1A',
  textSecondary: '#5F5F66',

  danger: '#B42318',
  dangerSoft: '#FDECEA',
} as const;

// Status colours. Always shown together with the status word, never colour alone.
export const statusColors = {
  amber: { text: '#8A5300', background: '#FFF4E0' },
  blue: { text: '#1F4FA8', background: '#E6F0FF' },
  green: { text: '#1E6B3A', background: '#E5F4EA' },
  red: { text: '#B42318', background: '#FDECEA' },
  grey: { text: '#5F5F66', background: '#EDEDF0' },
} as const;

export const fonts = {
  regular: 'Inter_400Regular',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const fontSizes = {
  xs: 12,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 22,
  xxl: 26,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const layout = {
  // Smallest tap target for buttons and inputs (accessibility).
  minTouch: 44,
  // Phone screens are centred in a column this wide on large web screens.
  phoneWidth: 430,
  // Admin and management switch to a side menu at this window width.
  desktopBreakpoint: 900,
  sideMenuWidth: 232,
  desktopContentWidth: 1080,
} as const;
