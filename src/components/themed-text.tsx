import { Colors } from '@/constants/colors';
import { FontFamily } from '@/constants/theme';
import { StyleSheet, Text, type TextProps } from 'react-native';

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: 'default' | 'title' | 'defaultSemiBold' | 'subtitle' | 'link' | 'small' | 'code';
};

// Custom font files (Manrope) render weight through fontFamily, not the numeric
// fontWeight style prop -- iOS silently ignores fontWeight once a specific custom
// font is set, which is why the app was rendering in the system font with
// synthetic weights despite loading five Manrope weights at startup. This maps
// whatever weight a screen actually requested (via inline fontWeight, which is
// used everywhere) to the matching Manrope face, so no screen needs to change.
const WEIGHT_TO_FAMILY: Record<string, string> = {
  '400': FontFamily.regular,
  normal: FontFamily.regular,
  '500': FontFamily.medium,
  '600': FontFamily.semibold,
  '700': FontFamily.bold,
  bold: FontFamily.bold,
  '800': FontFamily.extrabold,
};

const TYPE_DEFAULT_WEIGHT: Record<string, string> = {
  default: '400',
  title: '700',
  defaultSemiBold: '600',
  subtitle: '600',
  link: '600',
  small: '400',
};

export function ThemedText({ style, type = 'default', ...rest }: ThemedTextProps) {
  if (type === 'code') {
    return (
      <Text style={[styles.default, styles.code, style]} {...rest} />
    );
  }

  const flattened = (StyleSheet.flatten(style) ?? {}) as { fontWeight?: string | number };
  const requestedWeight = flattened.fontWeight != null ? String(flattened.fontWeight) : TYPE_DEFAULT_WEIGHT[type] ?? '400';
  const fontFamily = WEIGHT_TO_FAMILY[requestedWeight] ?? FontFamily.regular;

  return (
    <Text
      style={[
        styles.default,
        type === 'title' ? styles.title : undefined,
        type === 'defaultSemiBold' ? styles.defaultSemiBold : undefined,
        type === 'subtitle' ? styles.subtitle : undefined,
        type === 'link' ? styles.link : undefined,
        type === 'small' ? styles.small : undefined,
        { fontFamily },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontSize: 16,
    lineHeight: 22,
    color: Colors.text,
  },
  defaultSemiBold: {
    fontSize: 16,
    lineHeight: 22,
    color: Colors.text,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    color: Colors.text,
  },
  subtitle: {
    fontSize: 20,
    color: Colors.text,
  },
  link: {
    lineHeight: 22,
    fontSize: 14,
    color: Colors.accent,
  },
  small: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  code: {
    fontFamily: 'monospace',
    color: Colors.text,
  },
});