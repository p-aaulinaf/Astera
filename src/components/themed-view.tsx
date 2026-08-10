import { Colors } from '@/constants/colors';
import { View, type ViewProps } from 'react-native';

export type ThemedViewProps = ViewProps;

// Previously derived its background from theme.ts's separate light/dark Colors
// export via useTheme()/useColorScheme() -- but every real screen already
// overrides that with an explicit backgroundColor from the real palette
// (constants/colors.ts), so that whole chain never did anything visible in
// production. It also accepted a `type` prop for named background variants
// (backgroundElement, backgroundSelected), but nothing outside the already-
// deleted dead files ever used it. This is now just a plain View defaulting
// to the real background color, no system color-scheme dependency at all.
export function ThemedView({ style, ...otherProps }: ThemedViewProps) {
  return <View style={[{ backgroundColor: Colors.background }, style]} {...otherProps} />;
}