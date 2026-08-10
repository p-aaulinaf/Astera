import { Platform } from 'react-native';

// Note: this file used to also export a separate `Colors` object (light/dark
// mode palette) and a `Fonts` platform-select object. Neither was ever
// actually used by any real screen -- every screen imports the real palette
// from constants/colors.ts instead, and Fonts had zero references anywhere.
// Both removed along with the useTheme/useColorScheme hook chain that only
// existed to serve that dead Colors export.

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const Radius = {
  sm: 8,
  md: 10,
  lg: 14,
  hero: 22, // reserved for hero/signature elements (monthly summary, "up next" ring) -- not standard cards
  pill: 20,
};

export const FontSize = {
  small: 12,
  body: 14,
  input: 16,
  title: 22,
  hero: 32,
};

export const FontWeight = {
  regular: '400' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

export const FontFamily = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
};

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;