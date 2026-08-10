// Shared palette + type constants for the "Astera Dashboard Light" editorial look
// (Instrument Serif / Spline Sans / Spline Sans Mono, light warm-neutral palette).
// Deliberately NOT merged into constants/colors.ts or constants/theme.ts -- those
// still serve the app's original Ink Navy/Warm Sand + Manrope look, which other
// screens (Calendar, Settings) still use. This lets Home, Subscriptions, Add, and
// the subscription detail screen share one definition of the new look without
// changing anything else in the app.

export const LP = {
  background: '#f6f4ee',
  text: '#16211d',
  textSecondary: '#6b7973',
  accent: '#b0663f',
  accentSoft: 'rgba(176,102,63,0.10)',
  accentBorder: 'rgba(176,102,63,0.28)',
  cardBackground: '#ffffff',
  cardBorder: 'rgba(16,21,19,0.10)',
  success: '#2f8f6f',
  successSoft: '#e9f6ee',
  alert: '#c0362f',
  alertSoft: '#fceceb',
  info: '#1f6a9c',
  infoSoft: '#e9f2fa',
  warning: '#8a5f14',
  warningSoft: '#faf3e2',
  chartGreen: '#2f8f6f',
  chartTeal: '#3d8a95',
  white: '#ffffff',
};

export const Font = {
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  sans: 'SplineSans_400Regular',
  sansMedium: 'SplineSans_500Medium',
  sansSemibold: 'SplineSans_600SemiBold',
  mono: 'SplineSansMono_400Regular',
  monoMedium: 'SplineSansMono_500Medium',
};

// Same top-of-screen wash used on Home -- white fading into the page background,
// instead of the app's original sand/gold gradient.
export const editorialGradient: [string, string, string, string] = [
  '#ffffff',
  '#f9f8f2',
  '#f6f4ee',
  'rgba(246, 244, 238, 0)',
];

// Editorial equivalent of styles/shared.ts, same keys -- screens can
// `import { editorialShared as shared } from '@/styles/editorial-theme'`
// and every existing `shared.card` / `shared.row` / etc. usage picks up
// the new palette and type without touching each call site individually.
// styles/shared.ts itself is untouched since Calendar and Settings still use it.
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { StyleSheet } from 'react-native';

export const editorialShared = StyleSheet.create({
  screen: {
    flex: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
    backgroundColor: LP.background,
  },
  card: {
    backgroundColor: LP.cardBackground,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 0.5,
    borderColor: LP.cardBorder,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: LP.cardBackground,
    borderWidth: 0.5,
    borderColor: LP.cardBorder,
  },
  input: {
    borderWidth: 0.5,
    borderColor: LP.cardBorder,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    fontSize: FontSize.input,
    fontFamily: Font.sans,
    color: LP.text,
    backgroundColor: LP.cardBackground,
  },
  buttonPrimary: {
    backgroundColor: LP.accent,
    padding: Spacing.md + 2,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  buttonPrimaryText: {
    color: LP.white,
    fontSize: FontSize.input,
    fontFamily: Font.sansMedium,
  },
  buttonOutline: {
    padding: Spacing.md + 2,
    borderRadius: Radius.sm,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: LP.alert,
  },
  buttonOutlineText: {
    color: LP.alert,
    fontSize: FontSize.input,
    fontFamily: Font.sansMedium,
  },
  sectionLabel: {
    fontSize: 10,
    fontFamily: Font.monoMedium,
    color: LP.textSecondary,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  errorText: {
    color: LP.alert,
    fontFamily: Font.sans,
  },
  totalAmount: {
    fontSize: 46,
    fontFamily: Font.serif,
    lineHeight: 48,
    letterSpacing: -0.4,
    color: LP.text,
  },
});