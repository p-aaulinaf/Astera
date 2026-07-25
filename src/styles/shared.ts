import { Colors } from '@/constants/colors';
import { FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';
import { StyleSheet } from 'react-native';

export const shared = StyleSheet.create({
  screen: {
    flex: 1,
    padding: Spacing.xl,
    gap: Spacing.lg,
    backgroundColor: Colors.background,
  },
    card: {
    backgroundColor: Colors.cardBackground,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2, // Android shadow equivalent
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.sm,
    backgroundColor: Colors.cardBackground,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  input: {
    borderWidth: 0.5,
    borderColor: Colors.cardBorder,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    fontSize: FontSize.input,
    color: Colors.text,
    backgroundColor: Colors.cardBackground,
  },
  buttonPrimary: {
    backgroundColor: Colors.accent,
    padding: Spacing.md + 2,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  buttonPrimaryText: {
    color: Colors.white,
    fontSize: FontSize.input,
    fontFamily: FontFamily.semibold,
  },
  buttonOutline: {
    padding: Spacing.md + 2,
    borderRadius: Radius.sm,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: Colors.alert,
  },
  buttonOutlineText: {
    color: Colors.alert,
    fontSize: FontSize.input,
    fontFamily: FontFamily.semibold,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: FontFamily.semibold,
    color: Colors.text,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  errorText: {
    color: Colors.alert,
  },
  totalAmount: {
  fontSize: 40, // was 32
  fontFamily: FontFamily.extrabold,
  lineHeight: 48,
  color: Colors.accent,
}
});